import type { components } from "@risetku/contracts";

type Schemas = components["schemas"];
export type AiMode = Schemas["Project"]["aiMode"];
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

export type PolicyRecord = {
  policyVersion: number;
  aiMode: AiMode;
  archived: boolean;
  guideline: Schemas["Guideline"] | null;
  confirmedAt: string | null;
  institutionalCeiling: AiMode | null;
  entitlements: EntitlementRecord;
};

const modeOrder: Record<AiMode, number> = {
  manual: 0,
  review: 1,
  draft: 2,
};

const byRank: readonly AiMode[] = ["manual", "review", "draft"];

export function minMode(...modes: Array<AiMode | null | undefined>): AiMode {
  let rank = 2;
  for (const mode of modes) {
    if (mode !== null && mode !== undefined) {
      rank = Math.min(rank, modeOrder[mode]);
    }
  }
  return byRank[rank]!;
}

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

export function computeEffectiveMode(params: {
  aiMode: AiMode;
  archived: boolean;
  guidelineCeiling: AiMode | null;
  institutionalCeiling: AiMode | null;
  operations: readonly AiOperation[];
}): AiMode {
  if (params.archived || !params.guidelineCeiling) return "manual";
  const policyCeiling = minMode(
    params.aiMode,
    params.guidelineCeiling,
    params.institutionalCeiling,
  );
  if (policyCeiling === "draft") {
    if (params.operations.includes("draft")) return "draft";
    if (params.operations.includes("review")) return "review";
    return "manual";
  }
  if (policyCeiling === "review") {
    return params.operations.includes("review") ? "review" : "manual";
  }
  return "manual";
}

export function buildPolicy(record: PolicyRecord): Schemas["Policy"] {
  const entitlements = buildEntitlements(record.entitlements);
  const effectiveMode = computeEffectiveMode({
    aiMode: record.aiMode,
    archived: record.archived,
    guidelineCeiling: record.guideline?.maximumMode ?? null,
    institutionalCeiling: record.institutionalCeiling,
    operations: entitlements.operations,
  });
  const policy: Schemas["Policy"] = {
    policyVersion: record.policyVersion,
    aiMode: record.aiMode,
    effectiveMode,
  };
  if (!record.archived && record.guideline && record.confirmedAt) {
    policy.guideline = record.guideline;
    policy.confirmedAt = record.confirmedAt;
  }
  return policy;
}
