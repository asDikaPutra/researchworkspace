import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { createApp } from "../src/app.js";
import { Identity } from "../src/auth/identity.js";
import { Database } from "../src/database.js";
import type { Session } from "../src/project-store.js";

function makeSession(accountId: string, csrfToken: string): Session {
  return {
    accountId,
    name: "Rani",
    email: "rani@example.org",
    expiresAt: "2026-12-24T00:00:00.000Z",
    csrfToken,
    sessionId: randomUUID(),
  };
}

test("Projects HTTP controller validates auth, CSRF, headers, input, cursors and PG errors", async (t) => {
  const origin = "https://app.example.org";
  const secret = randomBytes(32).toString("hex");
  const app = await createApp({
    origin,
    secret,
    database: {
      host: "127.0.0.1",
      port: 55432,
      database: "risetku",
      user: "riset_login",
      password: "unused-in-unit-test",
    },
    deliver: async () => {},
  });
  t.after(() => app.close());
  await app.init();

  const identity = app.get(Identity);
  const database = app.get(Database);
  const raniId = randomUUID();
  const arifId = randomUUID();
  const raniCsrf = identity.digest("session:" + randomUUID());
  const arifCsrf = identity.digest("session:" + randomUUID());
  const raniSession = makeSession(raniId, raniCsrf);
  const arifSession = makeSession(arifId, arifCsrf);

  t.mock.method(identity, "session", async (cookie: string) => {
    if (cookie === "__Host-risetku=rani") return raniSession;
    if (cookie === "__Host-risetku=arif") return arifSession;
    return null;
  });

  const sampleId = randomUUID();
  const sampleProject = {
    id: sampleId,
    name: "Skripsi Rani",
    degree: "S1" as const,
    field: "Psikologi",
    language: "id" as const,
    stage: "explore" as const,
    version: 1,
    archived: false,
    policyVersion: 1,
    aiMode: "manual" as const,
    effectiveMode: "manual" as const,
  };

  // 1. Unauthenticated requests rejected with 401 and no-store
  for (const req of [
    { method: "GET" as const, url: "/api/v1/projects" },
    { method: "POST" as const, url: "/api/v1/projects", payload: {} },
    { method: "GET" as const, url: `/api/v1/projects/${sampleId}` },
    {
      method: "PATCH" as const,
      url: `/api/v1/projects/${sampleId}`,
      payload: {},
    },
  ]) {
    const res = await app.inject(req);
    assert.equal(res.statusCode, 401);
    assert.equal(res.headers["cache-control"], "no-store");
    assert.equal(res.headers["referrer-policy"], "no-referrer");
    assert.match(String(res.headers["content-type"]), /problem\+json/);
    assert.equal(res.json().code, "unauthenticated");
  }

  const raniHeaders = {
    cookie: "__Host-risetku=rani",
    origin,
    "x-csrf-token": raniCsrf,
    "idempotency-key": randomUUID(),
    "content-type": "application/json",
  };

  // 2. Origin & CSRF checks on POST and PATCH
  const badOrigin = await app.inject({
    method: "POST",
    url: "/api/v1/projects",
    headers: { ...raniHeaders, origin: "https://evil.example.org" },
    payload: {
      name: "Skripsi",
      degree: "S1",
      language: "id",
      stage: "explore",
    },
  });
  assert.equal(badOrigin.statusCode, 403);
  assert.equal(badOrigin.json().code, "forbidden");

  const badCsrf = await app.inject({
    method: "PATCH",
    url: `/api/v1/projects/${sampleId}`,
    headers: { ...raniHeaders, "x-csrf-token": arifCsrf },
    payload: {
      baseVersion: 1,
      name: "Skripsi",
      stage: "proposal",
      archived: false,
    },
  });
  assert.equal(badCsrf.statusCode, 403);
  assert.equal(badCsrf.json().code, "forbidden");

  // 3. Content-Type & malformed JSON return RFC 9457 Problem JSON
  const badMedia = await app.inject({
    method: "POST",
    url: "/api/v1/projects",
    headers: { ...raniHeaders, "content-type": "text/plain" },
    payload: "hello",
  });
  assert.equal(badMedia.statusCode, 415);
  assert.match(String(badMedia.headers["content-type"]), /problem\+json/);
  assert.equal(badMedia.json().code, "unsupported_media");

  const badJson = await app.inject({
    method: "POST",
    url: "/api/v1/projects",
    headers: raniHeaders,
    payload: '{"name":',
  });
  assert.equal(badJson.statusCode, 400);
  assert.match(String(badJson.headers["content-type"]), /problem\+json/);
  assert.equal(badJson.json().code, "invalid_request");

  // 4. Missing/invalid Idempotency-Key & strict payload validation
  const badKey = await app.inject({
    method: "POST",
    url: "/api/v1/projects",
    headers: { ...raniHeaders, "idempotency-key": "not-a-uuid" },
    payload: {
      name: "Skripsi",
      degree: "S1",
      language: "id",
      stage: "explore",
    },
  });
  assert.equal(badKey.statusCode, 422);
  assert.equal(badKey.json().code, "invalid_input");

  for (const payload of [
    ...[
      { context: { topic: " " } },
      { context: { title: "x".repeat(501) } },
      { context: { accountId: randomUUID() } },
      { draftText: "x".repeat(100001) },
    ].map((extra) => ({
      name: "Riset",
      degree: "S1",
      language: "id",
      stage: "proposal",
      ...extra,
    })),
    { name: "   ", degree: "S1", language: "id", stage: "explore" },
    {
      name: "Skripsi",
      degree: "S1",
      language: "id",
      stage: "explore",
      tenantId: randomUUID(),
    },
    { name: "Skripsi", degree: "S3", language: "id", stage: "explore" },
    { name: "Skripsi", degree: "S1", language: "fr", stage: "explore" },
    { name: "Skripsi", degree: "S1", language: "id", stage: "drafting" },
  ]) {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/projects",
      headers: raniHeaders,
      payload,
    });
    assert.equal(res.statusCode, 422);
    assert.equal(res.json().code, "invalid_input");
  }

  // 5. Invalid projectId UUID & invalid list queries
  assert.equal(
    (
      await app.inject({
        method: "GET",
        url: "/api/v1/projects/not-a-uuid",
        headers: { cookie: "__Host-risetku=rani" },
      })
    ).statusCode,
    422,
  );
  for (const query of [
    "?unknown=1",
    "?archived=yes",
    "?limit=0",
    "?limit=101",
    "?limit=abc",
    "?q=%20%20",
    "?cursor=tampered.signature",
  ]) {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/projects" + query,
      headers: { cookie: "__Host-risetku=rani" },
    });
    assert.equal(res.statusCode, 422, query);
    assert.equal(res.json().code, "invalid_input");
  }

  // 6. Cursor binding: valid for Rani + filter, rejected for Arif or changed filter
  t.mock.method(database.projects, "list", async () => ({
    items: [sampleProject],
    next: { createdAt: "2026-12-17T12:00:00.123456Z", id: sampleId },
  }));
  const firstPage = await app.inject({
    method: "GET",
    url: "/api/v1/projects?limit=1",
    headers: { cookie: "__Host-risetku=rani" },
  });
  assert.equal(firstPage.statusCode, 200);
  const { items, nextCursor } = firstPage.json() as {
    items: Array<Record<string, unknown>>;
    nextCursor?: string;
  };
  assert.equal(items.length, 1);
  assert.equal(items[0]?.effectiveMode, "manual");
  assert.ok(nextCursor);

  const crossUserCursor = await app.inject({
    method: "GET",
    url: `/api/v1/projects?limit=1&cursor=${encodeURIComponent(nextCursor)}`,
    headers: { cookie: "__Host-risetku=arif" },
  });
  assert.equal(crossUserCursor.statusCode, 422);

  const changedFilterCursor = await app.inject({
    method: "GET",
    url: `/api/v1/projects?limit=1&archived=true&cursor=${encodeURIComponent(nextCursor)}`,
    headers: { cookie: "__Host-risetku=rani" },
  });
  assert.equal(changedFilterCursor.statusCode, 422);

  // 7. PostgreSQL error translation (P0002 -> 404, stale_version -> 409 + currentVersion, etc.)
  t.mock.method(database.projects, "get", async () => ({
    ...sampleProject,
    version: 4,
  }));
  for (const [pgErr, expectedStatus, expectedCode, expectedVersion] of [
    [Object.assign(Error("missing"), { code: "P0002" }), 404, "not_found"],
    [
      Object.assign(Error("stale_version"), { code: "P0001" }),
      409,
      "stale_version",
      4,
    ],
    [
      Object.assign(Error("request_conflict"), { code: "P0001" }),
      409,
      "request_conflict",
    ],
    [
      Object.assign(Error("project_archived"), { code: "P0001" }),
      409,
      "project_archived",
    ],
    [
      Object.assign(Error("project_busy"), { code: "P0001" }),
      409,
      "project_busy",
    ],
  ] as const) {
    t.mock.method(database.projects, "updateAndGet", async () => {
      throw pgErr;
    });
    const res = await app.inject({
      method: "PATCH",
      url: `/api/v1/projects/${sampleId}`,
      headers: { ...raniHeaders, "idempotency-key": randomUUID() },
      payload: {
        baseVersion: 1,
        name: "Baru",
        stage: "proposal",
        archived: false,
      },
    });
    assert.equal(res.statusCode, expectedStatus, expectedCode);
    assert.equal(res.json().code, expectedCode);
    if (expectedVersion !== undefined) {
      assert.equal(res.json().currentVersion, expectedVersion);
    }
  }
});
