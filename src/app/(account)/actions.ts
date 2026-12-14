"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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

export async function createAgency(form: FormData) {
  const parsed = z
    .string()
    .trim()
    .min(1)
    .max(120)
    .safeParse(form.get("agency"));
  if (!parsed.success) redirect("/account?error=agency");
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  const result = await client.rpc("create_agency", {
    agency_name: parsed.data,
  });
  if (result.error) redirect("/account?error=agency");
  redirect("/dashboard?onboarding=1");
}

export async function submitBillingRequest(form: FormData) {
  const parsed = z
    .object({
      agency: z.uuid(),
      kind: z.enum(["ACTIVATION", "RENEWAL", "PLAN_CHANGE", "CANCELLATION"]),
      interval: z.enum(["MONTHLY", "ANNUAL"]),
    })
    .safeParse({
      agency: form.get("agency"),
      kind: form.get("kind"),
      interval: form.get("interval"),
    });
  if (!parsed.success) redirect("/account/billing?error=request");
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  const response = await client.rpc("request_billing", {
    target: parsed.data.agency,
    kind: parsed.data.kind,
    desired_plan: ["ACTIVATION", "PLAN_CHANGE"].includes(parsed.data.kind)
      ? "PROFESSIONAL"
      : null,
    desired_interval: ["ACTIVATION", "PLAN_CHANGE"].includes(parsed.data.kind)
      ? parsed.data.interval
      : null,
  });
  if (response.error) redirect("/account/billing?error=request");
  redirect("/account/billing?requested=1");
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
