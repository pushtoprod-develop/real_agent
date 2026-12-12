"use client";

import { createContext, useContext } from "react";

export const WorkspaceContext = createContext({
  agencyName: "Prime Properties",
  agentName: "Aarav Mehta",
  trialEndsAt: undefined as string | undefined,
  gracePeriodEndsAt: undefined as string | undefined,
  subscriptionStatus: undefined as string | undefined,
  subscriptionCheckedAt: 0,
  live: false,
});

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
