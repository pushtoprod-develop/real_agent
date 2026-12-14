import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const recovery = request.nextUrl.searchParams.get("type") === "recovery";
  const config = supabaseConfig();
  const origin = config?.origin ?? request.nextUrl.origin;
  if (code && config) {
    const client = await createSupabaseServerClient();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(
        new URL(recovery ? "/reset-password" : "/account", origin),
      );
  }
  return NextResponse.redirect(new URL("/login?error=callback", origin));
}
