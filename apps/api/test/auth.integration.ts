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
  const app = await createApp(
    {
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
    },
    {
      host: "127.0.0.1",
      port: 55432,
      database,
      user: "riset_app",
      password: process.env.RISETKU_DB_PASSWORD,
      max: 1,
    },
  );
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
  assert.equal(Object.hasOwn(config.json(), "localOrigin"), false);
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
  assert.equal(success.headers.location, "/beranda");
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
  await t.test(
    "Projects HTTP API isolates two accounts, enforces idempotency, versions and archiving",
    async () => {
      const arifSessionRes = await get("session", googleCookie);
      assert.equal(arifSessionRes.statusCode, 200);
      const arifHeaders = (key = randomUUID()) => ({
        origin,
        cookie: googleCookie,
        "x-csrf-token": arifSessionRes.json().csrfToken as string,
        "idempotency-key": key,
        "content-type": "application/json",
      });
      const raniHeaders = (key = randomUUID()) => ({
        origin,
        cookie: emailLogin.cookie,
        "x-csrf-token": emailLogin["x-csrf-token"],
        "idempotency-key": key,
        "content-type": "application/json",
      });

      const createKey = randomUUID();
      const arifBody = {
        name: "Tesis Arif",
        degree: "S2",
        field: "Manajemen",
        language: "id",
        stage: "proposal",
      };
      const initial = {
        ...arifBody,
        context: { topic: "UMKM", title: "Akses modal" },
        draftText: "Topik: UMKM",
      };
      const created = await app.inject({
        method: "POST",
        url: "/api/v1/projects",
        headers: arifHeaders(createKey),
        payload: initial,
      });
      assert.equal(created.statusCode, 201, created.body);
      assert.equal(created.headers["cache-control"], "no-store");
      const arifProject = created.json();
      assert.deepEqual(arifProject, {
        ...arifBody,
        id: arifProject.id,
        archived: false,
        policyVersion: 1,
        aiMode: "manual",
        effectiveMode: "manual",
        version: 1,
      });

      {
        const url = "/api/v1/projects/" + arifProject.id + "/workspace";
        const save = (
          baseVersion: number,
          change: Record<string, unknown>,
          headers = arifHeaders(),
        ) =>
          app.inject({
            method: "POST",
            url,
            headers,
            payload: { baseVersion, change },
          });
        const start = { kind: "start", entry: "draft" };
        assert.equal((await save(0, start, raniHeaders())).statusCode, 404);
        assert.equal(
          (await save(0, start, { ...arifHeaders(), "x-csrf-token": "bad" }))
            .statusCode,
          403,
        );
        assert.equal(
          (await save(0, { ...start, accountId: randomUUID() })).statusCode,
          422,
        );
        const same = arifHeaders();
        const opened = await save(0, start, same);
        assert.equal(opened.statusCode, 200, opened.body);
        assert.equal(opened.json().tasks.length, 7);
        assert.equal(opened.json().title, "Akses modal");
        assert.equal(opened.json().topic, "UMKM");
        assert.equal(opened.json().drafts[0].body, "Topik: UMKM");
        assert.equal((await save(0, start, same)).json().version, 1);
        assert.equal((await save(0, start)).statusCode, 409);
        const draft = {
          kind: "draft",
          chapter: "Pendahuluan",
          body: "Tujuan penelitian",
        };
        for (const [i, change] of [
          draft,
          { ...draft, body: "Perbaikan" },
          { kind: "note", body: "Catatan" },
          {
            kind: "source",
            title: "Sumber",
            author: "Penulis",
            doi: "10.1234/test",
          },
          { kind: "task", id: opened.json().tasks[0].id, outcome: "Hasil" },
        ].entries()) {
          const saved = await save(i + 1, change);
          assert.equal(saved.statusCode, 200, saved.body);
        }
        const read = await app.inject({
          method: "GET",
          url,
          headers: arifHeaders(),
        });
        assert.equal(read.json().drafts[1].version, 2);
        assert.equal(read.json().tasks[0].done, true);
        const dup = await save(6, {
          kind: "source",
          title: "Buku",
          author: "Pengarang",
          doi: "10.1234/TEST",
        });
        assert.equal(dup.json().code, "duplicate_source");
        const prioritized = await save(6, {
          kind: "prioritize",
          id: opened.json().tasks[2].id,
        });
        assert.equal(prioritized.json().tasks[2].priority, true);
        const reopened = await save(7, {
          kind: "task",
          id: opened.json().tasks[0].id,
          outcome: null,
        });
        assert.equal(reopened.json().tasks[0].done, false);
        const revision = {
          kind: "context",
          context: { title: "Revisi", objective: "Menguji akses" },
        };
        const revised = await save(8, revision);
        assert.equal(revised.json().title, "Revisi");
        assert.equal(revised.json().topic, "");
        assert.equal((await save(8, revision)).statusCode, 409);
        assert.equal(
          (await save(9, { ...start, draftText: "Timpa" })).statusCode,
          422,
        );
        assert.equal(
          (await app.inject({ method: "GET", url, headers: raniHeaders() }))
            .statusCode,
          404,
        );
      }
      // Identical idempotent retry returns 201 with the exact same project ID
      const retry = await app.inject({
        method: "POST",
        url: "/api/v1/projects",
        headers: arifHeaders(createKey),
        payload: initial,
      });
      assert.equal(retry.statusCode, 201);
      assert.equal(retry.json().id, arifProject.id);
      const current = await get(
        "projects/" + arifProject.id + "/workspace",
        googleCookie,
      );
      assert.equal(current.json().title, "Revisi");
      assert.equal(current.json().drafts[0].version, 1);
      for (const payload of [
        arifBody,
        { ...initial, context: { title: "Lain" } },
        { ...initial, draftText: "Ganti" },
      ]) {
        const changed = await app.inject({
          method: "POST",
          url: "/api/v1/projects",
          headers: arifHeaders(createKey),
          payload,
        });
        assert.equal(changed.statusCode, 409);
        assert.equal(changed.json().code, "request_conflict");
      }

      // Reusing same key with different payload returns 409 request_conflict
      const conflict = await app.inject({
        method: "POST",
        url: "/api/v1/projects",
        headers: arifHeaders(createKey),
        payload: { ...arifBody, name: "Tesis Berbeda" },
      });
      assert.equal(conflict.statusCode, 409);
      assert.equal(conflict.json().code, "request_conflict");

      // Create second project for Arif to verify keyset pagination & search
      const secondCreated = await app.inject({
        method: "POST",
        url: "/api/v1/projects",
        headers: arifHeaders(),
        payload: {
          name: "Artikel Metodologi",
          degree: "S2",
          language: "en",
          stage: "explore",
        },
      });
      assert.equal(secondCreated.statusCode, 201);
      const arifSecond = secondCreated.json();
      assert.equal("field" in arifSecond, false);

      // Rani cannot read or update Arif's project (uniform 404)
      const foreignGet = await get(
        `projects/${arifProject.id}`,
        emailLogin.cookie,
      );
      assert.equal(foreignGet.statusCode, 404);
      assert.equal(foreignGet.json().code, "not_found");

      const foreignPatch = await app.inject({
        method: "PATCH",
        url: `/api/v1/projects/${arifProject.id}`,
        headers: raniHeaders(),
        payload: {
          baseVersion: 1,
          name: "Diubah Rani",
          stage: "seminar",
          archived: false,
        },
      });
      assert.equal(foreignPatch.statusCode, 404);
      assert.equal(foreignPatch.json().code, "not_found");

      // Arif lists own projects with limit=1 and walks cursor
      const page1 = await get("projects?limit=1", googleCookie);
      assert.equal(page1.statusCode, 200);
      assert.equal(page1.json().items.length, 1);
      assert.ok(page1.json().nextCursor);
      const page2 = await get(
        `projects?limit=1&cursor=${encodeURIComponent(page1.json().nextCursor as string)}`,
        googleCookie,
      );
      assert.equal(page2.statusCode, 200);
      assert.equal(page2.json().items.length, 1);
      assert.equal(page2.json().nextCursor, undefined);
      assert.deepEqual(
        new Set([page1.json().items[0].id, page2.json().items[0].id]),
        new Set([arifProject.id, arifSecond.id]),
      );

      // Rani cannot replay Arif's cursor
      const stolenCursor = await get(
        `projects?limit=1&cursor=${encodeURIComponent(page1.json().nextCursor as string)}`,
        emailLogin.cookie,
      );
      assert.equal(stolenCursor.statusCode, 422);

      // Search filter q matches by name or field
      const searched = await get("projects?q=Manajemen", googleCookie);
      assert.equal(searched.statusCode, 200);
      assert.deepEqual(
        searched.json().items.map((p: { id: string }) => p.id),
        [arifProject.id],
      );

      // Owner GET, PATCH, idempotent retry, stale_version with currentVersion
      const ownGet = await get(`projects/${arifProject.id}`, googleCookie);
      assert.equal(ownGet.statusCode, 200);
      assert.equal(ownGet.json().name, "Tesis Arif");

      const patchKey = randomUUID();
      const archivePayload = {
        baseVersion: 1,
        name: "Tesis Arif",
        stage: "revision",
        archived: true,
      };
      const archivedRes = await app.inject({
        method: "PATCH",
        url: `/api/v1/projects/${arifProject.id}`,
        headers: arifHeaders(patchKey),
        payload: archivePayload,
      });
      assert.equal(archivedRes.statusCode, 200, archivedRes.body);
      assert.equal(archivedRes.json().version, 2);
      assert.equal(archivedRes.json().archived, true);

      assert.equal(
        (await get("projects/" + arifProject.id + "/workspace", googleCookie))
          .statusCode,
        404,
      );
      assert.equal(
        (
          await app.inject({
            method: "POST",
            url: "/api/v1/projects/" + arifProject.id + "/workspace",
            headers: arifHeaders(),
            payload: {
              baseVersion: 8,
              change: { kind: "note", body: "Arsip" },
            },
          })
        ).statusCode,
        404,
      );
      // Idempotent retry of PATCH does not bump version
      const retryPatch = await app.inject({
        method: "PATCH",
        url: `/api/v1/projects/${arifProject.id}`,
        headers: arifHeaders(patchKey),
        payload: archivePayload,
      });
      assert.equal(retryPatch.statusCode, 200);
      assert.equal(retryPatch.json().version, 2);

      // Stale version returns 409 with currentVersion
      const stale = await app.inject({
        method: "PATCH",
        url: `/api/v1/projects/${arifProject.id}`,
        headers: arifHeaders(),
        payload: {
          baseVersion: 1,
          name: "Lama",
          stage: "proposal",
          archived: false,
        },
      });
      assert.equal(stale.statusCode, 409);
      assert.equal(stale.json().code, "stale_version");
      assert.equal(stale.json().currentVersion, 2);

      // Archived project moves out of active list into archived=true list
      const activeList = await get("projects?archived=false", googleCookie);
      assert.deepEqual(
        activeList.json().items.map((p: { id: string }) => p.id),
        [arifSecond.id],
      );
      const archivedList = await get("projects?archived=true", googleCookie);
      assert.deepEqual(
        archivedList.json().items.map((p: { id: string }) => p.id),
        [arifProject.id],
      );

      // Editing name while archived is rejected with 409 project_archived
      const editArchived = await app.inject({
        method: "PATCH",
        url: `/api/v1/projects/${arifProject.id}`,
        headers: arifHeaders(),
        payload: {
          baseVersion: 2,
          name: "Diubah Saat Arsip",
          stage: "revision",
          archived: false,
        },
      });
      assert.equal(editArchived.statusCode, 409);
      assert.equal(editArchived.json().code, "project_archived");

      // Restoring archived project with same name and stage succeeds
      const restored = await app.inject({
        method: "PATCH",
        url: `/api/v1/projects/${arifProject.id}`,
        headers: arifHeaders(),
        payload: {
          baseVersion: 2,
          name: "Tesis Arif",
          stage: "revision",
          archived: false,
        },
      });
      assert.equal(restored.statusCode, 200);
      assert.equal(restored.json().version, 3);
      assert.equal(restored.json().archived, false);

      // S1-05: Entitlements without active subscription return free/none with empty operations
      const freeEntitlements = await get("billing/entitlements", googleCookie);
      assert.equal(freeEntitlements.statusCode, 200);
      assert.equal(freeEntitlements.headers["cache-control"], "no-store");
      assert.deepEqual(freeEntitlements.json(), {
        plan: "free",
        planVersion: 1,
        state: "none",
        operations: [],
      });

      const extractUrl =
        "/api/v1/projects/" + arifProject.id + "/context-extraction";
      const extraction = {
        text: "Penelitian ini menggunakan survei di Bandung.",
        route: "Ollama/fixture",
        consent: true,
        baseVersion: 9,
        policyVersion: 1,
      };
      const attempt = (
        headers: ReturnType<typeof arifHeaders>,
        payload = extraction,
      ) => app.inject({ method: "POST", url: extractUrl, headers, payload });
      assert.equal((await attempt(raniHeaders())).statusCode, 404);
      assert.equal(
        (await attempt(arifHeaders(), { ...extraction, consent: false }))
          .statusCode,
        422,
      );
      assert.equal(
        (await attempt({ ...arifHeaders(), "x-csrf-token": "bad" })).statusCode,
        403,
      );
      assert.equal((await attempt(arifHeaders())).statusCode, 403);
      assert.deepEqual(
        (
          await get(
            "projects/" + arifProject.id + "/context-extraction",
            googleCookie,
          )
        ).json().routes,
        [],
      );
      // S1-05: Initial policy is manual with policyVersion 1; foreign user gets 404
      const initialPolicy = await get(
        `projects/${arifProject.id}/policy`,
        googleCookie,
      );
      assert.equal(initialPolicy.statusCode, 200);
      assert.deepEqual(initialPolicy.json(), {
        policyVersion: 1,
        aiMode: "manual",
        effectiveMode: "manual",
      });
      assert.equal(
        (await get(`projects/${arifProject.id}/policy`, emailLogin.cookie))
          .statusCode,
        404,
      );

      // S1-05: Confirming review guideline raises policyVersion, keeps effectiveMode manual without active period
      const policyKey = randomUUID();
      const reviewPolicyBody = {
        baseVersion: 1,
        aiMode: "review",
        confirm: true,
        guideline: {
          origin: "Pedoman fakultas",
          maximumMode: "review",
          rules: "Tinjauan saja.",
        },
      };
      const setPolicyRes = await app.inject({
        method: "PUT",
        url: `/api/v1/projects/${arifProject.id}/policy`,
        headers: arifHeaders(policyKey),
        payload: reviewPolicyBody,
      });
      assert.equal(setPolicyRes.statusCode, 200, setPolicyRes.body);
      assert.equal(setPolicyRes.json().policyVersion, 2);
      assert.equal(setPolicyRes.json().aiMode, "review");
      assert.equal(setPolicyRes.json().effectiveMode, "manual");
      assert.deepEqual(
        setPolicyRes.json().guideline,
        reviewPolicyBody.guideline,
      );
      assert.ok(setPolicyRes.json().confirmedAt);

      // Idempotent retry of setPolicy returns 200 without bumping policyVersion
      const retryPolicy = await app.inject({
        method: "PUT",
        url: `/api/v1/projects/${arifProject.id}/policy`,
        headers: arifHeaders(policyKey),
        payload: reviewPolicyBody,
      });
      assert.equal(retryPolicy.statusCode, 200);
      assert.equal(retryPolicy.json().policyVersion, 2);

      // Key conflict and stale baseVersion on setPolicy
      const conflictPolicy = await app.inject({
        method: "PUT",
        url: `/api/v1/projects/${arifProject.id}/policy`,
        headers: arifHeaders(policyKey),
        payload: { ...reviewPolicyBody, aiMode: "manual" },
      });
      assert.equal(conflictPolicy.statusCode, 409);
      assert.equal(conflictPolicy.json().code, "request_conflict");

      const stalePolicy = await app.inject({
        method: "PUT",
        url: `/api/v1/projects/${arifProject.id}/policy`,
        headers: arifHeaders(),
        payload: { baseVersion: 1, aiMode: "manual", confirm: true },
      });
      assert.equal(stalePolicy.statusCode, 409);
      assert.equal(stalePolicy.json().code, "stale_version");
      assert.equal(stalePolicy.json().currentVersion, 2);

      // Loosening aiMode beyond confirmed guideline ceiling is rejected with 403 policy_restricted
      const loosenPolicy = await app.inject({
        method: "PUT",
        url: `/api/v1/projects/${arifProject.id}/policy`,
        headers: arifHeaders(),
        payload: { baseVersion: 2, aiMode: "draft", confirm: true },
      });
      assert.equal(loosenPolicy.statusCode, 403);
      assert.equal(loosenPolicy.json().code, "policy_restricted");

      // Foreign user cannot update policy
      const foreignPolicyPut = await app.inject({
        method: "PUT",
        url: `/api/v1/projects/${arifProject.id}/policy`,
        headers: raniHeaders(),
        payload: { baseVersion: 2, aiMode: "manual", confirm: true },
      });
      assert.equal(foreignPolicyPut.statusCode, 404);

      // Tightening back to manual succeeds and bumps policyVersion to 3
      const tightenPolicy = await app.inject({
        method: "PUT",
        url: `/api/v1/projects/${arifProject.id}/policy`,
        headers: arifHeaders(),
        payload: { baseVersion: 2, aiMode: "manual", confirm: true },
      });
      assert.equal(tightenPolicy.statusCode, 200);
      assert.equal(tightenPolicy.json().policyVersion, 3);
      assert.equal(tightenPolicy.json().aiMode, "manual");
      assert.equal(tightenPolicy.json().effectiveMode, "manual");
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
