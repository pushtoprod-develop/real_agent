import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Imports are limited to agency admins. The role is read from the database for
// the signed-in user and checked again inside the import function.
export async function adminContext() {
  const config = supabaseConfig();
  if (!config)
    return {
      ok: false as const,
      status: 503,
      message: "Import requires the Supabase workspace.",
    };
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getClaims();
  const actor = data?.claims?.sub;
  if (error || !actor)
    return {
      ok: false as const,
      status: 401,
      message: "Sign in to import data.",
    };
  const { data: membership, error: memberError } = await client
    .from("agency_members")
    .select("agency_id, role")
    .eq("user_id", actor)
    .maybeSingle();
  if (memberError || !membership)
    return {
      ok: false as const,
      status: 403,
      message: "Your agency membership could not be verified.",
    };
  if (membership.role !== "ADMIN")
    return {
      ok: false as const,
      status: 403,
      message: "Only agency admins can import data.",
    };
  return { ok: true as const, config, actor, agency: membership.agency_id };
}
