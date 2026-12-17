import { writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

for (const [file, key] of [
  [".env", "POSTGRES_PASSWORD"],
  [".env.api", "RISETKU_DB_PASSWORD"],
]) {
  try {
    writeFileSync(file, key + "=" + randomBytes(32).toString("hex") + "\n", {
      mode: 0o600,
      flag: "wx",
    });
    console.log("Dibuat", file);
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
    console.log("Dipertahankan", file);
  }
}
