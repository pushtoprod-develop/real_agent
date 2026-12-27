import { redirect } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { signOut } from "@/app/(account)/actions";
import { AppShell } from "@/components/layout/app-shell";
import { InventoryNotice } from "@/features/properties/components/property-ui";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: LayoutProps<"/">) {
  const configured = supabaseConfig();
  let email: string | undefined;
  let agentName: string | undefined;
  let agencyName: string | undefined;
  let isAdmin: boolean | undefined;
  let userId: string | undefined;
  if (configured) {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.auth.getClaims();
    if (error || !data?.claims?.sub) redirect("/login");
    userId = data.claims.sub;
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
      .select("role, agencies(name)")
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
    isAdmin = membership.data.role === "ADMIN";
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
  }

  return (
    <AppShell
      live={Boolean(configured)}
      email={email}
      agentName={agentName}
      agencyName={agencyName}
      isAdmin={isAdmin}
      userId={userId}
      signOutAction={configured ? signOut : undefined}
    >
      {children}
      <InventoryNotice />
    </AppShell>
  );
}
