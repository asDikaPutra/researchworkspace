import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { loadAuthConfig } from "../src/auth/config.js";

test("Konfigurasi autentikasi menolak origin dan kredensial yang tidak aman", () => {
  const env = {
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    RISETKU_AUTH_DB_PASSWORD: "test",
  };
  assert.equal(loadAuthConfig(env).google, undefined);
  assert.throws(
    () => loadAuthConfig({ ...env, GOOGLE_CLIENT_ID: "partial" }),
    /Google/,
  );
  assert.throws(
    () => loadAuthConfig({ ...env, BETTER_AUTH_SECRET: "short" }),
    /autentikasi/,
  );
  for (const origin of [
    "http://127.0.0.1:3000",
    "http://example.org",
    "https://example.org/path",
    "https://a@example.org",
  ])
    assert.throws(
      () =>
        loadAuthConfig({ ...env, NODE_ENV: "production", APP_ORIGIN: origin }),
      /HTTPS/,
    );
  assert.throws(
    () => loadAuthConfig({ ...env, APP_ORIGIN: "https://example.org" }),
    /SMTP/,
  );
});
