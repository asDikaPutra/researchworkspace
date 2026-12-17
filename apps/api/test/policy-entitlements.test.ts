import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { createApp } from "../src/app.js";
import { Identity } from "../src/auth/identity.js";
import { Database } from "../src/database.js";
import {
  buildEntitlements,
  buildPolicy,
  computeEffectiveMode,
} from "../src/policy/entitlements.js";
import type { Session } from "../src/project-store.js";

test("Entitlements and effectiveMode fail closed without active period or verified guideline", () => {
  assert.deepEqual(buildEntitlements({ subscription: null, period: null }), {
    plan: "free",
    planVersion: 1,
    state: "none",
    operations: [],
  });

  // Active subscription WITHOUT an active quota period yields no paid operations
  assert.deepEqual(
    buildEntitlements({
      subscription: {
        plan: "pilot",
        planVersion: 1,
        state: "active",
        accessUntil: "2027-01-01T00:00:00Z",
        isActive: true,
        features: { review: true, draft: true },
      },
      period: null,
    }),
    {
      plan: "pilot",
      planVersion: 1,
      state: "active",
      accessUntil: "2027-01-01T00:00:00Z",
      operations: [],
    },
  );

  // Expired subscription yields expired state and no operations/quota even if period exists
  assert.deepEqual(
    buildEntitlements({
      subscription: {
        plan: "pilot",
        planVersion: 1,
        state: "active",
        accessUntil: "2025-01-01T00:00:00Z",
        isActive: false,
        features: { review: true },
      },
      period: {
        startsAt: "2026-01-01T00:00:00Z",
        endsAt: "2027-01-01T00:00:00Z",
        allowance: 50,
        reserved: 0,
        used: 0,
      },
    }),
    {
      plan: "pilot",
      planVersion: 1,
      state: "expired",
      accessUntil: "2025-01-01T00:00:00Z",
      operations: [],
    },
  );

  // Active subscription WITH active quota period exposes allowed operations and available balance
  assert.deepEqual(
    buildEntitlements({
      subscription: {
        plan: "pilot",
        planVersion: 2,
        state: "trial",
        accessUntil: "2027-01-01T00:00:00Z",
        isActive: true,
        features: { review: true, draft: false },
      },
      period: {
        startsAt: "2026-12-01T00:00:00Z",
        endsAt: "2027-01-01T00:00:00Z",
        allowance: 50,
        reserved: 1,
        used: 12,
      },
    }),
    {
      plan: "pilot",
      planVersion: 2,
      state: "trial",
      accessUntil: "2027-01-01T00:00:00Z",
      operations: ["review"],
      quota: {
        startsAt: "2026-12-01T00:00:00Z",
        endsAt: "2027-01-01T00:00:00Z",
        allowance: 50,
        reserved: 1,
        used: 12,
        available: 37,
      },
    },
  );

  // effectiveMode takes the strictest ceiling across archived, guideline, institution and entitlements
  assert.equal(
    computeEffectiveMode({
      aiMode: "draft",
      archived: false,
      guidelineCeiling: null,
      institutionalCeiling: null,
      operations: ["review", "draft"],
    }),
    "manual",
  );
  assert.equal(
    computeEffectiveMode({
      aiMode: "draft",
      archived: false,
      guidelineCeiling: "draft",
      institutionalCeiling: "review",
      operations: ["review", "draft"],
    }),
    "review",
  );
  assert.equal(
    computeEffectiveMode({
      aiMode: "draft",
      archived: false,
      guidelineCeiling: "draft",
      institutionalCeiling: "manual",
      operations: ["review", "draft"],
    }),
    "manual",
  );
  assert.equal(
    computeEffectiveMode({
      aiMode: "draft",
      archived: false,
      guidelineCeiling: "draft",
      institutionalCeiling: null,
      operations: ["review"],
    }),
    "review",
  );
  assert.equal(
    computeEffectiveMode({
      aiMode: "review",
      archived: true,
      guidelineCeiling: "review",
      institutionalCeiling: null,
      operations: ["review"],
    }),
    "manual",
  );

  // buildPolicy hides guideline on archived project
  assert.deepEqual(
    buildPolicy({
      policyVersion: 2,
      aiMode: "review",
      archived: true,
      guideline: {
        origin: "Fakultas",
        maximumMode: "review",
        rules: "Tinjauan saja.",
      },
      confirmedAt: "2026-12-17T00:00:00Z",
      institutionalCeiling: null,
      entitlements: { subscription: null, period: null },
    }),
    {
      policyVersion: 2,
      aiMode: "review",
      effectiveMode: "manual",
    },
  );
});

