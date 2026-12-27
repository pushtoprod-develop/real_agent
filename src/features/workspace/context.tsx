"use client";

import { createContext, useContext } from "react";

export const WorkspaceContext = createContext({
  agencyName: "Prime Properties",
  agentName: "Aarav Mehta",
  live: false,
  // The browser-only demo has one user, who manages everything.
  isAdmin: true,
});

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
