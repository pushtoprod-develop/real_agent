import { Button } from "@/components/ui/button";
import { control } from "@/features/properties/components/property-ui";
import { requestPasswordReset } from "../actions";
import Link from "next/link";

export default async function Page({
  searchParams,
}: PageProps<"/forgot-password">) {
  const { sent, error } = await searchParams;
  return (
    <section className="max-w-md">
      <h1 className="text-3xl font-bold">Reset your password</h1>
      <p className="mt-2 text-muted-foreground">
        Enter your sign-in email and we’ll send a secure reset link.
      </p>
      {sent ? (
        <div className="mt-5 rounded-xl border border-success/30 bg-success/10 p-4">
          <p role="status" className="text-sm">
            If the account exists, a reset link has been sent. Check your inbox
            and spam folder.
          </p>
          <Link
            className="mt-3 inline-block text-sm font-semibold underline"
            href="/login"
          >
            Return to sign in
          </Link>
        </div>
      ) : (
        <form action={requestPasswordReset} className="mt-5 space-y-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Email
            <input
              name="email"
              type="email"
              required
              maxLength={254}
              className={control}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              Enter a valid email or contact support if reset is unavailable.
            </p>
          )}
          <Button type="submit">Send reset link</Button>
        </form>
      )}
    </section>
  );
}
