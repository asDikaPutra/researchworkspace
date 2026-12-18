// Only started by check_onboarding_ai.py in a temporary Compose database.
import { createApp } from "../apps/api/dist/app.js";
import { loadAuthConfig } from "../apps/api/dist/auth/config.js";
import assert from "node:assert/strict";

const config = loadAuthConfig();
const database = process.env.RISETKU_DB_NAME;
assert.match(database, /^check_[a-f0-9]{32}$/);
config.database.database = database;
const app = await createApp(config);
globalThis.fetch = async (url, options) => {
  assert.equal(url, "http://127.0.0.1:11434/v1/chat/completions");
  const text = JSON.parse(options.body).messages.at(-1).content;
  const valid = !text.includes("Hanya lokal") && !text.includes("Tanpa hasil");
  const content = JSON.stringify(
    valid
      ? {
          topic: "minat membaca",
          method: "survei kuantitatif",
          objective: "karangan",
        }
      : { objective: "karangan" },
  );
  return Response.json({
    choices: [{ finish_reason: "stop", message: { content } }],
  });
};
await app.listen(4100, "127.0.0.1");
