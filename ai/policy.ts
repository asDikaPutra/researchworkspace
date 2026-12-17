// Reference policy for a single synthetic job. No HTTP, storage, ledger or live AI.
// Inputs named State and Assessment are trusted server-side facts, never client or model claims.
export type Mode = "manual" | "review" | "draft";
export type Scope = { tenant: string; project: string };
export type Evidence = Scope & {
  id: string;
  source: string;
  version: number;
  locator: string;
  quote: string;
  access: "metadata" | "abstract" | "full";
  available: boolean;
};
export type Route = {
  name: string;
  enabled: boolean;
  privacyApproved: boolean;
  evaluated: boolean;
  operations: ("review" | "draft")[];
  estimate: number;
  priority: number;
};
export type State = Scope & {
  authorized: boolean;
  mode: Mode;
  policy: number;
  revision: number;
  decisions: number;
  guidelines: Mode;
  allowed: string[];
  budget: number;
  entitled: boolean;
  quota: number;
  cancelled: boolean;
  sources: Evidence[];
};
export type Request = Scope & {
  operation: "review" | "draft";
  policy: number;
  revision: number;
  decisions: number;
  sourceIds: string[];
  sections: string[];
  promptVersion: string;
};
export type Reference = Pick<
  Evidence,
  "id" | "version" | "source" | "locator" | "quote"
>;
export type Claim = { text: string; references: Reference[] };
export type Response =
  { kind: "review"; question: string } | { kind: "draft"; claims: Claim[] };
export type Assessment = "full" | "partial" | "contradicts" | "unrated";
export type Attempt =
  | { kind: "refused_before_processing" | "unknown" | "failed" }
  | { kind: "completed"; result: unknown };
export type Adapter = (name: string, evidence: Reference[]) => Attempt;
export type Verify = (claim: Claim) => Assessment;
const same = (a: Scope, b: Scope) =>
  a.tenant === b.tenant && a.project === b.project;
const text = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const exact = (v: Record<string, unknown>, keys: string[]) =>
  Object.keys(v).length === keys.length &&
  keys.every((k) => Object.hasOwn(v, k));
const levels: Mode[] = ["manual", "review", "draft"];

export function guard(r: Request, s: State): string | null {
  if (!s.authorized || !same(r, s)) return "scope_denied";
  if (s.cancelled) return "cancelled";
  if (
    !["review", "draft"].includes(r.operation) ||
    r.promptVersion !== r.operation + "@1" ||
    r.sections.length !== 1 ||
    !text(r.sections[0])
  )
    return "invalid_request";
  if (
    Math.min(levels.indexOf(s.mode), levels.indexOf(s.guidelines)) <
    levels.indexOf(r.operation)
  )
    return "mode_denied";
  if (
    r.revision !== s.revision ||
    r.policy !== s.policy ||
    r.decisions !== s.decisions
  )
    return "context_changed";
  if (!s.entitled) return "not_entitled";
  if (!r.sourceIds.length && r.operation === "draft") return "missing_evidence";
  if (
    r.sourceIds.some(
      (id) =>
        !s.sources.some(
          (e) =>
            e.source === id &&
            same(e, s) &&
            e.available &&
            (e.access === "abstract" || e.access === "full") &&
            text(e.quote) &&
            text(e.locator),
        ),
    )
  )
    return "source_unavailable";
  return null;
}

// Never pass the full State, unused sources or identifiers of another project to the adapter.
export function retrieve(r: Request, s: State): Reference[] {
  if (guard(r, s)) return [];
  return s.sources
    .filter(
      (e) =>
        same(e, s) &&
        r.sourceIds.includes(e.source) &&
        e.available &&
        ["abstract", "full"].includes(e.access) &&
        text(e.quote) &&
        text(e.locator),
    )
    .map(({ id, source, version, locator, quote }) => ({
      id,
      source,
      version,
      locator,
      quote,
    }));
}

export function eligible(r: Request, s: State, route: Route) {
  return (
    route.enabled &&
    route.evaluated &&
    route.privacyApproved &&
    s.allowed.includes(route.name) &&
    route.operations.includes(r.operation) &&
    Number.isFinite(route.estimate) &&
    route.estimate >= 0 &&
    Number.isFinite(s.budget) &&
    route.estimate <= s.budget
  );
}

