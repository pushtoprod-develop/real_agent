import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { oauthRegistrationCookie } from "@/lib/supabase/oauth-intent";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const config = supabaseConfig();
  const origin = config?.origin ?? request.nextUrl.origin;
  const registering =
    request.cookies.get(oauthRegistrationCookie)?.value === "1";
  const entry = registering ? "/register" : "/login";

  function redirectTo(path: string) {
    const response = NextResponse.redirect(new URL(path, origin));
    response.cookies.delete(oauthRegistrationCookie);
    return response;
  }

  if (
    code &&
    config &&
    request.nextUrl.searchParams.get("type") !== "recovery"
  ) {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      if (registering) {
        const { data: membership } = await client
          .from("agency_members")
          .select("agency_id")
          .eq("user_id", data.user.id)
          .maybeSingle();
        if (membership) return redirectTo("/register?error=account_exists");
      }
      return redirectTo("/account");
    }
  }
  return redirectTo(`${entry}?error=callback`);
}
