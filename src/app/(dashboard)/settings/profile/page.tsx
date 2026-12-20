import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { control } from "@/features/properties/components/property-ui";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { updateAgentProfile } from "@/app/(account)/actions";
import { SettingsNav } from "@/components/layout/settings-nav";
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
      <SettingsNav active="profile" />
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
        <SubmitButton pendingLabel="Saving profile…">Save profile</SubmitButton>
      </form>
    </section>
  );
}
