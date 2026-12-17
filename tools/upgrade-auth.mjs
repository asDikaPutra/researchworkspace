import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

// Compose only runs the init file on empty volumes. Upgrade local S0 databases in place.
const read = (name) => readFileSync(name, "utf8");
const input = [
  "SELECT to_regnamespace('authn') IS NULL AS upgrade \\gset",
  "\\if :upgrade",
  read("database/migrations/004_identity.sql").replace(/^COMMIT;$/m, ""),
  read("infra/auth.sql"),
  read("infra/auth-grants.sql"),
  "COMMIT;",
  "\\endif",
].join("\n");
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
