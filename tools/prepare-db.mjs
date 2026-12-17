import { chmodSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const files = [
  "database/bootstrap.sql",
  ...readdirSync("database/migrations")
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => "database/migrations/" + name),
  "infra/init.sql",
  "infra/auth.sql",
  "infra/auth-grants.sql",
];
const output = "infra/local.sql";
writeFileSync(
  output,
  files.map((file) => readFileSync(file, "utf8")).join("\n"),
);
chmodSync(output, 0o644);
