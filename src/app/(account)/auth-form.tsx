import Link from "next/link";
import { Button } from "@/components/ui/button";
import { control } from "@/features/properties/components/property-ui";
import { supabaseConfig } from "@/lib/supabase/config";
import { authenticate } from "./actions";

export function AuthForm({
  mode,
  error,
  check,
  expired,
}: {
  mode: "login" | "register";
  error?: string;
  check?: string;
  expired?: string;
}) {
  const register = mode === "register";
  if (!supabaseConfig())
    return (
      <section>
        <h1 className="text-3xl font-bold">
          {register ? "Create your account" : "Sign in"}
        </h1>
        <p className="mt-4 text-muted-foreground">
          Account access is not configured on this installation.
        </p>
      </section>
    );
  return (
    <section className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold">
        {register ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {register
          ? "Start setting up your agency workspace."
          : "Sign in to your agency workspace."}
      </p>
      {check && (
        <p role="status" className="mt-4 rounded-lg bg-muted p-3 text-sm">
          {check === "reset"
            ? "Password updated. Sign in with your new password."
            : "Check your email to confirm your account, then sign in."}
        </p>
      )}
      {expired === "inactivity" && (
        <p role="status" className="mt-4 rounded-lg bg-warning/10 p-3 text-sm">
          You were signed out after 30 minutes of inactivity. Any saved form
          draft is available when you return to that form.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error === "invalid"
            ? "Enter a valid email and a password of at least 8 characters."
            : error === "invalid_credentials"
              ? "The email or password is incorrect. Check both fields or use Forgot password."
              : error === "email_not_confirmed"
                ? "Confirm your email address from the message we sent, then sign in again."
                : error === "rate_limited"
                  ? "Too many attempts. Wait a few minutes before trying again."
                  : error === "banned"
                    ? "This account is not available. Contact your workspace administrator."
                    : error === "signup_disabled"
                      ? "New account registration is currently unavailable. Contact the administrator."
                      : error === "email_invalid"
                        ? "Enter a valid email address and try again."
                        : error === "weak_password"
                          ? "Choose a stronger password with at least 8 characters."
                          : error === "config"
                            ? "Account access is not configured correctly. Contact the administrator."
                            : error === "callback"
                              ? "The confirmation or recovery link is invalid or expired. Request a new link and try again."
                              : "Account access could not be completed. Check your details and try again."}
        </p>
      )}
      <form action={authenticate} className="mt-6 space-y-4">
        <input type="hidden" name="mode" value={mode} />
        <label className="flex flex-col gap-2 text-sm font-medium">
          Email
          <input
            className={control}
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Password
          <input
            className={control}
            name="password"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            minLength={8}
            maxLength={128}
            required
          />
        </label>
        <Button type="submit" className="w-full">
          {register ? "Create account" : "Sign in"}
        </Button>
      </form>
      {!register && (
        <p className="mt-4 text-sm">
          <Link className="text-primary underline" href="/forgot-password">
            Forgot password?
          </Link>
        </p>
      )}
      <p className="mt-4 text-sm text-muted-foreground">
        {register ? "Already registered?" : "New to Propvia?"}{" "}
        <Link
          className="font-semibold text-primary"
          href={register ? "/login" : "/register"}
        >
          {register ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
}
