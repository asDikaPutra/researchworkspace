import type { ChangeInput } from "./workspace.js";
import { Inject, Injectable } from "@nestjs/common";
import type { components } from "@risetku/contracts";
import { z } from "zod";
import { Identity } from "../auth/identity.js";
import { Database } from "../database.js";
import { buildEntitlements, buildPolicy } from "../policy/entitlements.js";
import type { ProjectCursor, Session } from "../project-store.js";

type Schemas = components["schemas"];

export type ProjectProblemCode =
  | "extraction_blocked"
  | "extraction_failed"
  | "extraction_unknown"
  | "sensitive_input"
  | "quota_unavailable"
  | "extraction_busy"
  | "duplicate_source"
  | "workspace_changed"
  | "invalid_request"
  | "unauthenticated"
  | "forbidden"
  | "policy_restricted"
  | "not_found"
  | "stale_version"
  | "request_conflict"
  | "project_archived"
  | "project_busy"
  | "too_large"
  | "unsupported_media"
  | "invalid_input"
  | "unavailable";

export class ProjectError extends Error {
  constructor(
    readonly status: number,
    readonly code: ProjectProblemCode,
    readonly currentVersion?: number,
  ) {
    super(code);
  }
}

const cursorPayload = z.strictObject({
  v: z.literal(1),
  c: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/),
  i: z.uuid(),
});

function pgError(error: unknown): { code?: string; message?: string } {
  if (!error || typeof error !== "object") return {};
  const record = error as { code?: unknown; message?: unknown };
  return {
    code: typeof record.code === "string" ? record.code : undefined,
    message: typeof record.message === "string" ? record.message : undefined,
  };
}

