import type { components } from "@risetku/contracts";

type Schemas = components["schemas"];
export type AiOperation = Schemas["Entitlements"]["operations"][number];

export type SubscriptionRecord = {
  plan: string;
  planVersion: number;
  state: Exclude<Schemas["Entitlements"]["state"], "none">;
  accessUntil: string;
  isActive: boolean;
  features: Record<string, unknown> | null;
};

export type QuotaPeriodRecord = {
  id?: string;
  startsAt: string;
  endsAt: string;
  allowance: number;
  reserved: number;
  used: number;
};

export type EntitlementRecord = {
  subscription: SubscriptionRecord | null;
  period: QuotaPeriodRecord | null;
};

export function buildEntitlements(
  record: EntitlementRecord,
): Schemas["Entitlements"] {
  const sub = record.subscription;
  if (!sub) {
    return {
      plan: "free",
      planVersion: 1,
      state: "none",
      operations: [],
    };
  }
  const effectiveState =
    (sub.state === "trial" ||
      sub.state === "active" ||
      sub.state === "grace") &&
    !sub.isActive
      ? "expired"
      : sub.state;
  const activePeriod = sub.isActive ? record.period : null;
  const operations: AiOperation[] = [];
  if (activePeriod && sub.features) {
    if (sub.features.review === true) operations.push("review");
    if (sub.features.draft === true) operations.push("draft");
  }
  const result: Schemas["Entitlements"] = {
    plan: sub.plan,
    planVersion: sub.planVersion,
    state: effectiveState,
    accessUntil: sub.accessUntil,
    operations,
  };
  if (activePeriod) {
    result.quota = {
      startsAt: activePeriod.startsAt,
      endsAt: activePeriod.endsAt,
      allowance: activePeriod.allowance,
      reserved: activePeriod.reserved,
      used: activePeriod.used,
      available: Math.max(
        0,
        activePeriod.allowance - activePeriod.reserved - activePeriod.used,
      ),
    };
  }
  return result;
}
