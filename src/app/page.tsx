import Link from "next/link";
import { Brand } from "@/components/layout/brand";
import { Button } from "@/components/ui/button";
import { agencySignupAllowed, brand } from "@/lib/brand";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let signedIn = false;
  if (supabaseConfig()) {
    const client = await createSupabaseServerClient();
    const { data } = await client.auth.getClaims();
    signedIn = Boolean(data?.claims?.sub);
  }
  const cta = signedIn
    ? { href: "/dashboard", label: "Open your workspace" }
    : agencySignupAllowed()
      ? { href: "/register", label: "Create your workspace" }
      : { href: "/login", label: "Sign in to your workspace" };
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <header className="flex min-h-20 items-center justify-between gap-4 border-b border-border">
        <Brand href={signedIn ? "/dashboard" : "/"} />
        <nav aria-label="Main" className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline">
            <Link href={signedIn ? "/dashboard" : "/login"}>
              {signedIn ? "Open dashboard" : "Sign in"}
            </Link>
          </Button>
        </nav>
      </header>
      <main className="py-20 sm:py-32">
        <p className="font-semibold text-primary">{brand.tagline}</p>
        <h1 className="mt-4 max-w-3xl text-5xl font-bold tracking-tight sm:text-7xl">
          A workspace built for real estate agents.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Keep your listings and customer requirements in one place, find the
          right matches, and share them on WhatsApp.
        </p>
        <Button asChild className="mt-8">
          <Link href={cta.href}>{cta.label}</Link>
        </Button>
      </main>
    </div>
  );
}
