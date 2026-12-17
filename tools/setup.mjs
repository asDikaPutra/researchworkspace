import { appendFileSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { parseEnv } from "node:util";

for (const [file, keys] of [
  [".env", ["POSTGRES_PASSWORD"]],
  [".env.api", ["RISETKU_DB_PASSWORD", "RISETKU_AUTH_DB_PASSWORD"]],
  [".env.auth", ["BETTER_AUTH_SECRET"]],
]) {
  let text = "";
  try {
    text = readFileSync(file, "utf8");
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }
  const existing = parseEnv(text);
  for (const key of keys) {
    if (key in existing) continue;
    appendFileSync(
      file,
      "\n" + key + "=" + randomBytes(32).toString("hex") + "\n",
      { mode: 0o600 },
    );
    console.log("Dibuat", file, key);
  }
}
