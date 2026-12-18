import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import {
  ContextModel,
  configuredRoutes,
  extractionSchema,
  restrictedText,
  verifySuggestions,
} from "../src/projects/context-model.js";
import { ContextExtractionService } from "../src/projects/context-extraction.js";
import type { Database } from "../src/database.js";
import type { Session } from "../src/project-store.js";
import type { PolicyRecord } from "../src/policy/entitlements.js";

const text =
  "Tujuan penelitian ini adalah mengukur aktivitas membaca.\nMetode: survei kuantitatif.";
const route = "OpenAI/fixture";
const input = {
  route,
  policyVersion: 2,
  baseVersion: 0,
  consent: true as const,
  text,
};
test("Require consent and enforce server-owned routes, input size and sensitive patterns", () => {
  assert.equal(
    configuredRoutes({ RISETKU_CONTEXT_OPENAI_MODEL: "test" }).size,
    0,
  );
  assert.equal(
    configuredRoutes({ RISETKU_CONTEXT_OLLAMA_MODEL: "../../other" }).size,
    0,
  );
  assert.equal(extractionSchema.safeParse(input).success, true);
  for (const patch of [
    { consent: false },
    { text: "x".repeat(12001) },
    { url: "https://example.org" },
    { tools: ["save"] },
  ]) {
    assert.equal(
      extractionSchema.safeParse({ ...input, ...patch }).success,
      false,
    );
  }
  for (const token of [
    "NIM: 010000",
    "user@example.org",
    "nama responden: X",
    "081234567890",
    "api_key=secret",
  ])
    assert.equal(restrictedText(token), true);
  assert.equal(restrictedText(text), false);
});
test("Discard paraphrases, malformed output, invented material and unexpected keys", () => {
  assert.deepEqual(
    verifySuggestions(
      '{"objective":"menilai aktivitas membaca","method":"survei kuantitatif"}',
      text,
    ),
    { method: "survei kuantitatif" },
  );
  assert.equal(
    verifySuggestions(
      '{"reason":"survei kuantitatif","question":"survei kuantitatif."}',
      text,
    ),
    null,
  );
  for (const raw of [
    "{}",
    "[]",
    "bad",
    '{"method":"bukan survei"}',
    '{"method":"survei","action":"save"}',
    '{"method":["survei"]}',
  ])
    assert.equal(verifySuggestions(raw, text), null);
});
test("Send only the consented excerpt to one configured route, do not follow redirects or retry", async (t) => {
  const routes = configuredRoutes({
    RISETKU_CONTEXT_OPENAI_MODEL: "fixture",
    RISETKU_CONTEXT_OPENAI_KEY: "secret",
    RISETKU_CONTEXT_GEMINI_MODEL: "fixture",
    RISETKU_CONTEXT_GEMINI_KEY: "other",
  });
  const model = new ContextModel();
  let attempts = 0;
  const send = t.mock.method(
    globalThis,
    "fetch",
    async (url: string, init: RequestInit) => {
      attempts++;
      assert.equal(url, "https://api.openai.com/v1/chat/completions");
      assert.equal(init.redirect, "error");
      const body = JSON.parse(String(init.body));
      assert.deepEqual(JSON.parse(body.messages[1].content), {
        document: text,
      });
      assert.equal(body.store, false);
      assert.equal(body.tools, undefined);
      return Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: { content: '{"method":"survei kuantitatif"}' },
          },
        ],
        usage: { prompt_tokens: 80, completion_tokens: 10 },
      });
    },
  );
  const selected = routes.get(route)!;
  const result = await model.extract(selected, text);
  assert.deepEqual(result, {
    status: "succeeded",
    suggestions: { method: "survei kuantitatif" },
    inputTokens: 80,
    outputTokens: 10,
  });
  send.mock.mockImplementation(async () => {
    attempts++;
    throw new Error("timeout");
  });
  assert.equal((await model.extract(selected, text)).status, "unknown");
  assert.equal(attempts, 2);
});
test("Manual mode, missing entitlements and stale inputs block calls, policy changes withhold results", async (t) => {
  const policy: PolicyRecord = {
    policyVersion: 2,
    aiMode: "review",
    archived: false,
    confirmedAt: new Date().toISOString(),
    institutionalCeiling: null,
    guideline: { maximumMode: "review", origin: "Kampus", rules: "Tinjauan" },
    entitlements: {
      subscription: {
        plan: "pro",
        planVersion: 1,
        state: "active",
        accessUntil: "2030-01-01",
        isActive: true,
        features: { review: true },
      },
      period: {
        id: randomUUID(),
        startsAt: "2026-01-01",
        endsAt: "2030-01-01",
        allowance: 5,
        reserved: 0,
        used: 0,
      },
    },
  };
  const settlements: string[] = [];
  const db = {
    projects: {
      contextTransaction: async (
        _: Session,
        _id: string,
        work: (
          client: unknown,
          record: PolicyRecord,
          version: number,
        ) => Promise<unknown>,
      ) =>
        work(
          {
            query: async (sql: string, args: string[]) => {
              if (sql.includes("finish_context_review"))
                settlements.push(args[1]!);
              if (sql.includes("LEFT JOIN")) return { rows: [] };
              return { rows: [{ attempts: 0, id: randomUUID() }] };
            },
          },
          policy,
          0,
        ),
    },
  } as unknown as Database;
  const model = new ContextModel();
  model.routes.set(route, {
    provider: "OpenAI",
    model: "fixture",
    url: "https://example.invalid",
  });
  const send = t.mock.method(model, "extract", async () => {
    policy.aiMode = "manual";
    return {
      status: "succeeded",
      suggestions: { method: "survei kuantitatif" },
    };
  });
  const service = new ContextExtractionService(db, model);
  const run = (patch = {}) =>
    service.extract(
      {} as Session,
      randomUUID(),
      randomUUID(),
      { ...input, ...patch },
      async () => true,
    );
  policy.aiMode = "manual";
  await assert.rejects(run(), { status: 403 });
  policy.aiMode = "review";
  const period = policy.entitlements.period;
  policy.entitlements.period = null;
  await assert.rejects(run(), { status: 403 });
  policy.entitlements.period = period;
  await assert.rejects(run({ baseVersion: 1 }), { status: 409 });
  await assert.rejects(run({ text: text + " NIM: 123456" }), { status: 422 });
  await assert.rejects(run({ route: "other" }), { status: 403 });
  assert.equal(send.mock.callCount(), 0);
  await assert.rejects(run(), { status: 409 });
  assert.deepEqual(settlements, ["stale"]);
});