@Injectable()
export class ProjectsService {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(Identity) private readonly identity: Identity,
  ) {}

  private cursorSignature(
    accountId: string,
    archived: boolean,
    q: string | undefined,
    encoded: string,
  ) {
    return this.identity.digest(
      "projects-cursor:v1:" +
        JSON.stringify([accountId, archived, q ?? "", encoded]),
    );
  }

  private encodeCursor(
    accountId: string,
    archived: boolean,
    q: string | undefined,
    cursor: ProjectCursor,
  ) {
    const encoded = Buffer.from(
      JSON.stringify({ v: 1, c: cursor.createdAt, i: cursor.id }),
      "utf8",
    ).toString("base64url");
    return (
      encoded + "." + this.cursorSignature(accountId, archived, q, encoded)
    );
  }

  private decodeCursor(
    accountId: string,
    archived: boolean,
    q: string | undefined,
    raw: string,
  ): ProjectCursor {
    const dot = raw.indexOf(".");
    if (dot <= 0 || dot !== raw.lastIndexOf("."))
      throw new ProjectError(422, "invalid_input");
    const encoded = raw.slice(0, dot);
    const sig = raw.slice(dot + 1);
    const expected = this.cursorSignature(accountId, archived, q, encoded);
    if (!this.identity.validCsrf(sig, expected))
      throw new ProjectError(422, "invalid_input");
    let decoded: unknown;
    try {
      decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    } catch {
      throw new ProjectError(422, "invalid_input");
    }
    const parsed = cursorPayload.safeParse(decoded);
    if (!parsed.success) throw new ProjectError(422, "invalid_input");
    return { createdAt: parsed.data.c, id: parsed.data.i };
  }

  private async translateError(
    error: unknown,
    session: Session,
    projectId?: string,
    versionField: "version" | "policyVersion" = "version",
  ): Promise<never> {
    if (error instanceof ProjectError) throw error;
    const { code, message } = pgError(error);
    if (code === "P0002") throw new ProjectError(404, "not_found");
    if (code === "P0001") {
      if (message === "stale_version") {
        let currentVersion: number | undefined;
        if (projectId) {
          const current = await this.database.projects
            .get(session, projectId)
            .catch(() => null);
          currentVersion = current?.[versionField];
        }
        throw new ProjectError(409, "stale_version", currentVersion);
      }
      if (message === "policy_restricted")
        throw new ProjectError(403, "policy_restricted");
      if (message === "request_conflict")
        throw new ProjectError(409, "request_conflict");
      if (message === "project_archived")
        throw new ProjectError(409, "project_archived");
      if (message === "project_busy")
        throw new ProjectError(409, "project_busy");
      if (message === "invalid_input" || message === "missing_request")
        throw new ProjectError(422, "invalid_input");
    }
    throw error;
  }

  async workspace(
    session: Session,
    id: string,
    mutation?: { key: string; input: ChangeInput },
  ) {
    try {
      return await this.database.projects.workspace(session, id, mutation);
    } catch (error) {
      const { code, message } = pgError(error);
      if (code === "P0001" && message === "stale_version")
        throw new ProjectError(409, "workspace_changed");
      if (code === "P0001" && message === "duplicate_source")
        throw new ProjectError(409, "duplicate_source");
      return this.translateError(error, session, id);
    }
  }

  async list(
    session: Session,
    options: { archived: boolean; q?: string; limit: number; cursor?: string },
  ): Promise<Schemas["ProjectPage"]> {
    const cursor = options.cursor
      ? this.decodeCursor(
          session.accountId,
          options.archived,
          options.q,
          options.cursor,
        )
      : undefined;
    try {
      const page = await this.database.projects.list(session, {
        archived: options.archived,
        q: options.q,
        limit: options.limit,
        cursor,
      });
      const result: Schemas["ProjectPage"] = {
        items: page.items,
      };
      if (page.next) {
        result.nextCursor = this.encodeCursor(
          session.accountId,
          options.archived,
          options.q,
          page.next,
        );
      }
      return result;
    } catch (error) {
      return this.translateError(error, session);
    }
  }

  async create(
    session: Session,
    idempotencyKey: string,
    input: Schemas["NewProject"],
  ): Promise<Schemas["Project"]> {
    try {
      return await this.database.projects.createAndGet(
        session,
        idempotencyKey,
        input,
      );
    } catch (error) {
      return this.translateError(error, session);
    }
  }

  async get(session: Session, projectId: string): Promise<Schemas["Project"]> {
    try {
      const project = await this.database.projects.getWithEffectiveMode(
        session,
        projectId,
      );
      if (!project) throw new ProjectError(404, "not_found");
      return project;
    } catch (error) {
      return this.translateError(error, session, projectId);
    }
  }

  async update(
    session: Session,
    projectId: string,
    idempotencyKey: string,
    input: Schemas["ProjectUpdate"],
  ): Promise<Schemas["Project"]> {
    try {
      return await this.database.projects.updateAndGet(
        session,
        projectId,
        idempotencyKey,
        input,
      );
    } catch (error) {
      return this.translateError(error, session, projectId, "version");
    }
  }

  async getPolicy(
    session: Session,
    projectId: string,
  ): Promise<Schemas["Policy"]> {
    try {
      const record = await this.database.projects.getPolicy(session, projectId);
      if (!record) throw new ProjectError(404, "not_found");
      return buildPolicy(record);
    } catch (error) {
      return this.translateError(error, session, projectId, "policyVersion");
    }
  }

  async setPolicy(
    session: Session,
    projectId: string,
    idempotencyKey: string,
    input: Schemas["PolicyUpdate"],
  ): Promise<Schemas["Policy"]> {
    try {
      const record = await this.database.projects.setPolicy(
        session,
        projectId,
        idempotencyKey,
        input,
      );
      return buildPolicy(record);
    } catch (error) {
      return this.translateError(error, session, projectId, "policyVersion");
    }
  }

  async getEntitlements(session: Session): Promise<Schemas["Entitlements"]> {
    try {
      const record = await this.database.projects.entitlements(session);
      return buildEntitlements(record);
    } catch (error) {
      return this.translateError(error, session);
    }
  }
}
