import { strict as assert } from "node:assert";
import {
  generateKeyPairSync,
  sign,
  randomBytes,
  randomUUID,
} from "node:crypto";
import test from "node:test";
import { Pool } from "pg";
import { ProjectStore } from "../src/project-store.js";
import { createApp } from "../src/app.js";
import type { Letter } from "../src/auth/config.js";
import { Identity } from "../src/auth/identity.js";

test("Better Auth · registration, sessions, recovery and isolation", async (t) => {
  const database = process.env.RISETKU_TEST_DB;
  assert.match(database ?? "", /^check_[0-9a-f]{32}$/);
  const letters: Letter[] = [];
  const origin = "https://app.example.org";
  const app = await createApp({
    origin,
    secret: randomBytes(32).toString("hex"),
    database: {
      host: "127.0.0.1",
      port: 55432,
      database,
      user: "riset_login",
      password: process.env.RISETKU_AUTH_DB_PASSWORD,
    },
    google: {
      clientId: "test.apps.googleusercontent.com",
      clientSecret: "synthetic",
    },
    deliver: async (letter) => {
      letters.push(letter);
    },
  });
  t.after(() => app.close());
  await app.init();
  const identity = app.get(Identity);
  assert.equal(await identity.ready(), true);
  await assert.rejects(identity.pool.query("SELECT * FROM riset.projects"), {
    code: "42501",
  });
  await assert.rejects(identity.pool.query("SELECT * FROM authn.event"), {
    code: "42501",
  });
  const get = (url: string, cookie = "") =>
    app.inject({ method: "GET", url: "/api/v1/" + url, headers: { cookie } });
  const config = await get("auth/config");
  assert.equal(config.statusCode, 200);
  assert.equal(config.json().googleEnabled, true);
  function secureCookie(value: string | string[] | undefined, name: string) {
    const raw = [value].flat().find((s) => s?.startsWith(name + "="));
    assert.ok(raw);
    for (const flag of [
      /; Secure/i,
      /; HttpOnly/i,
      /; SameSite=Lax/i,
      /; Path=\//i,
    ])
      assert.match(raw, flag);
    assert.doesNotMatch(raw, /Domain=/i);
    return raw.split(";")[0]!;
  }
  const cookie = secureCookie(
    config.headers["set-cookie"],
    "__Host-risetku.csrf",
  );
  const guest = {
    origin,
    cookie,
    "x-csrf-token": config.json().csrfToken as string,
  };
  const post = (
    action: string,
    payload: Record<string, string>,
    headers: Record<string, string> = guest,
  ) =>
    app.inject({ method: "POST", url: "/api/v1/" + action, headers, payload });
  const email = "student@example.org",
    password = randomUUID();
  const creds = { email, password };
  const signup = { ...creds, name: "Rani" };
  assert.equal(
    (
      await post("auth/register", signup, {
        ...guest,
        origin: "https://other.example.org",
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (await post("auth/register", signup, { ...guest, "x-csrf-token": "wrong" }))
      .statusCode,
    403,
  );
  assert.equal(
    (await post("auth/register", { ...signup, role: "admin" })).statusCode,
    422,
  );
  assert.equal(
    (await post("auth/register", { ...signup, password: "short" })).statusCode,
    422,
  );
  assert.equal((await post("auth/register", signup)).statusCode, 204);
  assert.equal((await post("auth/register", signup)).statusCode, 204);
  assert.equal(
    (await post("auth/login", creds)).json().code,
    "verification_required",
  );
  const link = (purpose: Letter["purpose"]) => {
    const letter = letters.find((l) => l.purpose === purpose && l.to === email);
    assert.ok(letter);
    const url = new URL(letter.link);
    assert.equal(url.origin, origin);
    assert.equal(url.search, "");
    const token = new URLSearchParams(url.hash.slice(1)).get("token");
    assert.ok(token);
    return token;
  };
  assert.equal(
    (await post("auth/verify-email", { token: link("verify") })).statusCode,
    204,
  );
  async function login(secret = password) {
    const res = await post("auth/login", { email, password: secret });
    assert.equal(res.statusCode, 204, res.body);
    assert.equal(res.body, "");
    const cookie = secureCookie(res.headers["set-cookie"], "__Host-risetku");
    const session = await get("session", cookie);
    assert.equal(session.statusCode, 200);
    assert.equal(session.headers["cache-control"], "no-store");
    assert.deepEqual(Object.keys(session.json()).sort(), [
      "accountId",
      "csrfToken",
      "email",
      "expiresAt",
      "name",
    ]);
    assert.equal(session.json().email, email);
    return {
      origin,
      cookie,
      "x-csrf-token": session.json().csrfToken as string,
      "idempotency-key": randomUUID(),
    };
  }
  const first = await login(),
    second = await login();
  assert.notEqual(first.cookie, second.cookie);
  assert.equal(
    (
      await post(
        "logout",
        {},
        { ...first, "x-csrf-token": second["x-csrf-token"] },
      )
    ).statusCode,
    403,
  );
  assert.equal((await post("logout", {}, first)).statusCode, 204);
  assert.equal((await get("session", first.cookie)).statusCode, 401);
  assert.equal((await get("session", second.cookie)).statusCode, 200);
  const third = await login();
  assert.equal((await post("logout-all", {}, second)).statusCode, 204);
  for (const s of [second, third])
    assert.equal((await get("session", s.cookie)).statusCode, 401);
  const fourth = await login();
  assert.equal(
    (await post("auth/forgot-password", { email: "unknown@example.org" }))
      .statusCode,
    204,
  );
  assert.equal((await post("auth/forgot-password", { email })).statusCode, 204);
  const reset = { token: link("reset"), newPassword: randomUUID() };
  assert.equal((await post("auth/reset-password", reset)).statusCode, 204);
  assert.equal((await post("auth/reset-password", reset)).statusCode, 400);
  assert.equal((await get("session", fourth.cookie)).statusCode, 401);
  assert.equal((await post("auth/login", creds)).statusCode, 401);
  const emailLogin = await login(reset.newPassword);
  const google = await post("auth/google", {});
  assert.equal(google.statusCode, 200, google.body);
  const url = new URL(google.json().url);
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(
    url.searchParams.get("redirect_uri"),
    origin + "/api/v1/auth/callback/google",
  );
  assert.ok(url.searchParams.has("state"));
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  const cb = await get("auth/callback/google?state=invalid&code=invalid");
  assert.equal(cb.headers.location, "/masuk?google=gagal");
  // Only replace Google's two HTTP endpoints. Better Auth still verifies the
  // signed ID token, nonce, one-time state and session against PostgreSQL.
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const kid = randomUUID();
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const profile = {
    iss: "https://accounts.google.com",
    sub: "109876543210987654321",
    email: "google@example.org",
    email_verified: true,
    name: "Arif",
    iat: now,
    exp: now + 300,
    aud: url.searchParams.get("client_id"),
    nonce: url.searchParams.get("nonce"),
  };
  assert.ok(profile.nonce);
  t.mock.method(globalThis, "fetch", async (input: string | Request | URL) => {
    const target = input instanceof Request ? input.url : String(input);
    if (target === "https://www.googleapis.com/oauth2/v3/certs")
      return Response.json({
        keys: [{ ...publicKey.export({ format: "jwk" }), alg: "RS256", kid }],
      });
    assert.equal(target, "https://oauth2.googleapis.com/token");
    const payload = encode({ alg: "RS256", kid }) + "." + encode(profile);
    const signature = sign("sha256", Buffer.from(payload), privateKey).toString(
      "base64url",
    );
    return Response.json({
      id_token: payload + "." + signature,
      token_type: "Bearer",
      access_token: "synthetic-access",
      expires_in: 300,
    });
  });
  const stateCookies = [google.headers["set-cookie"]]
    .flat()
    .map((c) => c?.split(";")[0])
    .join("; ");
  const callback =
    "auth/callback/google?code=synthetic&state=" +
    encodeURIComponent(url.searchParams.get("state")!);
  const success = await get(callback, stateCookies);
  assert.equal(success.headers.location, "/akun");
  const googleCookie = secureCookie(
    success.headers["set-cookie"],
    "__Host-risetku",
  );
  assert.equal(
    (await get("session", googleCookie)).json().email,
    profile.email,
  );
  assert.equal(
    (await get(callback, stateCookies)).headers.location,
    "/masuk?google=gagal",
  );
  await t.test(
    "ProjectStore isolates two verified accounts on one pooled connection",
    async () => {
      const pool = new Pool({
        host: "127.0.0.1",
        port: 55432,
        database,
        user: "riset_app",
        password: process.env.RISETKU_DB_PASSWORD,
        max: 1,
      });
      try {
        const projects = new ProjectStore(pool);
        const rani = await identity.session(emailLogin.cookie);
        const arif = await identity.session(googleCookie);
        assert.ok(rani && arif);
        const createKey = randomUUID();
        const data = {
          name: "Skripsi",
          degree: "S1",
          language: "id",
          stage: "explore",
        } as const;
        const id = await projects.create(rani, createKey, data);
        assert.equal(await projects.create(rani, createKey, data), id);
        assert.equal(await projects.get(arif, id), null);
        const update = {
          baseVersion: 1,
          name: "Riset",
          stage: "proposal",
          archived: false,
        } as const;
        await assert.rejects(projects.update(arif, id, randomUUID(), update), {
          code: "P0002",
        });
        assert.equal(await projects.update(rani, id, randomUUID(), update), 2);
        assert.equal(
          await projects.confirmGuideline(rani, id, randomUUID(), {
            baseVersion: 1,
            confirm: true,
            guideline: {
              origin: "Fakultas",
              maximumMode: "review",
              rules: "Tinjauan saja.",
            },
          }),
          2,
        );
        assert.deepEqual(await projects.get(rani, id), {
          ...data,
          id,
          name: "Riset",
          stage: "proposal",
          version: 2,
          policyVersion: 2,
          archived: false,
          aiMode: "manual",
        });
        await assert.rejects(projects.update(rani, id, randomUUID(), update), {
          message: "stale_version",
        });
        assert.equal(
          (await pool.query("SELECT * FROM riset.projects")).rowCount,
          0,
        );
      } finally {
        await pool.end();
      }
    },
  );
  const tokens = await identity.pool.query(
    `SELECT 1 FROM authn.account WHERE "providerId"='google' AND ("accessToken" IS NOT NULL OR "refreshToken" IS NOT NULL OR "idToken" IS NOT NULL)`,
  );
  assert.equal(tokens.rowCount, 0);
  const nextLogin = await post("auth/google", {});
  const nextUrl = new URL(nextLogin.json().url);
  const nextCookies = [nextLogin.headers["set-cookie"]]
    .flat()
    .map((c) => c?.split(";")[0])
    .join("; ");
  const wrongNonce = await get(
    "auth/callback/google?code=synthetic&state=" +
      encodeURIComponent(nextUrl.searchParams.get("state")!),
    nextCookies,
  );
  assert.equal(wrongNonce.headers.location, "/masuk?google=gagal");
  await identity.pool.query(
    `UPDATE authn.session SET "expiresAt"=now()-interval '1 minute' WHERE "userId"=(SELECT id FROM authn."user" WHERE email=$1)`,
    [profile.email],
  );
  assert.equal((await get("session", googleCookie)).statusCode, 401);
  for (let i = 0; i < 5; i++) {
    const res = await post("auth/resend-verification", {
      email: "other@example.org",
    });
    assert.equal(res.statusCode, i === 4 ? 429 : 204);
    if (i === 4) assert.equal(res.headers["retry-after"], "600");
  }
});
