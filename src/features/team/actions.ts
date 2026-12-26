"use server";

import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordSecurityEvent } from "@/lib/supabase/security-events";
import { adminContext } from "@/features/import/access";
import { inviteEmail } from "./schema";

const team = "/settings/team";

async function signedInClient() {
  const config = supabaseConfig();
  if (!config) redirect("/login?error=config");
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  return { client, config };
}

// The attempt is logged and counted against the agency's hourly limit first.
// The database function verifies that the caller is an agency admin and records the
// invitation. Only then does the server ask Supabase Auth to email the invitee.
export async function inviteAgent(form: FormData) {
  const email = inviteEmail.safeParse(form.get("email"));
  if (!email.success) redirect(`${team}?error=email`);
  const { client, config } = await signedInClient();
  const access = await adminContext();
  if (!access.ok) redirect(`${team}?error=forbidden`);
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) redirect(`${team}?error=invite`);
  const admin = createClient(config.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const logged = await recordSecurityEvent(admin, {
    actor: access.actor,
    agency: access.agency,
    action: "INVITE",
  });
  if (logged !== "recorded")
    redirect(`${team}?error=${logged === "error" ? "invite" : logged}`);

  const recorded = await client.rpc("invite_agent", {
    invitee_email: email.data,
  });
  if (recorded.error || !recorded.data) {
    const { code, message } = recorded.error ?? {};
    redirect(
      `${team}?error=${
        code === "42501"
          ? "forbidden"
          : message === "already_member"
            ? "member"
            : "invite"
      }`,
    );
  }

  const sent = await admin.auth.admin.inviteUserByEmail(email.data);
  if (sent.error) {
    // An existing account receives no email; it joins when it next signs in.
    if (sent.error.code === "email_exists")
      redirect(`${team}?invited=existing`);
    await client.rpc("revoke_agent_invitation", {
      target_invitation: recorded.data,
    });
    redirect(`${team}?error=send`);
  }
  redirect(`${team}?invited=1`);
}

export async function revokeInvitation(form: FormData) {
  const id = z.uuid().safeParse(form.get("invitation"));
  if (!id.success) redirect(`${team}?error=invite`);
  const { client } = await signedInClient();
  const { error } = await client.rpc("revoke_agent_invitation", {
    target_invitation: id.data,
  });
  redirect(error ? `${team}?error=invite` : `${team}?revoked=1`);
}

export async function removeAgent(form: FormData) {
  const id = z.uuid().safeParse(form.get("user"));
  if (!id.success) redirect(`${team}?error=remove`);
  const { client } = await signedInClient();
  const { error } = await client.rpc("remove_agent", { target_user: id.data });
  redirect(error ? `${team}?error=remove` : `${team}?removed=1`);
}
