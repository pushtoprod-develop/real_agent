import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { z } from "zod";
import type { followUpInput } from "./schema";

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type Input = z.output<typeof followUpInput>;
export type FollowUpOperation =
  | { type: "follow-up-list" }
  | {
      type: "follow-up-save";
      customerId: string;
      input: Input;
      existing?: string;
    }
  | {
      type: "follow-up-complete";
      id: string;
      result: string;
      next: Input | null;
    };

const message = (code: string | undefined) =>
  code === "23505"
    ? "This customer already has a follow-up. Refresh and move it instead."
    : code === "P0002"
      ? "This follow-up has already changed. Refresh and try again."
      : code === "23514"
        ? "Restore this customer first."
        : code === "23503"
          ? "That agent is no longer in your agency."
          : code === "42501"
            ? "Your agency membership does not allow this change."
            : "The follow-up could not be saved. Please try again.";

/** Runs as the signed-in user, so row-level security and the functions apply. */
export async function followUpOperation(
  client: Client,
  agency: string,
  operation: FollowUpOperation,
): Promise<{ ok: true; data: unknown } | { ok: false; message: string }> {
  if (operation.type === "follow-up-list") {
    const rows: unknown[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await client
        .from("follow_ups")
        .select("*")
        .eq("agency_id", agency)
        .order("id")
        .range(offset, offset + 999);
      if (error)
        return { ok: false, message: "Follow-ups could not be loaded." };
      rows.push(
        ...data.map((row) => ({
          id: row.id,
          customerId: row.customer_id,
          dueDate: row.due_date,
          dueTime: row.due_time?.slice(0, 5) ?? null,
          note: row.note,
          assigneeId: row.assignee_id,
          completedAt: row.completed_at,
          completedBy: row.completed_by,
          result: row.result,
        })),
      );
      if (data.length < 1000) return { ok: true, data: rows };
    }
  }
  const { error } =
    operation.type === "follow-up-save"
      ? await client.rpc("save_follow_up", {
          target_customer: operation.customerId,
          due_on: operation.input.dueDate,
          due_at: operation.input.dueTime ?? undefined,
          details: operation.input.note,
          assignee: operation.input.assigneeId ?? undefined,
          existing: operation.existing,
        })
      : await client.rpc("complete_follow_up", {
          target_follow_up: operation.id,
          outcome: operation.result,
          next_on: operation.next?.dueDate,
          next_at: operation.next?.dueTime ?? undefined,
          next_details: operation.next?.note,
          next_assignee: operation.next?.assigneeId ?? undefined,
        });
  if (error) return { ok: false, message: message(error.code) };
  // Answer with the new list, so the browser need not ask for it separately.
  const list = await followUpOperation(client, agency, {
    type: "follow-up-list",
  });
  // The change is saved even if reading the list back fails.
  return { ok: true, data: list.ok ? list.data : true };
}
