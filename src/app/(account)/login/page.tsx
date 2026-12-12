import { AuthForm } from "../auth-form";
import { redirect } from "next/navigation";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export default async function Page({ searchParams }: PageProps<"/login">) {
  if (supabaseConfig()) {
    const client = await createSupabaseServerClient();
    const { data } = await client.auth.getClaims();
    if (data?.claims?.sub) redirect("/dashboard");
  }
  const { error, check, expired } = await searchParams;
  return (
    <AuthForm
      mode="login"
      error={typeof error === "string" ? error : undefined}
      check={typeof check === "string" ? check : undefined}
      expired={typeof expired === "string" ? expired : undefined}
    />
  );
}
