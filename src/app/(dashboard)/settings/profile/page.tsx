import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { control } from "@/features/properties/components/property-ui";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { updateAgentProfile } from "@/app/(account)/actions";
import Link from "next/link";
import { Feedback } from "@/components/ui/feedback";

export default async function ProfilePage({
  searchParams,
}: PageProps<"/settings/profile">) {
  if (!supabaseConfig()) return <p>Profile settings require Supabase.</p>;
  const client = await createSupabaseServerClient();
  const { data: claims } = await client.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/login");
  const email =
    typeof claims.claims.email === "string" ? claims.claims.email : "";
  const { data: profile } = await client
    .from("profiles")
    .select("display_name,phone,whatsapp_phone")
    .eq("user_id", claims.claims.sub)
    .maybeSingle();
  const { saved, error, detail } = await searchParams;
  return (
    <section className="max-w-2xl space-y-6">
      <PageHeader
        title="Agent profile"
        description="Manage the professional details used in your workspace and WhatsApp drafts."
      />
      <nav aria-label="Settings" className="grid gap-3 sm:grid-cols-3">
        <Link
          href="/settings/profile"
          className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm font-semibold text-primary"
        >
          Agent profile
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            Your professional identity
          </span>
        </Link>
        <Link
          href="/account"
          className="rounded-xl border border-border bg-card p-4 text-sm font-semibold hover:border-primary/40"
        >
          Account
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            Workspace and access
          </span>
        </Link>
        <Link
          href="/account/billing"
          className="rounded-xl border border-border bg-card p-4 text-sm font-semibold hover:border-primary/40"
        >
          Billing
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            Trial and subscription
          </span>
        </Link>
      </nav>
      {saved && <Feedback tone="success">Profile saved.</Feedback>}
      {error && (
        <Feedback tone="error">
          Profile could not be saved ({error}).{" "}
          {detail ?? "Check the details and try again."}
        </Feedback>
      )}
      <form
        action={updateAgentProfile}
        className="space-y-4 rounded-xl border border-border bg-card p-5"
      >
        <label className="flex flex-col gap-2 text-sm font-medium">
          Display name
          <input
            className={control}
            name="displayName"
            defaultValue={profile?.display_name ?? ""}
            required
            maxLength={120}
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Sign-in email
          <input className={control} value={email} readOnly />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Phone number
          <input
            className={control}
            name="phone"
            defaultValue={profile?.phone ?? ""}
            maxLength={32}
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          WhatsApp number
          <input
            className={control}
            name="whatsappPhone"
            defaultValue={profile?.whatsapp_phone ?? ""}
            maxLength={32}
          />
        </label>
        <Button type="submit">Save profile</Button>
      </form>
    </section>
  );
}
