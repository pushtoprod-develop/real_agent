"use client";
import { useMemo } from "react";
import { z } from "zod";
import {
  invokeWorkspace,
  isSupabaseWorkspace,
  subscribeWorkspace,
} from "@/features/workspace/client";
import { useWorkspace } from "@/features/workspace/context";
import { useRepository } from "@/lib/use-repository";

const members = z.array(z.object({ id: z.uuid(), name: z.string() }));
export type Member = z.output<typeof members>[number];

const load = async () =>
  isSupabaseWorkspace()
    ? members.parse(await invokeWorkspace({ type: "team-list" }))
    : [];
const subscribe = (reload: () => void) =>
  isSupabaseWorkspace() ? subscribeWorkspace(reload) : () => {};

/** The agency's current members. The demo has only the person using it. */
export function useMembers() {
  const { userId, agentName } = useWorkspace();
  const state = useRepository(load, subscribe);
  return useMemo(() => {
    const list: Member[] =
      state.status === "ready" && state.data.length
        ? state.data
        : [{ id: userId, name: agentName }];
    return {
      list,
      userId,
      /** Display name for an assignee; null means nobody is responsible. */
      name: (id: string | null) =>
        id === null
          ? "Unassigned"
          : (list.find((member) => member.id === id)?.name ?? "Former agent"),
    };
  }, [state, userId, agentName]);
}
