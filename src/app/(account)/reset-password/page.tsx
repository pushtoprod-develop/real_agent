import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { control } from "@/features/properties/components/property-ui";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { updatePassword } from "../actions";

export default async function Page({
  searchParams,
}: PageProps<"/reset-password">) {
  if (!supabaseConfig()) redirect("/login");
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login?error=auth");
  const params = await searchParams;
  return (
    <section className="max-w-md">
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      <p className="mt-2 text-muted-foreground">
        Use at least 8 characters. You’ll be signed in with the new password.
      </p>
      <form action={updatePassword} className="mt-5 space-y-4">
        <label className="flex flex-col gap-2 text-sm font-medium">
          New password
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            className={control}
          />
        </label>
        {params.error && (
          <p role="alert" className="text-sm text-destructive">
            Password could not be updated. The reset link may have expired.
            Request a new link and try again.
          </p>
        )}
        <Button type="submit">Update password</Button>
      </form>
    </section>
  );
}
