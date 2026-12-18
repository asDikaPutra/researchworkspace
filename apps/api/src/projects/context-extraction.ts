import { Inject, Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { components } from "@risetku/contracts";
import { Database } from "../database.js";
import type { Session } from "../project-store.js";
import {
  buildPolicy,
  buildEntitlements,
  type PolicyRecord,
} from "../policy/entitlements.js";
import { ProjectError } from "./service.js";
import {
  ContextModel,
  restrictedText,
  type Extraction,
  type ModelResult,
  type Suggestions,
} from "./context-model.js";

function allowed(record: PolicyRecord) {
  return (
    buildPolicy(record).effectiveMode !== "manual" &&
    buildEntitlements(record.entitlements).operations.includes("review")
  );
}
function translate(e: unknown): never {
  if (e instanceof ProjectError) throw e;
  if (e instanceof Error && "code" in e) {
    if (e.code === "P0002") throw new ProjectError(404, "not_found");
    if (e.code === "P0001") {
      if (e.message === "request_conflict")
        throw new ProjectError(409, "request_conflict");
      if (e.message === "quota_or_entitlement")
        throw new ProjectError(429, "quota_unavailable");
      if (e.message === "action_not_allowed")
        throw new ProjectError(403, "extraction_blocked");
    }
  }
  throw new ProjectError(503, "unavailable");
}

@Injectable()
export class ContextExtractionService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(ContextModel) private readonly model: ContextModel,
  ) {}
  async options(
    session: Session,
    id: string,
  ): Promise<components["schemas"]["ContextOptions"]> {
    const record = await this.db.projects.getPolicy(session, id);
    if (!record || record.archived) throw new ProjectError(404, "not_found");
    return {
      routes: allowed(record) ? [...this.model.routes.keys()] : [],
      policyVersion: record.policyVersion,
      available: buildEntitlements(record.entitlements).quota?.available ?? 0,
    };
  }
  async extract(
    session: Session,
    id: string,
    key: string,
    input: Extraction,
    active: () => Promise<boolean>,
  ): Promise<Suggestions> {
    const route = this.model.routes.get(input.route);
    const digest =
      "context-v1:" +
      createHash("sha256").update(JSON.stringify(input)).digest("hex");
    const projects = this.db.projects;
    const claim = await projects
      .contextTransaction(session, id, async (c, record, version) => {
        if (
          !route ||
          !allowed(record) ||
          record.policyVersion !== input.policyVersion
        )
          throw new ProjectError(403, "extraction_blocked");
        if (version !== input.baseVersion)
          throw new ProjectError(409, "workspace_changed");
        if (restrictedText(input.text))
          throw new ProjectError(422, "sensitive_input");
        const prior = (
          await c.query(
            `SELECT j.state,j.fingerprint,r.payload FROM riset.jobs j
    LEFT JOIN riset.job_results r ON (r.project_id,r.job_id)=(j.project_id,j.id)
    WHERE j.project_id=$1 AND j.operation='review' AND j.request_id=$2`,
            [id, key],
          )
        ).rows[0];
        if (prior) {
          if (prior.fingerprint !== digest)
            throw new ProjectError(409, "request_conflict");
          if (prior.state === "succeeded")
            return { cached: prior.payload.suggestions as Suggestions };
          if (prior.state === "unknown")
            throw new ProjectError(409, "extraction_unknown");
          if (prior.state === "failed")
            throw new ProjectError(422, "extraction_failed");
          throw new ProjectError(409, "extraction_busy");
        }
        const recent = (
          await c.query(
            `SELECT count(*) FILTER (WHERE created_at>now()-interval '1 minute')::int AS attempts,
     bool_or(state='unknown') AS uncertain,bool_or(state='running') AS running
     FROM riset.jobs WHERE project_id=$1 AND operation='review' AND fingerprint LIKE 'context-v1:%'`,
            [id],
          )
        ).rows[0];
        if (recent.uncertain) throw new ProjectError(409, "extraction_unknown");
        if (recent.running || recent.attempts >= 4)
          throw new ProjectError(429, "extraction_busy");
        const period = record.entitlements.period?.id;
        if (!period) throw new ProjectError(429, "quota_unavailable");
        const job = (
          await c.query(
            "SELECT riset.reserve_ai($1,$2,$3,'review',$4,1) AS id",
            [id, period, key, digest],
          )
        ).rows[0].id as string;
        await c.query("SELECT riset.claim_context_review($1,$2,$3)", [
          job,
          route.provider,
          route.model,
        ]);
        return { job, route, period };
      })
      .catch(translate);
    if (claim.cached) return claim.cached;
    const result: ModelResult = await this.model
      .extract(claim.route, input.text)
      .catch(() => ({ status: "unknown" as const }));
    const authorized = await active().catch(() => false);
    const status = await projects
      .contextTransaction(session, id, async (c, record, version) => {
        const current =
          authorized &&
          record.policyVersion === input.policyVersion &&
          version === input.baseVersion &&
          record.entitlements.period?.id === claim.period &&
          allowed(record);
        const outcome =
          result.status === "unknown"
            ? "unknown"
            : current
              ? result.status
              : "stale";
        await c.query("SELECT riset.finish_context_review($1,$2,$3,$4,$5)", [
          claim.job,
          outcome,
          outcome === "succeeded" ? { suggestions: result.suggestions } : null,
          result.inputTokens ?? null,
          result.outputTokens ?? null,
        ]);
        return outcome;
      })
      .catch(translate);
    if (!authorized) throw new ProjectError(401, "unauthenticated");
    if (status === "unknown") throw new ProjectError(409, "extraction_unknown");
    if (status === "stale") throw new ProjectError(409, "workspace_changed");
    if (!result.suggestions) throw new ProjectError(422, "extraction_failed");
    return result.suggestions;
  }
}
