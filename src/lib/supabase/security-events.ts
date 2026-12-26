import type { SupabaseClient } from "@supabase/supabase-js";

export type SecurityEventResult = "recorded" | "limit" | "forbidden" | "error";

// Logs a sensitive action and enforces its hourly agency limit. Callers must
// stop unless the result is "recorded". Needs the server-key client.
export async function recordSecurityEvent(
  service: SupabaseClient,
  event: {
    actor: string;
    agency: string;
    action: "EXPORT" | "IMPORT" | "INVITE";
  },
): Promise<SecurityEventResult> {
  const { error } = await service.rpc("record_security_event", {
    actor: event.actor,
    agency: event.agency,
    event_action: event.action,
  });
  if (!error) return "recorded";
  if (error.code === "PT429") return "limit";
  if (error.code === "42501") return "forbidden";
  return "error";
}
