import type { components } from "@risetku/contracts";
import type { Pool, PoolClient } from "pg";
import type { Identity } from "./auth/identity.js";

type Session = NonNullable<Awaited<ReturnType<Identity["session"]>>>;
type Schemas = components["schemas"];
type ProjectMetadata = Omit<Schemas["Project"], "effectiveMode">;
type Confirmation = Pick<Schemas["PolicyUpdate"], "baseVersion" | "confirm"> & {
  guideline: Schemas["Guideline"];
};

// Internal only. Resolve the session anew for each request. Tenant and author
// are never accepted as fields of a project or a guideline.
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

  get(session: Session, id: string) {
    return this.transaction(session, id, async (client) => {
      const result = await client.query<
        Omit<ProjectMetadata, "field"> & { field: string | null }
      >(
        `SELECT id,name,degree,field,language,stage,version,
                archived_at IS NOT NULL AS archived, policy_version AS "policyVersion",ai_mode AS "aiMode"
           FROM riset.projects WHERE id=riset.active_project()`,
      );
      if (!result.rows[0]) return null;
      const { field, ...project } = result.rows[0];
      return field === null ? project : { ...project, field };
    });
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

  confirmGuideline(
    session: Session,
    id: string,
    key: string,
    input: Confirmation,
  ) {
    return this.transaction(session, id, async (client) => {
      const { origin, maximumMode, rules } = input.guideline;
      const result = await client.query<{ version: number }>(
        "SELECT riset.confirm_guideline($1,$2,$3,$4,$5,$6,$7) AS version",
        [id, key, input.baseVersion, input.confirm, origin, maximumMode, rules],
      );
      return result.rows[0]!.version;
    });
  }
}
