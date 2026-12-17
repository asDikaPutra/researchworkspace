import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, scenario, scenarios } from "./demo.ts";
import { simulate, retrieve, validate } from "./policy.ts";

const cases = {
  ready: ["succeeded", "awaiting_confirmation", "charged", "A"],
  manual: ["blocked", "mode_denied", "untouched", ""],
  review: ["succeeded", "review_ready", "charged", "A"],
  metadata: ["blocked", "source_unavailable", "untouched", ""],
  causal: ["failed", "unsupported_claim", "released", "A"],
  wrong: ["failed", "citation_mismatch", "released", "A"],
  fallback: ["succeeded", "awaiting_confirmation", "charged", "AB"],
  private: ["failed", "no_safe_fallback", "released", "A"],
  timeout: ["unknown", "reconcile_first", "reserved", "A"],
  changed: ["stale", "context_changed", "released", "A"],
  deleted: ["stale", "source_unavailable", "released", "A"],
  quota: ["blocked", "quota_exhausted", "untouched", ""],
};
for (const [key, description] of scenarios)
  test(description, () => {
    const result = scenario(key);
    assert.deepEqual(
      [result.status, result.reason, result.quota, result.attempts.join("")],
      cases[key],
    );
    assert.equal(!!result.output, result.status === "succeeded");
  });

for (const [description, change] of [
  ["wrong tenant", (f) => (f.request.tenant = "other")],
  ["wrong project", (f) => (f.request.project = "other")],
  ["cross-project source", (f) => (f.state.sources[0].project = "other")],
  ["source missing", (f) => f.request.sourceIds.push("missing")],
  ["draft lacks evidence", (f) => (f.request.sourceIds = [])],
  ["whole thesis", (f) => (f.request.sections = ["intro", "theory"])],
  ["unknown mode", (f) => (f.state.mode = "legacy")],
  ["missing permission", (f) => (f.state.authorized = false)],
  ["no subscription", (f) => (f.state.entitled = false)],
  ["cancelled", (f) => (f.state.cancelled = true)],
  ["review-only policy", (f) => (f.state.guidelines = "review")],
  ["unapproved providers", (f) => (f.state.allowed = [])],
  ["over cost cap", (f) => (f.state.budget = 2)],
  [
    "vendor fails privacy",
    (f) => f.routes.forEach((r) => (r.privacyApproved = false)),
  ],
  ["not evaluated", (f) => f.routes.forEach((r) => (r.evaluated = false))],
  ["stale paragraph", (f) => f.state.revision++],
])
  test("no dispatch — " + description, () => {
    const f = fixture();
    change(f);
    let calls = 0;
    const result = simulate(
      f.request,
      () => f.state,
      f.routes,
      () => {
        calls++;
        throw Error();
      },
      () => "full",
    );
    assert.equal(result.status, "blocked");
    assert.equal(calls, 0);
  });

test("scope excludes unrelated source and foreign project", () => {
  const { request, state } = fixture();
  state.sources.push(
    { ...state.sources[0], source: "B", quote: "private B" },
    { ...state.sources[0], project: "arif", quote: "private S2" },
  );
  const selected = retrieve(request, state);
  assert.equal(selected.length, 1);
  assert.equal(selected[0].id, "e1");
  assert.ok(!JSON.stringify(selected).includes("private"));
});
test("second factual claim cannot use missing or changed evidence", () => {
  const { request, state } = fixture();
  const refs = retrieve(request, state);
  const draft = (references) => ({
    kind: "draft",
    claims: [
      { text: "first", references: refs },
      { text: "second", references },
    ],
  });
  assert.equal(
    validate(request, draft([]), refs, () => "full"),
    "missing_citation",
  );
  for (const key of ["quote", "version", "locator", "id", "source"]) {
    assert.equal(
      validate(
        request,
        draft([{ ...refs[0], [key]: "different" }]),
        refs,
        () => "full",
      ),
      "citation_mismatch",
    );
  }
  for (const support of ["partial", "contradicts", "unrated"]) {
    assert.equal(
      validate(request, draft(refs), refs, () => support),
      "unsupported_claim",
    );
  }
});
test("no executable action hidden in response", () => {
  const { request } = fixture();
  request.operation = "review";
  assert.equal(
    validate(
      request,
      { kind: "review", question: "Q?", save: true },
      [],
      () => "full",
    ),
    "invalid_output",
  );
  assert.equal(
    validate(request, { kind: "draft", claims: [] }, [], () => "full"),
    "invalid_output",
  );
});
test("unclassified adapter exception holds reservation", () => {
  const { request, state, routes } = fixture();
  const r = simulate(
    request,
    () => state,
    routes,
    () => {
      throw new Error("lost");
    },
    () => "full",
  );
  assert.deepEqual(r.attempts, ["A"]);
  assert.equal(r.quota, "reserved");
});
test("policy change stops fallback", () => {
  const { request, state, routes } = fixture();
  const r = simulate(
    request,
    () => state,
    routes,
    () => {
      state.mode = "manual";
      return { kind: "refused_before_processing" };
    },
    () => "full",
  );
  assert.deepEqual(r.attempts, ["A"]);
  assert.equal(r.status, "stale");
});
test("provider allowance revoked after dispatch", () => {
  const { request, state, routes } = fixture();
  const r = simulate(
    request,
    () => state,
    routes,
    () => {
      state.allowed = [];
      return { kind: "completed", result: {} };
    },
    () => "full",
  );
  assert.equal(r.status, "stale");
  assert.equal(r.output, undefined);
});
test("max two retries after a safe refusal", () => {
  const { request, state, routes } = fixture();
  routes.push({ ...routes[2], name: "D" });
  state.allowed.push("C", "D");
  const r = simulate(
    request,
    () => state,
    routes,
    () => ({ kind: "refused_before_processing" }),
    () => "full",
  );
  assert.deepEqual(r.attempts, ["A", "B", "C"]);
  assert.equal(r.quota, "released");
});

test("review cannot select the draft prompt", () => {
  const { request, state, routes } = fixture();
  request.operation = "review";
  state.mode = "review";
  const r = simulate(
    request,
    () => state,
    routes,
    () => {
      throw Error();
    },
    () => "full",
  );
  assert.equal(r.reason, "invalid_request");
  assert.equal(r.attempts.length, 0);
});
test("assessment outage withholds the draft", () => {
  const { request, state, routes } = fixture();
  const r = simulate(
    request,
    () => state,
    routes,
    () => ({ kind: "completed", result: scenario("ready").output }),
    () => {
      throw new Error("offline");
    },
  );
  assert.equal(r.reason, "assessment_unavailable");
  assert.equal(r.output, undefined);
});
test("revocation during assessment stops publishing", () => {
  const { request, state, routes } = fixture();
  const r = simulate(
    request,
    () => state,
    routes,
    () => ({ kind: "completed", result: scenario("ready").output }),
    () => {
      state.sources[0].available = false;
      return "full";
    },
  );
  assert.equal(r.status, "stale");
  assert.equal(r.quota, "released");
});
