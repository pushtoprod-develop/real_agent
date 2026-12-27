import type { z } from "zod";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { bookingInput, outcomeInput } from "./schema";

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;
export type VisitOperation =
  | { type: "visit-list" }
  | { type: "visit-book"; input: z.output<typeof bookingInput> }
  | {
      type: "visit-record";
      id: string;
      input: z.output<typeof outcomeInput>;
    };

const message = (code: string | undefined) =>
  code === "P0002"
    ? "This visit or property has already changed. Refresh and try again."
    : code === "23514"
      ? "Restore this customer first."
      : code === "23503"
        ? "That agent is no longer in your agency."
        : code === "42501"
          ? "Your agency membership does not allow this change."
          : "The visit could not be saved. Please try again.";

/** Runs as the signed-in user, so row-level security and the functions apply. */
export async function visitOperation(
  client: Client,
  agency: string,
  operation: VisitOperation,
): Promise<{ ok: true; data: unknown } | { ok: false; message: string }> {
  if (operation.type === "visit-list") {
    const rows: unknown[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await client
        .from("site_visits")
        .select("*")
        .eq("agency_id", agency)
        .order("id")
        .range(offset, offset + 999);
      if (error) return { ok: false, message: "Visits could not be loaded." };
      rows.push(
        ...data.map((row) => ({
          id: row.id,
          customerId: row.customer_id,
          propertyId: row.property_id,
          date: row.visit_date,
          time: row.visit_time.slice(0, 5),
          agentId: row.agent_id,
          outcome: row.outcome,
          outcomeNote: row.outcome_note,
        })),
      );
      if (data.length < 1000) return { ok: true, data: rows };
    }
  }
  const { error } =
    operation.type === "visit-book"
      ? await client.rpc("book_site_visit", {
          target_customer: operation.input.customerId,
          target_property: operation.input.propertyId,
          visit_on: operation.input.date,
          visit_at: operation.input.time,
          agent: operation.input.agentId ?? undefined,
        })
      : await client.rpc("record_site_visit", {
          target_visit: operation.id,
          result: operation.input.outcome,
          details: operation.input.note,
          new_on: operation.input.next?.date,
          new_at: operation.input.next?.time,
          new_agent: operation.input.next?.agentId ?? undefined,
        });
  if (error) return { ok: false, message: message(error.code) };
  // Answer with the new list, so the browser need not ask for it separately.
  const list = await visitOperation(client, agency, { type: "visit-list" });
  // The change is saved even if reading the list back fails.
  return { ok: true, data: list.ok ? list.data : true };
}
