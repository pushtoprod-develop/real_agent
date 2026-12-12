import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { control, panel } from "@/features/properties/components/property-ui";
import { formatPaise } from "@/features/billing/plans";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";
import {
  rejectBillingRequest,
  setSubscriptionState,
  verifyManualPayment,
} from "../../actions";

const date = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeZone: "Asia/Kolkata",
      }).format(new Date(value))
    : "—";

const datetimeLocal = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

type BillingRequestDetail =
  Database["public"]["Functions"]["admin_get_billing_request"]["Returns"][number];

const statusLabel = (value: string | null | undefined) =>
  value
    ? value
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/^\w/, (c) => c.toUpperCase())
    : "Unknown";

const statusClass = (value: string | null | undefined) => {
  if (value === "ACTIVE" || value === "COMPLETED") {
    return "bg-success/15 text-success-foreground";
  }
  if (value === "REJECTED" || value === "SUSPENDED" || value === "CANCELLED") {
    return "bg-destructive/15 text-destructive";
  }
  return "bg-warning/15 text-warning-foreground";
};

const controlBlock = `${control} mt-1 block`;

export const dynamic = "force-dynamic";

export default async function AdminBillingRequestPage({
  params,
  searchParams,
}: PageProps<"/admin/billing/[requestId]">) {
  if (!supabaseConfig()) redirect("/login");
  const client = await createSupabaseServerClient();
  const { data: identity, error: authError } = await client.auth.getClaims();
  if (authError || !identity?.claims?.sub) redirect("/login");

  const { requestId } = await params;
  const query = await searchParams;
  const requestResult = await client.rpc("admin_get_billing_request", {
    target_request: requestId,
  });
  if (requestResult.error?.code === "P0002" || !requestResult.data?.[0]) {
    notFound();
  }
  if (requestResult.error) {
    return (
      <main className="min-h-dvh bg-background px-5 py-10 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm text-muted-foreground">
            Propvia administration
          </p>
          <h1 className="mt-2 text-3xl font-bold">Billing access denied</h1>
          <p role="alert" className="mt-3 text-muted-foreground">
            A verified platform administrator account is required.
          </p>
        </div>
      </main>
    );
  }

  const request = requestResult.data[0] as BillingRequestDetail;
  let expectedAmount: number | null = null;
  if (request.plan_code && request.billing_interval) {
    const { data: price } = await client
      .from("plan_prices")
      .select("amount_minor")
      .eq("plan_code", request.plan_code)
      .eq("billing_interval", request.billing_interval)
      .lte("effective_from", new Date().toISOString())
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle();
    expectedAmount = price?.amount_minor ?? null;
  }

  const canVerifyPayment =
    request.request_type !== "CANCELLATION" &&
    Boolean(request.plan_code && request.billing_interval && expectedAmount);
  const errorMessage =
    query.error === "amount"
      ? `Payment amount must exactly match the expected plan price. Enter ${expectedAmount === null ? "the agreed amount" : `${formatPaise(expectedAmount)} as ${expectedAmount.toLocaleString("en-IN")} paise`}.`
      : query.error === "duplicate"
        ? "This payment reference has already been verified. Use the reference from the new receipt."
        : query.error === "denied"
          ? "Your account is not permitted to perform this billing operation."
          : query.error === "invalid-date"
            ? "Received at must be a valid date and cannot be in the future."
            : query.error === "invalid"
              ? "Check the request details, payment reference, amount, date and notes, then try again."
              : query.error
                ? "The billing operation could not be completed. Check the request and try again."
                : null;

  return (
    <main className="min-h-dvh bg-muted/20 px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <Button asChild variant="ghost" className="-ml-3">
          <Link href="/admin/billing">← Back to billing requests</Link>
        </Button>
        <section className={`${panel} mt-4 p-5 sm:p-6`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">
                Propvia administration · Request detail
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight">
                {request.agency_name}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {request.request_type.replaceAll("_", " ")} · requested{" "}
                {date(request.requested_at)}
              </p>
            </div>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusClass(request.request_status)}`}
            >
              {statusLabel(request.request_status)}
            </span>
          </div>
          <div className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Plan
              </p>
              <p className="mt-1 font-semibold">{request.plan_code ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Billing interval
              </p>
              <p className="mt-1 font-semibold">
                {request.billing_interval ?? "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Expected amount
              </p>
              <p className="mt-1 font-semibold">
                {expectedAmount === null ? "—" : formatPaise(expectedAmount)}
              </p>
            </div>
          </div>
        </section>
        {errorMessage && (
          <p
            role="alert"
            className="mt-5 rounded-lg bg-destructive/15 p-3 text-sm"
          >
            {errorMessage}
          </p>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <section className={`${panel} p-5 sm:p-6`}>
            <h2 className="font-semibold">Request summary</h2>
            <dl className="mt-5 grid gap-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Request type</dt>
                <dd className="mt-1 font-medium">
                  {request.request_type.replaceAll("_", " ")}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Plan</dt>
                <dd className="mt-1 font-medium">{request.plan_code ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Billing interval</dt>
                <dd className="mt-1 font-medium">
                  {request.billing_interval ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Expected amount</dt>
                <dd className="mt-1 font-medium">
                  {expectedAmount === null ? "—" : formatPaise(expectedAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Agency ID</dt>
                <dd className="mt-1 break-all font-mono text-xs">
                  {request.agency_id}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Requested by</dt>
                <dd className="mt-1 break-all font-mono text-xs">
                  {request.requested_by}
                </dd>
              </div>
            </dl>
          </section>

          <section className={`${panel} p-5 sm:p-6`}>
            <h2 className="font-semibold">Subscription snapshot</h2>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Status</dt>
                <dd className="mt-1 font-medium">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(request.subscription_status)}`}
                  >
                    {statusLabel(request.subscription_status)}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Agreed amount</dt>
                <dd className="mt-1 font-medium">
                  {request.agreed_amount_minor
                    ? formatPaise(request.agreed_amount_minor)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Trial ends</dt>
                <dd className="mt-1 font-medium">
                  {date(request.trial_ends_at)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Grace ends</dt>
                <dd className="mt-1 font-medium">
                  {date(request.grace_period_ends_at)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Current period starts</dt>
                <dd className="mt-1 font-medium">
                  {date(request.current_period_start)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Current period ends</dt>
                <dd className="mt-1 font-medium">
                  {date(request.current_period_end)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Cancel at period end</dt>
                <dd className="mt-1 font-medium">
                  {request.cancel_at_period_end ? "Yes" : "No"}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
          {canVerifyPayment ? (
            <section className={`${panel} border-primary/25 p-5 sm:p-6`}>
              <h2 className="font-semibold">Verify payment</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Confirm the external receipt before enabling paid access.
              </p>
              <form
                action={verifyManualPayment}
                className="mt-5 grid gap-3 sm:grid-cols-2"
              >
                <input
                  type="hidden"
                  name="requestId"
                  value={request.request_id}
                />
                <label className="text-sm font-medium">
                  Payment reference
                  <input
                    className={controlBlock}
                    name="paymentReference"
                    required
                    minLength={3}
                    maxLength={160}
                  />
                </label>
                <label className="text-sm font-medium">
                  Amount in paise
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    {expectedAmount === null
                      ? "Enter the exact agreed amount in paise."
                      : `${formatPaise(expectedAmount)} = ${expectedAmount.toLocaleString("en-IN")} paise`}
                  </span>
                  <input
                    className={controlBlock}
                    name="amountMinor"
                    type="number"
                    min={1}
                    defaultValue={expectedAmount ?? undefined}
                    required
                  />
                </label>
                <label className="text-sm font-medium">
                  Received at
                  <input
                    className={controlBlock}
                    name="paymentReceivedAt"
                    type="datetime-local"
                    defaultValue={datetimeLocal()}
                    required
                  />
                </label>
                <label className="text-sm font-medium">
                  Notes
                  <input
                    className={controlBlock}
                    name="paymentNotes"
                    maxLength={500}
                  />
                </label>
                <Button type="submit" className="sm:col-span-2 sm:min-h-12">
                  Verify payment and activate
                </Button>
              </form>
            </section>
          ) : (
            <section className={`${panel} p-5 sm:p-6`}>
              <h2 className="font-semibold">
                Payment verification unavailable
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                This request does not contain an eligible plan and interval for
                payment activation.
              </p>
            </section>
          )}

          <div className="space-y-5 lg:sticky lg:top-5">
            <section className={`${panel} p-5 sm:p-6`}>
              <h2 className="font-semibold">Reject request</h2>
              <form action={rejectBillingRequest} className="mt-4 grid gap-3">
                <input
                  type="hidden"
                  name="requestId"
                  value={request.request_id}
                />
                <label className="text-sm font-medium">
                  Rejection reason
                  <input
                    className={controlBlock}
                    name="reason"
                    minLength={3}
                    maxLength={500}
                    required
                  />
                </label>
                <Button type="submit" variant="outline">
                  Reject request
                </Button>
              </form>
            </section>

            <section className={`${panel} p-5 sm:p-6`}>
              <h2 className="font-semibold">Subscription actions</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Each action is recorded with the administrator and reason.
              </p>
              <div className="mt-4 grid gap-3">
                {request.subscription_status === "ACTIVE" && (
                  <SubscriptionAction
                    agencyId={request.agency_id}
                    action="CANCEL_AT_PERIOD_END"
                    label="Cancel at period end"
                  />
                )}
                {request.subscription_status !== "SUSPENDED" && (
                  <SubscriptionAction
                    agencyId={request.agency_id}
                    action="SUSPEND"
                    label="Suspend agency"
                  />
                )}
                {request.subscription_status === "SUSPENDED" && (
                  <SubscriptionAction
                    agencyId={request.agency_id}
                    action="REACTIVATE"
                    label="Reactivate agency"
                  />
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

function SubscriptionAction({
  agencyId,
  action,
  label,
}: {
  agencyId: string;
  action: "CANCEL_AT_PERIOD_END" | "SUSPEND" | "REACTIVATE";
  label: string;
}) {
  return (
    <form action={setSubscriptionState} className="grid gap-3">
      <input type="hidden" name="agencyId" value={agencyId} />
      <input type="hidden" name="action" value={action} />
      <label className="text-sm font-medium">
        Reason
        <input
          className={controlBlock}
          name="reason"
          minLength={3}
          maxLength={500}
          required
        />
      </label>
      <Button type="submit" variant="outline">
        {label}
      </Button>
    </form>
  );
}
