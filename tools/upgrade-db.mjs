import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

// Compose only runs the init file on empty volumes. Upgrade existing local volumes in place.
const read = (name) => readFileSync(name, "utf8");
const input = [
  "SELECT to_regnamespace('authn') IS NULL AS upgrade \\gset",
  "\\if :upgrade",
  read("database/migrations/004_identity.sql").replace(/^COMMIT;$/m, ""),
  read("infra/auth.sql"),
  read("infra/auth-grants.sql"),
  "COMMIT;",
  "\\endif",
  "SELECT to_regclass('riset.project_versions') IS NULL AS upgrade_projects \\gset",
  "\\if :upgrade_projects",
  read("database/migrations/005_projects.sql"),
  "\\endif",
  "SELECT NOT EXISTS (SELECT FROM pg_attribute WHERE attrelid='riset.guidelines'::regclass AND attname='institutional' AND NOT attisdropped) AS upgrade_policy \\gset",
  "\\if :upgrade_policy",
  read("database/migrations/006_policy.sql"),
  "\\endif",
  "SELECT to_regclass('riset.workspace') IS NULL AS upgrade_workspace \\gset",
  "\\if :upgrade_workspace",
  read("database/migrations/007_workspace.sql"),
  "\\endif",
  "SELECT NOT EXISTS (SELECT FROM pg_attribute WHERE attrelid='riset.workspace'::regclass AND attname='creation_digest' AND NOT attisdropped) AS upgrade_context \\gset",
  "\\if :upgrade_context",
  read("database/migrations/008_research_context.sql"),
  "\\endif",
  "SELECT to_regprocedure('riset.claim_context_review(uuid,text,text)') IS NULL AS upgrade_extraction \\gset",
  "\\if :upgrade_extraction",
  read("database/migrations/009_context_extraction.sql"),
  "\\endif",
  "SELECT to_regprocedure('riset.set_policy(uuid,uuid,integer,text,boolean,text,text,text)') IS NOT NULL AS retire_project_policy \\gset",
  "\\if :retire_project_policy",
  read("database/migrations/010_retire_project_policy.sql"),
  "\\endif",
  "SELECT NOT EXISTS (SELECT FROM pg_attribute WHERE attrelid='authn.user'::regclass AND attname='first_project_prompt_key' AND NOT attisdropped) AS upgrade_first_project \\gset",
  "\\if :upgrade_first_project",
  read("database/migrations/011_first_project.sql"),
  "\\endif",
].join("\n");
if (process.argv.includes("--sql")) {
  process.stdout.write(input);
} else {
  execFileSync(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "db",
      "psql",
      "-Xq",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "postgres",
      "-d",
      "risetku",
    ],
    { input, stdio: ["pipe", "inherit", "inherit"] },
  );
}
