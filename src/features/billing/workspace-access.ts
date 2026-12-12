export type WorkspaceSubscriptionBoundary = {
  status: string;
  gracePeriodEndsAt: string;
};

/** Whether normal workspace routes may still be opened for this subscription. */
export function isWorkspaceBlocked(
  subscription: WorkspaceSubscriptionBoundary,
  now = Date.now(),
) {
  const graceEndsAt = Date.parse(subscription.gracePeriodEndsAt);
  return (
    subscription.status === "SUSPENDED" ||
    !Number.isFinite(graceEndsAt) ||
    now >= graceEndsAt
  );
}