export function validate(
  r: Request,
  result: unknown,
  refs: Reference[],
  assess: Verify,
): string | null {
  if (!record(result) || result.kind !== r.operation) return "invalid_output";
  if (result.kind === "review")
    return exact(result, ["kind", "question"]) && text(result.question)
      ? null
      : "invalid_output";
  if (
    !exact(result, ["kind", "claims"]) ||
    !Array.isArray(result.claims) ||
    !result.claims.length
  )
    return "invalid_output";
  for (const claim of result.claims) {
    if (
      !record(claim) ||
      !exact(claim, ["text", "references"]) ||
      !text(claim.text) ||
      !Array.isArray(claim.references) ||
      !claim.references.length
    )
      return "missing_citation";
    for (const ref of claim.references) {
      if (
        !record(ref) ||
        !exact(ref, ["id", "source", "version", "quote", "locator"]) ||
        !refs.some(
          (e) =>
            e.id === ref.id &&
            e.version === ref.version &&
            e.source === ref.source &&
            e.locator === ref.locator &&
            e.quote === ref.quote,
        )
      )
        return "citation_mismatch";
    }
    // The verdict is external to the generator. A missing assessment blocks release.
    if (assess(claim as Claim) !== "full") return "unsupported_claim";
  }
  return null;
}

export type Decision = {
  status: "blocked" | "failed" | "unknown" | "stale" | "succeeded";
  reason: string;
  quota: "untouched" | "released" | "reserved" | "charged";
  attempts: string[];
  output?: Response;
};
export function simulate(
  r: Request,
  load: () => State,
  routes: Route[],
  invoke: Adapter,
  assess: Verify,
): Decision {
  const attempts: string[] = [];
  const stop = (
    status: Decision["status"],
    reason: string,
    quota: Decision["quota"],
  ): Decision => ({ status, reason, quota, attempts });
  const start = load(),
    block = guard(r, start);
  if (block) return stop("blocked", block, "untouched");
  if (!(start.quota >= 1))
    return stop("blocked", "quota_exhausted", "untouched");
  const candidates = routes
    .filter((a) => eligible(r, start, a))
    .sort((a, b) => a.priority - b.priority || a.estimate - b.estimate);
  if (!candidates.length)
    return stop("blocked", "no_approved_route", "untouched");
  const initial = retrieve(r, start);
  for (const route of candidates) {
    if (attempts.length >= 3) break;
    const current = load(),
      problem = guard(r, current);
    if (
      problem ||
      JSON.stringify(initial) !== JSON.stringify(retrieve(r, current))
    )
      return stop("stale", problem || "context_changed", "released");
    if (!eligible(r, current, route)) continue;
    attempts.push(route.name);
    let attempt: Attempt;
    try {
      attempt = invoke(route.name, structuredClone(initial));
    } catch {
      return stop("unknown", "reconcile_first", "reserved");
    }
    if (attempt.kind === "refused_before_processing") continue;
    if (attempt.kind === "failed")
      return stop("failed", "provider_failed", "released");
    if (attempt.kind !== "completed")
      return stop("unknown", "reconcile_first", "reserved");
    const latest = load(),
      invalid = guard(r, latest);
    if (
      invalid ||
      !latest.allowed.includes(route.name) ||
      JSON.stringify(initial) !== JSON.stringify(retrieve(r, latest))
    )
      return stop("stale", invalid || "context_changed", "released");
    let issue: string | null;
    try {
      issue = validate(r, attempt.result, initial, assess);
    } catch {
      return stop("failed", "assessment_unavailable", "released");
    }
    if (issue) return stop("failed", issue, "released");
    const afterCheck = load();
    if (
      guard(r, afterCheck) ||
      !eligible(r, afterCheck, route) ||
      JSON.stringify(initial) !== JSON.stringify(retrieve(r, afterCheck))
    )
      return stop("stale", "context_changed", "released");
    return {
      ...stop(
        "succeeded",
        r.operation === "draft" ? "awaiting_confirmation" : "review_ready",
        "charged",
      ),
      output: structuredClone(attempt.result) as Response,
    };
  }
  return stop("failed", "no_safe_fallback", "released");
}
