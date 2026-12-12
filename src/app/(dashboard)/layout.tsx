import { redirect } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { signOut } from "@/app/(account)/actions";
import { AppShell } from "@/components/layout/app-shell";
import { InventoryNotice } from "@/features/properties/components/property-ui";
import { isWorkspaceBlocked } from "@/features/billing/workspace-access";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { currentTimeMs } from "@/lib/clock";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: LayoutProps<"/">) {
  const configured = supabaseConfig();
  if (
    !configured &&
    (process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_WORKSPACE_MODE === "supabase" ||
      (process.env.NODE_ENV === "production" &&
        process.env.NEXT_PUBLIC_WORKSPACE_MODE !== "demo"))
  ) {
    return (
      <main className="mx-auto max-w-xl px-5 py-12" role="alert">
        <h1 className="text-2xl font-bold">Workspace unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Workspace configuration is incomplete. Contact your administrator or
          return to the account page.
        </p>
        <Link
          className="mt-4 inline-block text-sm font-semibold underline"
          href="/account"
        >
          Open account settings
        </Link>
      </main>
    );
  }
  let email: string | undefined;
  let agentName: string | undefined;
  let agencyName: string | undefined;
  let trialEndsAt: string | undefined;
  let gracePeriodEndsAt: string | undefined;
  let subscriptionStatus: string | undefined;
  let subscriptionCheckedAt = 0;
  if (configured) {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.auth.getClaims();
    if (error || !data?.claims?.sub) redirect("/login");
    email =
      typeof data.claims.email === "string" ? data.claims.email : undefined;
    const profile = await client
      .from("profiles")
      .select("display_name")
      .eq("user_id", data.claims.sub)
      .maybeSingle();
    agentName = profile.data?.display_name || undefined;

    const membership = await client
      .from("agency_members")
      .select("agency_id, agencies(name)")
      .eq("user_id", data.claims.sub)
      .maybeSingle();
    if (membership.error) {
      return (
        <main className="mx-auto max-w-xl px-5 py-12">
          <h1 className="text-2xl font-bold">Workspace unavailable</h1>
          <p role="alert" className="mt-3 text-muted-foreground">
            Your workspace could not be verified. Please try again.
          </p>
          <Link
            className="mt-4 inline-block text-sm font-semibold underline"
            href="/account"
          >
            Check account access
          </Link>
        </main>
      );
    }
    if (!membership.data) redirect("/account");
    const agency = z
      .object({ name: z.string().min(1) })
      .safeParse(membership.data.agencies);
    agencyName = agency.success ? agency.data.name : undefined;
    if (!agencyName) {
      return (
        <main role="alert" className="mx-auto max-w-xl px-5 py-12">
          <h1 className="text-2xl font-bold">Workspace unavailable</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your agency workspace could not be loaded. Please try again.
          </p>
          <Link
            className="mt-4 inline-block text-sm font-semibold underline"
            href="/account"
          >
            Check account access
          </Link>
        </main>
      );
    }
    const subscription = await client
      .from("subscriptions")
      .select("status, trial_ends_at, grace_period_ends_at")
      .eq("agency_id", membership.data.agency_id)
      .maybeSingle();
    if (subscription.error || !subscription.data) {
      return (
        <main className="mx-auto max-w-xl px-5 py-12">
          <h1 className="text-2xl font-bold">Workspace unavailable</h1>
          <p role="alert" className="mt-3 text-muted-foreground">
            Your subscription could not be verified. Please try again.
          </p>
          <Link
            className="mt-4 inline-block text-sm font-semibold underline"
            href="/account/billing"
          >
            Open billing
          </Link>
        </main>
      );
    }
    if (
      isWorkspaceBlocked({
        status: subscription.data.status,
        gracePeriodEndsAt: subscription.data.grace_period_ends_at,
      })
    ) {
      redirect("/account/billing?access=expired");
    }
    trialEndsAt = subscription.data?.trial_ends_at ?? undefined;
    gracePeriodEndsAt = subscription.data?.grace_period_ends_at ?? undefined;
    subscriptionStatus = subscription.data?.status ?? undefined;
    subscriptionCheckedAt = currentTimeMs();
  }

  return (
    <AppShell
      live={Boolean(configured)}
      email={email}
      agentName={agentName}
      agencyName={agencyName}
      signOutAction={configured ? signOut : undefined}
      trialEndsAt={trialEndsAt}
      gracePeriodEndsAt={gracePeriodEndsAt}
      subscriptionStatus={subscriptionStatus}
      subscriptionCheckedAt={subscriptionCheckedAt}
    >
      {children}
      <InventoryNotice />
    </AppShell>
  );
}
