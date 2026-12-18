import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";

// Completes the emailed agent invitation. The Supabase invite template links
// here with a one-time token hash; the session is then established on the server.
export async function GET(request: NextRequest) {
  const config = supabaseConfig();
  const origin = config?.origin ?? request.nextUrl.origin;
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  if (
    config &&
    tokenHash &&
    request.nextUrl.searchParams.get("type") === "invite"
  ) {
    const client = await createSupabaseServerClient();
    const { error } = await client.auth.verifyOtp({
      type: "invite",
      token_hash: tokenHash,
    });
    if (!error) return NextResponse.redirect(new URL("/account", origin));
  }
  return NextResponse.redirect(new URL("/login?error=invite", origin));
}
