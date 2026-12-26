import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { control } from "@/features/properties/components/property-ui";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { agencySignupAllowed } from "@/lib/brand";
import { supabaseConfig } from "@/lib/supabase/config";
import {
  acceptInvitation,
  createAgency,
  declineInvitation,
  signOut,
} from "../actions";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsNav } from "@/components/layout/settings-nav";

const invitationList = z.array(
  z.object({ id: z.uuid(), agencyName: z.string(), invitedBy: z.string() }),
);

export default async function Page({ searchParams }: PageProps<"/account">) {
  if (!supabaseConfig())
    return <p>Account access is not configured on this installation.</p>;
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  const membership = await client
    .from("agency_members")
    .select("agency_id, role, agencies(name)")
    .eq("user_id", data.claims.sub)
    .maybeSingle();
  if (membership.error)
    return <p role="alert">Unable to load your workspace. Please try again.</p>;
  // Invited users choose whether to join. Nothing is accepted automatically.
  let invitations: z.infer<typeof invitationList> = [];
  if (!membership.data) {
    const pending = await client.rpc("list_my_invitations");
    const parsed = invitationList.safeParse(pending.data);
    if (pending.error || !parsed.success)
      return (
        <p role="alert">Unable to load your invitations. Please try again.</p>
      );
    invitations = parsed.data;
  }
  const { error: formError } = await searchParams;
  return (
    <section className="max-w-2xl space-y-6">
      <PageHeader
        title="Account"
        description="Manage your agency workspace and account access."
      />
      {membership.data && <SettingsNav active="account" />}
      {formError === "invitation" && (
        <p role="alert" className="text-sm text-destructive">
          This invitation could not be updated. It may have been cancelled.
        </p>
      )}
      {invitations.map((invitation) => (
        <div
          key={invitation.id}
          className="space-y-4 rounded-xl border border-border bg-card p-5"
        >
          <h2 className="break-words font-semibold">
            Join {invitation.agencyName}?
          </h2>
          <p className="break-words text-sm text-muted-foreground">
            Invited by {invitation.invitedBy}. Records you add will belong to
            this agency. Only accept if you know the sender.
          </p>
          <div className="flex flex-wrap gap-2">
            <form action={acceptInvitation}>
              <input type="hidden" name="invitation" value={invitation.id} />
              <SubmitButton pendingLabel="Joining…">
                Accept invitation
              </SubmitButton>
            </form>
            <form action={declineInvitation}>
              <input type="hidden" name="invitation" value={invitation.id} />
              <SubmitButton variant="outline" pendingLabel="Declining…">
                Decline
              </SubmitButton>
            </form>
          </div>
        </div>
      ))}
      {membership.data ? (
        <div className="space-y-4 rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold">Your workspace</h2>
          <p className="text-sm text-muted-foreground">
            Your agency workspace is ready.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/dashboard">Open workspace</Link>
            </Button>
            {membership.data.role === "ADMIN" && (
              <p>
                <Link className="text-primary underline" href="/api/export">
                  Download agency data (JSON)
                </Link>
              </p>
            )}
            <Button asChild variant="outline">
              <Link href="/settings/team">Manage team</Link>
            </Button>
          </div>
        </div>
      ) : !agencySignupAllowed() ? (
        invitations.length === 0 && (
          <div className="space-y-4 rounded-xl border border-border bg-card p-5">
            <p className="text-muted-foreground">
              This workspace is invitation only. Sign in with the email address
              your agency admin invited, or ask them to send a new invitation.
            </p>
          </div>
        )
      ) : (
        <div className="space-y-4 rounded-xl border border-border bg-card p-5">
          <p className="text-muted-foreground">
            You are not part of an agency yet. Create one to become its admin,
            then invite your agents by email. If you were invited, sign in with
            the invited email address instead.
          </p>
          {formError && formError !== "invitation" && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              Could not create the workspace. Use a name between 1 and 120
              characters and try again.
            </p>
          )}
          <form action={createAgency} className="mt-5 space-y-3">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Agency name
              <input
                className={control}
                name="agency"
                required
                maxLength={120}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Your name
              <input className={control} name="adminName" maxLength={120} />
            </label>
            <SubmitButton pendingLabel="Creating agency…">
              Create agency
            </SubmitButton>
          </form>
        </div>
      )}
      <form action={signOut}>
        <SubmitButton variant="outline" pendingLabel="Signing out…">
          Sign out
        </SubmitButton>
      </form>
    </section>
  );
}
