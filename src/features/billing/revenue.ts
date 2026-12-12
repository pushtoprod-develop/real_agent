import { subscriptionAccess, type SubscriptionSnapshot } from "./policy";

type RecurringAccount = {
  subscription: SubscriptionSnapshot;
  refundedCurrentPeriod: boolean;
};
type Payment = {
  status: "PENDING" | "VERIFIED" | "REJECTED" | "REFUNDED";
  kind: "subscription" | "service";
  amountMinor: number;
  receivedAt: number;
};

function paise(amountMinor: number) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0)
    throw new RangeError("Invalid paise amount.");
  return BigInt(amountMinor);
}

export function recurringRevenue(
  accounts: readonly RecurringAccount[],
  now: number,
) {
  let twelfths = 0n;
  for (const { subscription, refundedCurrentPeriod } of accounts) {
    if (
      subscription.kind !== "paid" ||
      refundedCurrentPeriod ||
      subscriptionAccess(subscription, now) !== "full"
    )
      continue;
    const amount = paise(subscription.agreedAmountMinor);
    twelfths += subscription.interval === "annual" ? amount : amount * 12n;
  }
  // One round-half-up after aggregation. ARR is derived from the unrounded MRR.
  return { mrrMinor: (twelfths + 6n) / 12n, arrMinor: twelfths };
}

export function collectedRevenue(
  payments: readonly Payment[],
  from: number,
  until: number,
) {
  let subscriptionMinor = 0n;
  let serviceMinor = 0n;
  for (const payment of payments) {
    if (
      payment.status !== "VERIFIED" ||
      !(from <= payment.receivedAt && payment.receivedAt < until)
    )
      continue;
    if (payment.kind === "subscription")
      subscriptionMinor += paise(payment.amountMinor);
    else serviceMinor += paise(payment.amountMinor);
  }
  return { subscriptionMinor, serviceMinor };
}
