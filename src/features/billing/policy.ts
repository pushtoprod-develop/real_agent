import {
  GRACE_DAYS,
  TRIAL_DAYS,
  plans,
  type FeatureKey,
  type Interval,
  type PlanCode,
} from "./plans";

const day = 86_400_000;
export type Status =
  "TRIALING" | "ACTIVE" | "PAST_DUE" | "EXPIRED" | "CANCELLED" | "SUSPENDED";
export type Period = { startAt: number; endAt: number; anchorDay: number };

/** Values here must eventually come from trusted persistence, with Unix timestamps in UTC milliseconds. */
export type SubscriptionSnapshot = {
  status: Status;
  period: Period;
  graceEndsAt: number;
} & (
  | { kind: "trial" }
  | {
      kind: "paid";
      plan: PlanCode;
      interval: Interval;
      agreedAmountMinor: number;
    }
);

export type Access = "full" | "read-only" | "export-only" | "blocked";

export function trialWindow(createdAt: number) {
  const endAt = createdAt + TRIAL_DAYS * day;
  return {
    period: {
      startAt: createdAt,
      endAt,
      anchorDay: new Date(createdAt).getUTCDate(),
    },
    graceEndsAt: endAt + GRACE_DAYS * day,
  };
}

export function subscriptionAccess(
  subscription: SubscriptionSnapshot,
  now: number,
): Access {
  const { status, period, kind, graceEndsAt } = subscription;
  if (
    ![now, period.startAt, period.endAt, graceEndsAt].every(Number.isFinite) ||
    period.startAt >= period.endAt ||
    graceEndsAt < period.endAt ||
    now < period.startAt ||
    status === "SUSPENDED"
  )
    return "blocked";

  const validPeriod = now < period.endAt;
  if (kind === "trial" && status === "TRIALING" && validPeriod) return "full";
  if (
    kind === "paid" &&
    plans[subscription.plan].availability !== "coming-soon" &&
    (status === "ACTIVE" || status === "CANCELLED") &&
    validPeriod
  )
    return "full";
  if (status === "TRIALING" && kind !== "trial") return "blocked";
  if (kind === "trial" && status !== "TRIALING" && status !== "EXPIRED")
    return "blocked";
  return now < graceEndsAt ? "read-only" : "export-only";
}

export function featureEntitlements(
  subscription: SubscriptionSnapshot,
  now: number,
): {
  access: Access;
  enabledFeatures: readonly FeatureKey[];
  agentLimit: number;
} {
  const access = subscriptionAccess(subscription, now);
  if (access !== "full") return { access, enabledFeatures: [], agentLimit: 0 };
  const plan =
    plans[subscription.kind === "trial" ? "PROFESSIONAL" : subscription.plan];
  return {
    access,
    enabledFeatures: plan.enabledFeatures,
    agentLimit: plan.agentLimit,
  };
}

/** Preserve the agreed calendar day during early renewals, including after a clipped month. */
export function renewalWindow(
  now: number,
  interval: Interval,
  current?: Period,
): Period {
  const early = current !== undefined && now < current.endAt;
  const startAt = early ? current.endAt : now;
  const end = new Date(startAt);
  const anchorDay = early ? current.anchorDay : end.getUTCDate();
  if (
    !Number.isFinite(end.getTime()) ||
    !Number.isInteger(anchorDay) ||
    anchorDay < 1 ||
    anchorDay > 31
  ) {
    throw new RangeError("Invalid billing period.");
  }
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + (interval === "monthly" ? 1 : 12));
  const lastDay = new Date(end);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
  end.setUTCDate(Math.min(anchorDay, lastDay.getUTCDate()));
  return { startAt, endAt: end.getTime(), anchorDay };
}
