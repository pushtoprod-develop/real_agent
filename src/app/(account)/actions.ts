"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";

const credentials = z.object({
  email: z.email().max(254),
  password: z.string().min(8).max(128),
});

function authErrorKey(error: { code?: string; status?: number }) {
  const code = error.code?.toLowerCase();
  if (code === "invalid_credentials") return "invalid_credentials";
  if (code === "email_not_confirmed") return "email_not_confirmed";
  if (
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    error.status === 429
  )
    return "rate_limited";
  if (code === "user_banned") return "banned";
  if (code === "signup_disabled") return "signup_disabled";
  if (code === "email_address_invalid") return "email_invalid";
  if (code === "weak_password") return "weak_password";
  return "auth";
}

export async function authenticate(form: FormData) {
  const parsed = credentials.safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  const register = form.get("mode") === "register";
  const route = register ? "/register" : "/login";
  if (!parsed.success) redirect(`${route}?error=invalid`);
  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    redirect(`${route}?error=config`);
  }
  const appUrl = process.env.APP_URL;
  const result = register
    ? await supabase.auth.signUp({
        ...parsed.data,
        options: appUrl
          ? { emailRedirectTo: new URL("/auth/callback", appUrl).toString() }
          : undefined,
      })
    : await supabase.auth.signInWithPassword(parsed.data);
  if (result.error) redirect(`${route}?error=${authErrorKey(result.error)}`);
  if (register && !result.data.session) redirect("/login?check=email");
  redirect("/account");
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

export async function requestPasswordReset(form: FormData) {
  const email = z.email().max(254).safeParse(form.get("email"));
  const appUrl = process.env.APP_URL;
  if (!email.success || !appUrl) redirect("/forgot-password?error=invalid");
  const client = await createSupabaseServerClient();
  // Deliberately give the same response for existing and unknown accounts.
  await client.auth.resetPasswordForEmail(email.data, {
    redirectTo: new URL("/auth/callback?type=recovery", appUrl).toString(),
  });
  redirect("/forgot-password?sent=1");
}

export async function updatePassword(form: FormData) {
  const password = z.string().min(8).max(128).safeParse(form.get("password"));
  if (!password.success) redirect("/reset-password?error=invalid");
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login?error=auth");
  const result = await client.auth.updateUser({ password: password.data });
  if (result.error) redirect("/reset-password?error=update");
  await client.auth.signOut();
  redirect("/login?check=reset");
}
