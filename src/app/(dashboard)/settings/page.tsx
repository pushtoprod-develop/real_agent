import { redirect } from "next/navigation";
import { supabaseConfig } from "@/lib/supabase/config";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  if (supabaseConfig()) redirect("/settings/profile");
  return (
    <>
      <PageHeader
        title="Settings"
        description="View the fictional workspace profile."
      />
      <dl className="max-w-xl space-y-4 rounded-xl border border-border bg-card p-5">
        <div>
          <dt className="text-sm text-muted-foreground">Agency</dt>
          <dd className="font-semibold">Prime Properties</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">City</dt>
          <dd className="font-semibold">Pune, Maharashtra</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Demo agent</dt>
          <dd className="font-semibold">Aarav Mehta</dd>
        </div>
      </dl>
    </>
  );
}
