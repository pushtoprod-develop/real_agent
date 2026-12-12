import { describe, expect, test } from "vitest";
import {
  formatPaise,
  plans,
  professionalSavings,
} from "@/features/billing/plans";
import {
  featureEntitlements,
  renewalWindow,
  subscriptionAccess,
  trialWindow,
  type SubscriptionSnapshot,
} from "@/features/billing/policy";
import { collectedRevenue, recurringRevenue } from "@/features/billing/revenue";
import { isWorkspaceBlocked } from "@/features/billing/workspace-access";

const utc = (value: string) => Date.parse(value);
const started = utc("2026-01-31T13:30:00Z");
const paid = {
  kind: "paid",
  status: "ACTIVE",
  plan: "PROFESSIONAL",
  interval: "monthly",
  agreedAmountMinor: 59_900,
  period: renewalWindow(started, "monthly"),
  graceEndsAt: utc("2026-03-03T13:30:00Z"),
} satisfies SubscriptionSnapshot;

describe("billing catalogue", () => {
  test("uses integer paise and derives annual savings from the catalogue", () => {
    expect(formatPaise(29_900)).toBe("₹299");
    expect(formatPaise(599_905)).toBe("₹5,999.05");
    expect(formatPaise(12_345_678)).toBe("₹1,23,456.78");
    expect(formatPaise(Number.MAX_SAFE_INTEGER)).toBe(
      "₹9,00,71,99,25,47,409.91",
    );
    expect(() => formatPaise(29.9)).toThrow(RangeError);
    expect(professionalSavings()).toEqual({
      monthlyBilledForYear: 718_800,
      annual: 599_900,
      savings: 118_900,
    });
    expect(plans.FOUNDING.availability).toBe("invitation");
    expect(plans.AGENCY).toMatchObject({
      availability: "coming-soon",
      enabledFeatures: [],
    });
  });
});

describe("subscription policy", () => {
  test("blocks workspace routes after grace while allowing the grace window", () => {
    const graceEndsAt = utc("2026-02-14T13:30:00Z");
    expect(
      isWorkspaceBlocked(
        {
          status: "TRIALING",
          gracePeriodEndsAt: new Date(graceEndsAt).toISOString(),
        },
        graceEndsAt - 1,
      ),
    ).toBe(false);
    expect(
      isWorkspaceBlocked(
        {
          status: "TRIALING",
          gracePeriodEndsAt: new Date(graceEndsAt).toISOString(),
        },
        graceEndsAt,
      ),
    ).toBe(true);
    expect(
      isWorkspaceBlocked(
        {
          status: "SUSPENDED",
          gracePeriodEndsAt: new Date(graceEndsAt).toISOString(),
        },
        graceEndsAt - 10_000,
      ),
    ).toBe(true);
  });

  test("applies the 7-day trial and three-day grace at exclusive end boundaries", () => {
    const trial = {
      kind: "trial",
      status: "TRIALING",
      ...trialWindow(started),
    } satisfies SubscriptionSnapshot;
    expect(trial.period.endAt).toBe(utc("2026-02-07T13:30:00Z"));
    expect(trial.graceEndsAt).toBe(utc("2026-02-10T13:30:00Z"));
    expect(subscriptionAccess(trial, started - 1)).toBe("blocked");
    expect(subscriptionAccess(trial, trial.period.endAt - 1)).toBe("full");
    expect(subscriptionAccess(trial, trial.period.endAt)).toBe("read-only");
    expect(subscriptionAccess(trial, trial.graceEndsAt)).toBe("export-only");
  });

  test("honours cancellation through paid expiry and suspends access immediately", () => {
    const cancelled = { ...paid, status: "CANCELLED" } as const;
    const end = paid.period.endAt;
    expect(subscriptionAccess(cancelled, end - 1)).toBe("full");
    expect(subscriptionAccess(cancelled, end)).toBe("read-only");
    expect(subscriptionAccess(paid, end)).toBe("read-only");
    expect(subscriptionAccess({ ...paid, status: "PAST_DUE" }, end - 1)).toBe(
      "read-only",
    );
    expect(subscriptionAccess({ ...paid, status: "SUSPENDED" }, end - 1)).toBe(
      "blocked",
    );
    expect(subscriptionAccess(paid, NaN)).toBe("blocked");
    expect(subscriptionAccess({ ...paid, graceEndsAt: end - 1 }, end)).toBe(
      "blocked",
    );
  });

  test("grants implemented features and keeps planned features and accounts distinct", () => {
    const entitlements = featureEntitlements(paid, started);
    expect(entitlements.agentLimit).toBe(1);
    expect(entitlements.enabledFeatures).toContain("PROPERTY_MATCHING");
    expect(entitlements.enabledFeatures).not.toContain("PROPERTY_IMAGES");
    expect(entitlements.enabledFeatures).not.toContain("DATA_EXPORT");
    expect(
      featureEntitlements({ ...paid, plan: "AGENCY" }, started).enabledFeatures,
    ).toEqual([]);
    expect(featureEntitlements(paid, paid.period.endAt).agentLimit).toBe(0);
  });

  test("keeps a calendar anchor on early renewals and restarts after expiry", () => {
    expect(paid.period.endAt).toBe(utc("2026-02-28T13:30:00Z"));
    expect(
      renewalWindow(utc("2026-02-10T00:00:00Z"), "monthly", paid.period),
    ).toEqual({
      startAt: paid.period.endAt,
      endAt: utc("2026-03-31T13:30:00Z"),
      anchorDay: 31,
    });
    expect(
      renewalWindow(utc("2026-03-02T09:00:00Z"), "monthly", paid.period),
    ).toMatchObject({
      startAt: utc("2026-03-02T09:00:00Z"),
      endAt: utc("2026-04-02T09:00:00Z"),
      anchorDay: 2,
    });
    const leap = renewalWindow(utc("2024-02-29T12:00:00Z"), "annual");
    expect(leap.endAt).toBe(utc("2025-02-28T12:00:00Z"));
    expect(leap.anchorDay).toBe(29);
    expect(() => renewalWindow(NaN, "monthly")).toThrow(RangeError);
  });
});

