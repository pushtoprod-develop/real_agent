"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { agencySignupAllowed } from "@/lib/brand";
import { supabaseConfig } from "@/lib/supabase/config";
import { oauthRegistrationCookie } from "@/lib/supabase/oauth-intent";

export async function continueWithGoogle(form: FormData) {
  const route = form.get("mode") === "register" ? "/register" : "/login";
  const config = supabaseConfig();
  if (!config) redirect(`${route}?error=config`);

  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: new URL("/auth/callback", config.origin).toString(),
      // Registration must let the person pick a different Google account
      // instead of silently reusing the one already signed in.
      ...(route === "/register" && {
        queryParams: { prompt: "select_account" },
      }),
    },
  });
  if (error || !data.url) redirect(`${route}?error=google`);
  const store = await cookies();
  if (route === "/register") {
    store.set(oauthRegistrationCookie, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: new URL(config.origin).protocol === "https:",
      path: "/",
      maxAge: 600,
    });
  } else {
    store.delete(oauthRegistrationCookie);
  }
  redirect(data.url);
}

// Before joining, the browser may have preloaded workspace pages whose layout
// redirects non-members to /account. Drop them, or the new member keeps being
// sent back there.
function openWorkspace(path: string): never {
  revalidatePath("/", "layout");
  redirect(path);
}

export async function createAgency(form: FormData) {
  if (!agencySignupAllowed()) redirect("/account?error=closed");
  const parsed = z
    .object({
      agency: z.string().trim().min(1).max(120),
      adminName: z.string().trim().max(120),
    })
    .safeParse({
      agency: form.get("agency"),
      adminName: form.get("adminName") ?? "",
    });
  if (!parsed.success) redirect("/account?error=agency");
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  const result = await client.rpc("create_agency", {
    agency_name: parsed.data.agency,
    admin_display_name: parsed.data.adminName,
  });
  if (result.error) redirect("/account?error=agency");
  openWorkspace("/dashboard?onboarding=1");
}

// The database checks that the invitation is open and addressed to the caller's
// verified email.
async function answerInvitation(
  form: FormData,
  rpc: "accept_agency_invitation" | "decline_agency_invitation",
) {
  const id = z.uuid().safeParse(form.get("invitation"));
  if (!id.success) redirect("/account?error=invitation");
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  const result = await client.rpc(rpc, { target_invitation: id.data });
  if (result.error) redirect("/account?error=invitation");
}

export async function acceptInvitation(form: FormData) {
  await answerInvitation(form, "accept_agency_invitation");
  openWorkspace("/dashboard");
}

export async function declineInvitation(form: FormData) {
  await answerInvitation(form, "decline_agency_invitation");
  redirect("/account");
}

export async function signOut() {
  const client = await createSupabaseServerClient();
  await client.auth.signOut();
  redirect("/login");
}

export async function updateAgentProfile(form: FormData) {
  const parsed = z
    .object({
      displayName: z.string().trim().max(120),
      phone: z.string().trim().max(32),
      whatsappPhone: z.string().trim().max(32),
    })
    .safeParse({
      displayName: form.get("displayName"),
      phone: form.get("phone"),
      whatsappPhone: form.get("whatsappPhone"),
    });
  if (!parsed.success) redirect("/settings/profile?error=invalid");
  const config = supabaseConfig();
  const client = await createSupabaseServerClient();
  const { data: claims } = await client.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!config || !userId) redirect("/login?error=auth");
  const { error } = await client.rpc("update_agent_profile", {
    target_display_name: parsed.data.displayName,
    target_phone: parsed.data.phone,
    target_whatsapp_phone: parsed.data.whatsappPhone,
  });
  if (error)
    redirect(
      `/settings/profile?error=${encodeURIComponent(error.code ?? "save")}&detail=${encodeURIComponent(error.message)}`,
    );
  redirect("/settings/profile?saved=1");
}
