import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { z } from "zod";
import { brand } from "@/lib/brand";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsNav } from "@/components/layout/settings-nav";
import { SubmitButton } from "@/components/ui/submit-button";
import { Feedback } from "@/components/ui/feedback";
import { control } from "@/features/properties/components/property-ui";
import {
  inviteAgent,
  removeAgent,
  revokeInvitation,
} from "@/features/team/actions";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Team" };

const roster = z.object({
  role: z.enum(["ADMIN", "AGENT"]),
  members: z.array(
    z.object({
      userId: z.uuid(),
      email: z.string().nullable(),
      displayName: z.string(),
      role: z.enum(["ADMIN", "AGENT"]),
    }),
  ),
  invitations: z.array(
    z.object({ id: z.uuid(), email: z.string(), invitedAt: z.string() }),
  ),
});

const errors: Record<string, string> = {
  email: "Enter a valid email address.",
  member: "This person already belongs to an agency.",
  elsewhere: "This email address has a pending invitation from another agency.",
  send: "The invitation email could not be sent. Please try again.",
  forbidden: "Only agency admins can manage the team.",
  remove: "The agent could not be removed.",
  invite: "The change could not be saved. Please try again.",
};
const notices: Record<string, string> = {
  invited: "Invitation sent.",
  revoked: "Invitation cancelled.",
  removed: "Agent removed.",
};

export default async function TeamPage({
  searchParams,
}: PageProps<"/settings/team">) {
  if (!supabaseConfig()) return <p>Team settings require Supabase.</p>;
  const client = await createSupabaseServerClient();
  const { data: claims } = await client.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/login");
  const [{ data, error }, params] = await Promise.all([
    client.rpc("list_agency_team"),
    searchParams,
  ]);
  const team = roster.safeParse(data);
  if (error || !team.success)
    return <p role="alert">The team could not be loaded. Please try again.</p>;
  const admin = team.data.role === "ADMIN";
  const failure = typeof params.error === "string" ? params.error : undefined;
  const notice = params.invited
    ? params.invited === "existing"
      ? `This person already has a ${brand.name} account. They will join your agency the next time they sign in with this email.`
      : notices.invited
    : params.revoked
      ? notices.revoked
      : params.removed
        ? notices.removed
        : undefined;
  return (
    <section className="max-w-2xl space-y-6">
      <PageHeader
        title="Team"
        description="Every agent in your agency has access to all workspace features."
      />
      <SettingsNav active="team" />
      {notice && <Feedback tone="success">{notice}</Feedback>}
      {failure && (
        <Feedback tone="error">{errors[failure] ?? errors.invite}</Feedback>
      )}
      {admin && (
        <form
          action={inviteAgent}
          className="space-y-3 rounded-xl border border-border bg-card p-5"
        >
          <h2 className="font-semibold">Invite an agent</h2>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Email address
            <input
              className={control}
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="off"
            />
          </label>
          <SubmitButton pendingLabel="Sending invitation…">
            Send invitation
          </SubmitButton>
        </form>
      )}
      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="font-semibold">Agents</h2>
        <ul className="mt-3 divide-y divide-border">
          {team.data.members.map((member) => (
            <li
              key={member.userId}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {member.displayName || member.email}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {member.email} · {member.role === "ADMIN" ? "Admin" : "Agent"}
                </p>
              </div>
              {admin && member.role === "AGENT" && (
                <form action={removeAgent}>
                  <input type="hidden" name="user" value={member.userId} />
                  <SubmitButton variant="outline" pendingLabel="Removing…">
                    Remove
                  </SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      </div>
      {admin && team.data.invitations.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold">Pending invitations</h2>
          <ul className="mt-3 divide-y divide-border">
            {team.data.invitations.map((invitation) => (
              <li
                key={invitation.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <p className="truncate text-sm">{invitation.email}</p>
                <form action={revokeInvitation}>
                  <input
                    type="hidden"
                    name="invitation"
                    value={invitation.id}
                  />
                  <SubmitButton variant="outline" pendingLabel="Cancelling…">
                    Cancel
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
