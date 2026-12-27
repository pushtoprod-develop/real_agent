"use client";

import { createContext, useContext } from "react";
import { DEMO_USER_ID } from "@/features/properties/constants";

export const WorkspaceContext = createContext({
  agencyName: "Prime Properties",
  agentName: "Aarav Mehta",
  live: false,
  // The browser-only demo has one user, who manages everything.
  isAdmin: true,
  userId: DEMO_USER_ID,
});

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