test("Policy and entitlements HTTP endpoints enforce auth, CSRF, schema and policy_restricted", async (t) => {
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
  const csrf = identity.digest("session:" + randomUUID());
  const session: Session = {
    accountId: randomUUID(),
    name: "Rani",
    email: "rani@example.org",
    expiresAt: "2026-12-24T00:00:00.000Z",
    csrfToken: csrf,
    sessionId: randomUUID(),
  };
  t.mock.method(identity, "session", async (cookie: string) =>
    cookie === "__Host-risetku=rani" ? session : null,
  );

  const projectId = randomUUID();
  const headers = {
    cookie: "__Host-risetku=rani",
    origin,
    "x-csrf-token": csrf,
    "idempotency-key": randomUUID(),
    "content-type": "application/json",
  };

  // Unauthenticated requests return 401
  for (const req of [
    { method: "GET" as const, url: "/api/v1/billing/entitlements" },
    { method: "GET" as const, url: `/api/v1/projects/${projectId}/policy` },
    {
      method: "PUT" as const,
      url: `/api/v1/projects/${projectId}/policy`,
      payload: {},
    },
  ]) {
    const res = await app.inject(req);
    assert.equal(res.statusCode, 401);
    assert.equal(res.headers["cache-control"], "no-store");
    assert.equal(res.json().code, "unauthenticated");
  }

  // confirm: false or unknown fields rejected with 422
  for (const payload of [
    { baseVersion: 1, aiMode: "review", confirm: false },
    { baseVersion: 0, aiMode: "review", confirm: true },
    {
      baseVersion: 1,
      aiMode: "review",
      confirm: true,
      institutional: false,
    },
  ]) {
    const res = await app.inject({
      method: "PUT",
      url: `/api/v1/projects/${projectId}/policy`,
      headers,
      payload,
    });
    assert.equal(res.statusCode, 422);
    assert.equal(res.json().code, "invalid_input");
  }

  // policy_restricted translates to 403
  t.mock.method(database.projects, "setPolicy", async () => {
    throw Object.assign(Error("policy_restricted"), { code: "P0001" });
  });
  const restricted = await app.inject({
    method: "PUT",
    url: `/api/v1/projects/${projectId}/policy`,
    headers,
    payload: {
      baseVersion: 1,
      aiMode: "draft",
      confirm: true,
      guideline: {
        origin: "Pedoman fakultas",
        maximumMode: "draft",
        rules: "Izinkan draf.",
      },
    },
  });
  assert.equal(restricted.statusCode, 403);
  assert.equal(restricted.json().code, "policy_restricted");

  // stale_version on setPolicy reports policyVersion (not project version)
  t.mock.method(database.projects, "get", async () => ({
    id: projectId,
    name: "Skripsi",
    degree: "S1" as const,
    language: "id" as const,
    stage: "explore" as const,
    version: 7,
    archived: false,
    policyVersion: 3,
    aiMode: "review" as const,
  }));
  t.mock.method(database.projects, "setPolicy", async () => {
    throw Object.assign(Error("stale_version"), { code: "P0001" });
  });
  const stale = await app.inject({
    method: "PUT",
    url: `/api/v1/projects/${projectId}/policy`,
    headers: { ...headers, "idempotency-key": randomUUID() },
    payload: { baseVersion: 1, aiMode: "manual", confirm: true },
  });
  assert.equal(stale.statusCode, 409);
  assert.equal(stale.json().code, "stale_version");
  assert.equal(stale.json().currentVersion, 3);

  // GET /billing/entitlements returns computed Entitlements with no-store
  t.mock.method(database.projects, "entitlements", async () => ({
    subscription: {
      plan: "pilot",
      planVersion: 1,
      state: "trial" as const,
      accessUntil: "2027-01-01T00:00:00Z",
      isActive: true,
      features: { review: true },
    },
    period: {
      startsAt: "2026-12-01T00:00:00Z",
      endsAt: "2027-01-01T00:00:00Z",
      allowance: 50,
      reserved: 2,
      used: 8,
    },
  }));
  const ent = await app.inject({
    method: "GET",
    url: "/api/v1/billing/entitlements",
    headers: { cookie: "__Host-risetku=rani" },
  });
  assert.equal(ent.statusCode, 200);
  assert.equal(ent.headers["cache-control"], "no-store");
  assert.deepEqual(ent.json(), {
    plan: "pilot",
    planVersion: 1,
    state: "trial",
    accessUntil: "2027-01-01T00:00:00Z",
    operations: ["review"],
    quota: {
      startsAt: "2026-12-01T00:00:00Z",
      endsAt: "2027-01-01T00:00:00Z",
      allowance: 50,
      reserved: 2,
      used: 8,
      available: 40,
    },
  });
});
