"use client";

import { createContext, useContext } from "react";

export const WorkspaceContext = createContext({
  agencyName: "Prime Properties",
  agentName: "Aarav Mehta",
  live: false,
});

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
