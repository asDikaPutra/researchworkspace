import {
  initializeWorkspace,
  readWorkspace,
  writeWorkspace,
} from "./projects/workspace.js";
import type { ChangeInput } from "./projects/workspace.js";
import type { components } from "@risetku/contracts";
import type { Pool, PoolClient } from "pg";
import type { Identity } from "./auth/identity.js";
import type {
  EntitlementRecord,
  SubscriptionRecord,
} from "./billing/entitlements.js";
export type Session = NonNullable<Awaited<ReturnType<Identity["session"]>>>;
type Schemas = components["schemas"];
export type ProjectMetadata = Schemas["Project"];
export type ProjectCursor = { createdAt: string; id: string };
export type ProjectListOptions = {
  archived: boolean;
  q?: string;
  limit: number;
  cursor?: ProjectCursor;
};
type ProjectRow = Omit<ProjectMetadata, "field"> & { field: string | null };
function toMetadata(row: ProjectRow): ProjectMetadata {
  const project: ProjectMetadata = {
    id: row.id,
    name: row.name,
    degree: row.degree,
    language: row.language,
    stage: row.stage,
    version: row.version,
    archived: row.archived,
  };
  return row.field === null ? project : { ...project, field: row.field };
}

async function selectEntitlements(
  client: PoolClient,
): Promise<EntitlementRecord> {
  const subResult = await client.query<{
    id: string;
    plan: string;
    planVersion: number;
    state: SubscriptionRecord["state"];
    accessUntil: string;
    isActive: boolean;
    features: Record<string, unknown> | null;
  }>(
    `SELECT s.id,
            s.plan_code AS plan,
            s.plan_version AS "planVersion",
            s.state,
            to_char(s.access_until AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "accessUntil",
            (s.state IN ('trial','active','grace') AND s.access_until > now()) AS "isActive",
            pv.features
       FROM riset.subscriptions s
       JOIN riset.plan_versions pv
         ON (pv.plan_code, pv.version) = (s.plan_code, s.plan_version)
      ORDER BY (s.state IN ('trial','active','grace') AND s.access_until > now()) DESC,
               s.access_until DESC,
               s.id DESC
      LIMIT 1`,
  );
  const sub = subResult.rows[0];
  if (!sub) return { subscription: null, period: null };
  const periodResult = await client.query<{
    id: string;
    startsAt: string;
    endsAt: string;
    allowance: string;
    reserved: string;
    used: string;
  }>(
    `SELECT id,to_char(starts_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "startsAt",
            to_char(ends_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "endsAt",
            allowance::text AS allowance,
            reserved::text AS reserved,
            used::text AS used
       FROM riset.quota_periods
      WHERE subscription_id = $1
        AND starts_at <= now()
        AND ends_at > now()
      ORDER BY starts_at DESC, id DESC
      LIMIT 1`,
    [sub.id],
  );
  const period = periodResult.rows[0];
  return {
    subscription: {
      plan: sub.plan,
      planVersion: sub.planVersion,
      state: sub.state,
      accessUntil: sub.accessUntil,
      isActive: sub.isActive,
      features: sub.features,
    },
    period: period
      ? {
          id: period.id,
          startsAt: period.startsAt,
          endsAt: period.endsAt,
          allowance: Number(period.allowance),
          reserved: Number(period.reserved),
          used: Number(period.used),
        }
      : null,
  };
}

async function selectActiveProject(
  client: PoolClient,
): Promise<ProjectMetadata | null> {
  const result = await client.query<ProjectRow>(
    `SELECT id,name,degree,field,language,stage,version,
            archived_at IS NOT NULL AS archived
       FROM riset.projects WHERE id=riset.active_project()`,
  );
  return result.rows[0] ? toMetadata(result.rows[0]) : null;
}

// Internal only. Resolve the session anew for each request. Tenant and author
// are never accepted as fields of a project.
export class ProjectStore {
  constructor(private readonly pool: Pool) {}

  private async transaction<T>(
    session: Session,
    projectId: string | null,
    work: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await this.pool.connect();
    let discard = false;
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      await client.query(
        `SELECT set_config('riset.actor_id',$1::uuid::text,true),
                set_config('riset.project_id',coalesce($2::uuid::text,''),true)`,
        [session.accountId, projectId],
      );
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        discard = true;
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }

