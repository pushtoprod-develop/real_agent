import Link from "next/link";
import { brand } from "@/lib/brand";
import { SubmitButton } from "@/components/ui/submit-button";
import { supabaseConfig } from "@/lib/supabase/config";
import { continueWithGoogle } from "./actions";

export function AuthForm({
  mode,
  error,
  expired,
}: {
  mode: "login" | "register";
  error?: string;
  expired?: string;
}) {
  const register = mode === "register";
  const existingAccount = register && error === "account_exists";
  const configured = Boolean(supabaseConfig());

  return (
    <section className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        {register ? "Create your account" : "Welcome back"}
      </h1>
      {configured ? (
        <>
          <p className="mt-2 text-muted-foreground">
            {register
              ? "Use your Google account to set up your agency workspace."
              : "Sign in to your agency workspace."}
          </p>
          {expired === "inactivity" && (
            <p role="status" className="mt-4 text-sm text-muted-foreground">
              Your session expired due to inactivity. Sign in to continue.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {existingAccount
                ? `This Google account already has a ${brand.name} workspace.`
                : error === "invite"
                  ? "This invitation link has expired or was already used. Ask your agency admin to send a new one."
                  : error === "callback"
                    ? "Google sign-in was interrupted. Please try again."
                    : "Google sign-in is currently unavailable. Please try again."}
            </p>
          )}
          <form action={continueWithGoogle} className="mt-6">
            <input type="hidden" name="mode" value={mode} />
            <SubmitButton
              className="w-full"
              pendingLabel="Redirecting to Google…"
            >
              {existingAccount
                ? "Use a different Google account"
                : "Continue with Google"}
            </SubmitButton>
          </form>
        </>
      ) : (
        <p className="mt-4 text-muted-foreground">
          Account access is not configured on this installation.
        </p>
      )}
      <p className="mt-4 text-sm text-muted-foreground">
        {register ? "Already registered? " : `New to ${brand.name}? `}
        <Link
          className="text-primary underline"
          href={register ? "/login" : "/register"}
        >
          {register ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
}