describe("billing calculations", () => {
  test("uses the agreed historical price, excludes unpaid periods and rounds after aggregation", () => {
    const annual = {
      ...paid,
      interval: "annual",
      agreedAmountMinor: 599_900,
    } as const;
    const founding = {
      ...paid,
      plan: "FOUNDING",
      agreedAmountMinor: 29_900,
    } as const;
    const trial = {
      kind: "trial",
      status: "TRIALING",
      ...trialWindow(started),
    } as const;
    const account = (
      subscription: SubscriptionSnapshot,
      refundedCurrentPeriod = false,
    ) => ({ subscription, refundedCurrentPeriod });
    expect(
      recurringRevenue(
        [
          account(annual),
          account(founding),
          account({ ...paid, status: "CANCELLED" }),
          account({ ...paid, status: "PAST_DUE" }),
          account({ ...paid, status: "EXPIRED" }),
          account(paid, true),
          account(trial),
        ],
        started,
      ),
    ).toEqual({ mrrMinor: 139_792n, arrMinor: 1_677_500n });
    expect(
      recurringRevenue([account(annual), account(annual)], started),
    ).toEqual({
      mrrMinor: 99_983n,
      arrMinor: 1_199_800n,
    });
  });

  test("reports verified subscription and service cash separately within the period", () => {
    const recurring = {
      kind: "subscription",
      status: "VERIFIED",
      amountMinor: 59900,
      receivedAt: 10,
    } as const;
    expect(
      collectedRevenue(
        [
          recurring,
          {
            ...recurring,
            kind: "service",
            amountMinor: 100_000,
            receivedAt: 19,
          },
          { ...recurring, status: "REFUNDED" },
          { ...recurring, status: "PENDING" },
          { ...recurring, receivedAt: 20 },
          { ...recurring, receivedAt: 9 },
        ],
        10,
        20,
      ),
    ).toEqual({ subscriptionMinor: 59900n, serviceMinor: 100000n });
  });
});
