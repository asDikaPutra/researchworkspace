import { Injectable, Logger } from "@nestjs/common";
import type { OnModuleDestroy } from "@nestjs/common";
import { Pool } from "pg";
import { ProjectStore } from "./project-store.js";

export const readinessQuery = `
  SELECT NOT rolsuper AND NOT rolbypassrls
    AND pg_has_role(current_user, 'riset_runtime', 'USAGE')
    AND NOT pg_has_role(current_user, 'riset_tx', 'MEMBER')
    AND row_security_active('riset.projects')
    AND has_table_privilege(current_user, 'riset.projects', 'SELECT')
    AND row_security_active('riset.project_versions')
    AND NOT has_any_column_privilege(current_user, 'riset.projects', 'UPDATE')
    AND has_function_privilege(current_user, 'riset.create_project(uuid,text,text,text,text,text)', 'EXECUTE')
    AND has_function_privilege(current_user, 'riset.update_project(uuid,uuid,integer,text,text,boolean)', 'EXECUTE')
    AND has_function_privilege(current_user, 'riset.confirm_guideline(uuid,uuid,integer,boolean,text,text,text)', 'EXECUTE')
    AND to_regprocedure('riset.save_section(uuid,uuid,integer,uuid,jsonb)') IS NOT NULL
    AND EXISTS (SELECT FROM pg_extension WHERE extname = 'vector') AS ready
  FROM pg_roles WHERE rolname = current_user
`;

@Injectable()
export class Database implements OnModuleDestroy {
  private readonly pool = new Pool({
    host: process.env.RISETKU_DB_HOST ?? "127.0.0.1",
    port: Number(process.env.RISETKU_DB_PORT ?? 55432),
    user: "riset_app",
    password: process.env.RISETKU_DB_PASSWORD,
    database: "risetku",
    max: 4,
    connectionTimeoutMillis: 1500,
    query_timeout: 2000,
    statement_timeout: 1800,
  });

  readonly projects = new ProjectStore(this.pool);

  constructor() {
    this.pool.on("error", () =>
      Logger.warn("Koneksi PostgreSQL terputus.", "Database"),
    );
  }

  async ready(): Promise<boolean> {
    const { rows } = await this.pool.query<{ ready: boolean }>(readinessQuery);
    return rows[0]?.ready === true;
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