  // Only short validation/settlement transactions run here. Never keep a pooled
  // connection or project lock while waiting on a remote model.
  contextTransaction<T>(
    session: Session,
    id: string,
    work: (
      client: PoolClient,
      entitlements: EntitlementRecord,
      version: number,
    ) => Promise<T>,
  ) {
    return this.transaction(session, id, async (client) => {
      await client.query("SELECT riset.lock_workspace()");
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",
        ["context:" + id],
      );
      const entitlements = await selectEntitlements(client);
      const snapshot = await client.query(
        "SELECT version FROM riset.workspace WHERE project_id=$1 FOR SHARE",
        [id],
      );
      return work(client, entitlements, snapshot.rows[0]?.version ?? 0);
    });
  }

  workspace(
    session: Session,
    id: string,
    mutation?: { key: string; input: ChangeInput },
  ) {
    return this.transaction(session, id, (c) =>
      mutation
        ? writeWorkspace(c, mutation.key, mutation.input)
        : readWorkspace(c),
    );
  }

  create(session: Session, key: string, input: Schemas["NewProject"]) {
    return this.transaction(session, null, async (client) => {
      const result = await client.query<{ id: string }>(
        "SELECT riset.create_project($1,$2,$3,$4,$5,$6) AS id",
        [
          key,
          input.name,
          input.degree,
          input.field ?? null,
          input.language,
          input.stage,
        ],
      );
      return result.rows[0]!.id;
    });
  }

  createAndGet(session: Session, key: string, input: Schemas["NewProject"]) {
    return this.transaction(session, null, async (client) => {
      const created = await client.query<{ id: string }>(
        "SELECT riset.create_project($1,$2,$3,$4,$5,$6) AS id",
        [
          key,
          input.name,
          input.degree,
          input.field ?? null,
          input.language,
          input.stage,
        ],
      );
      const id = created.rows[0]!.id;
      await client.query(
        "SELECT set_config('riset.project_id',$1::uuid::text,true)",
        [id],
      );
      const project = await selectActiveProject(client);
      if (!project) throw Object.assign(Error("not_found"), { code: "P0002" });
      if (!project.archived)
        await initializeWorkspace(
          client,
          id,
          key,
          input.context,
          input.draftText,
          input.entry,
        );
      return project;
    });
  }

  list(session: Session, options: ProjectListOptions) {
    return this.transaction(session, null, async (client) => {
      const conditions = ["(archived_at IS NOT NULL) = $1"];
      const params: unknown[] = [options.archived];
      if (options.q !== undefined) {
        params.push("%" + options.q.replace(/[\\%_]/g, "\\$&") + "%");
        const idx = params.length;
        conditions.push(
          `(name ILIKE $${idx} ESCAPE '\\' OR coalesce(field,'') ILIKE $${idx} ESCAPE '\\')`,
        );
      }
      if (options.cursor) {
        params.push(options.cursor.createdAt, options.cursor.id);
        const createdIdx = params.length - 1;
        const idIdx = params.length;
        conditions.push(
          `(created_at, id) < ($${createdIdx}::timestamptz, $${idIdx}::uuid)`,
        );
      }
      params.push(options.limit + 1);
      const limitIdx = params.length;
      const result = await client.query<ProjectRow & { createdAt: string }>(
        `SELECT id,name,degree,field,language,stage,version,
                archived_at IS NOT NULL AS archived,
                to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "createdAt"
           FROM riset.projects
          WHERE ${conditions.join(" AND ")}
          ORDER BY created_at DESC, id DESC
          LIMIT $${limitIdx}`,
        params,
      );
      const hasMore = result.rows.length > options.limit;
      const page = hasMore ? result.rows.slice(0, options.limit) : result.rows;
      const last = hasMore ? page[page.length - 1] : undefined;
      const items = page.map(toMetadata);
      return {
        items,
        next: last ? { createdAt: last.createdAt, id: last.id } : undefined,
      };
    });
  }

  get(session: Session, id: string) {
    return this.transaction(session, id, (client) =>
      selectActiveProject(client),
    );
  }

  update(
    session: Session,
    id: string,
    key: string,
    input: Schemas["ProjectUpdate"],
  ) {
    return this.transaction(session, id, async (client) => {
      const result = await client.query<{ version: number }>(
        "SELECT riset.update_project($1,$2,$3,$4,$5,$6) AS version",
        [id, key, input.baseVersion, input.name, input.stage, input.archived],
      );
      return result.rows[0]!.version;
    });
  }

  updateAndGet(
    session: Session,
    id: string,
    key: string,
    input: Schemas["ProjectUpdate"],
  ) {
    return this.transaction(session, id, async (client) => {
      await client.query(
        "SELECT riset.update_project($1,$2,$3,$4,$5,$6) AS version",
        [id, key, input.baseVersion, input.name, input.stage, input.archived],
      );
      const project = await selectActiveProject(client);
      if (!project) throw Object.assign(Error("not_found"), { code: "P0002" });
      return project;
    });
  }

  entitlements(session: Session) {
    return this.transaction(session, null, (client) =>
      selectEntitlements(client),
    );
  }
}
