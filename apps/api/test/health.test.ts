import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { Database } from "../src/database.js";

test("Kesiapan terpisah dari proses dan tidak membocorkan detail koneksi", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  await app.init();
  const db = app.get(Database);
  const check = (url: string) => app.inject({ method: "GET", url });
  t.mock.method(db, "ready", async () => true);
  const ok = await check("/health/ready");
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.headers["cache-control"], "no-store");
  assert.deepEqual(ok.json(), { status: "ready" });
  db.ready = async () => false;
  assert.equal((await check("/health/ready")).statusCode, 503);
  db.ready = async () => {
    throw new Error("private-db-detail");
  };
  const failed = await check("/health/ready");
  assert.equal(failed.statusCode, 503);
  assert.deepEqual(failed.json(), { status: "unavailable" });
  assert.equal((await check("/health/live")).statusCode, 200);
  assert.equal((await check("/internal/v1/jobs")).statusCode, 404);
});
