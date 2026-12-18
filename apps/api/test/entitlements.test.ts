import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { createApp } from "../src/app.js";
import { Identity } from "../src/auth/identity.js";
import { Database } from "../src/database.js";
import { buildEntitlements } from "../src/billing/entitlements.js";
import type { Session } from "../src/project-store.js";

test("Entitlements require an active subscription and quota period", () => {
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
});

test("Entitlements endpoint requires an authenticated session and prevents caching", async (t) => {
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

  const anon = await app.inject({
    method: "GET",
    url: "/api/v1/billing/entitlements",
  });
  assert.equal(anon.statusCode, 401);
  assert.equal(anon.headers["cache-control"], "no-store");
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
