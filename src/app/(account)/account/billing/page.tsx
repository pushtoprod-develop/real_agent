import { redirect } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { control } from "@/features/properties/components/property-ui";
import { formatPaise } from "@/features/billing/plans";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { submitBillingRequest } from "../../actions";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsNav } from "@/components/layout/settings-nav";

const date = (value: string) =>
  new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));

const requestTypeLabels = {
  ACTIVATION: "Activation",
  RENEWAL: "Renewal",
  PLAN_CHANGE: "Plan change",
  CANCELLATION: "Cancellation",
} as const;

const subscriptionStatusLabels = {
  TRIALING: "Free trial",
  ACTIVE: "Active",
  PAST_DUE: "Payment overdue",
  EXPIRED: "Expired",
  CANCELLED: "Cancellation scheduled",
  SUSPENDED: "Suspended",
} as const;

const requestStatusMeta = {
  PENDING: {
    label: "Pending review",
    description: "An administrator is reviewing this request.",
    Icon: Clock3,
    className: "border-warning/30 bg-warning/10 text-warning",
  },
  COMPLETED: {
    label: "Completed",
    description: "This request was approved and applied to your workspace.",
    Icon: CheckCircle2,
    className: "border-success/30 bg-success/10 text-success",
  },
  REJECTED: {
    label: "Rejected",
    description: "This request was not approved by the administrator.",
    Icon: XCircle,
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
} as const;

const subscriptionStatusTone = {
  TRIALING: "border-primary/30 bg-primary/10 text-primary",
  ACTIVE: "border-success/30 bg-success/10 text-success",
  PAST_DUE: "border-warning/30 bg-warning/10 text-warning",
  EXPIRED: "border-destructive/30 bg-destructive/10 text-destructive",
  CANCELLED: "border-warning/30 bg-warning/10 text-warning",
  SUSPENDED: "border-destructive/30 bg-destructive/10 text-destructive",
} as const;

function StatusBadge({
  children,
  className,
}: {
  children: React.ReactNode;
  className: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${className}`}
    >
      {children}
    </span>
  );
}

export default async function Page({
  searchParams,
}: PageProps<"/account/billing">) {
  if (!supabaseConfig())
    return <p>Account access is not configured on this installation.</p>;
  const client = await createSupabaseServerClient();
  const { data, error: authError } = await client.auth.getClaims();
  if (authError || !data?.claims?.sub) redirect("/login");
  const { data: member, error: memberError } = await client
    .from("agency_members")
    .select("agency_id,role")
    .eq("user_id", data.claims.sub)
    .maybeSingle();
  if (memberError) return <p role="alert">Unable to load your membership.</p>;
  if (!member) redirect("/account");
  if (member.role !== "OWNER")
    return <p>Billing is available to the agency owner.</p>;
  const [subscription, requests] = await Promise.all([
    client
      .from("subscriptions")
      .select("*")
      .eq("agency_id", member.agency_id)
      .maybeSingle(),
    client
      .from("billing_requests")
      .select("id,request_type,status,created_at")
      .eq("agency_id", member.agency_id)
      .order("created_at", { ascending: false }),
  ]);
  if (subscription.error || requests.error || !subscription.data)
    return <p role="alert">Unable to load billing. Please try again.</p>;
  const billing = subscription.data;
  const { error, requested, access } = await searchParams;
  const pendingRequest = requests.data?.find(
    (request) => request.status === "PENDING",
  );
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Billing"
        description="Review your trial, subscription and billing requests."
      />
      <SettingsNav active="billing" />
      {error && (
        <p role="alert" className="text-destructive">
          Could not submit the request. Please try again.
        </p>
      )}
      {requested && (
        <div
          role="status"
          className="rounded-xl border border-success/30 bg-success/10 p-4 text-sm"
        >
          <p className="font-semibold">Request received</p>
          <p className="mt-1 text-muted-foreground">
            An administrator will review it. Track its status in Request history
            below.
          </p>
        </div>
      )}
      {access === "expired" && (
        <p role="alert" className="rounded-lg bg-warning/15 p-3 text-sm">
          Workspace access is paused because the trial and grace period have
          ended. Renew your subscription to reopen the workspace. Your owner
          export remains available.
        </p>
      )}
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Current subscription</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Your current access and billing period.
            </p>
          </div>
          <StatusBadge
            className={
              subscriptionStatusTone[
                billing.status as keyof typeof subscriptionStatusTone
              ] ?? "border-border bg-muted text-foreground"
            }
          >
            {subscriptionStatusLabels[
              billing.status as keyof typeof subscriptionStatusLabels
            ] ?? billing.status}
          </StatusBadge>
        </div>
        <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {[
            ["Plan", billing.plan_code ?? "Free trial"],
            ["Trial ends", date(billing.trial_ends_at)],
            [
              "Current period ends",
              billing.current_period_end
                ? date(billing.current_period_end)
                : "—",
            ],
            [
              "Agreed price",
              billing.agreed_amount_minor
                ? formatPaise(billing.agreed_amount_minor)
                : "—",
            ],
            ["Billing interval", billing.billing_interval ?? "—"],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <h2 className="font-semibold">Request a subscription change</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Requests are reviewed before any subscription change. Payment is
          arranged separately.
        </p>
        {pendingRequest ? (
          <div
            role="status"
            className="mt-5 flex gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4"
          >
            <AlertCircle className="mt-0.5 shrink-0 text-warning" size={19} />
            <div>
              <p className="text-sm font-semibold">
                {requestTypeLabels[
                  pendingRequest.request_type as keyof typeof requestTypeLabels
                ] ?? pendingRequest.request_type}{" "}
                request is under review
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                You can submit another request after this one is completed or
                rejected by the administrator.
              </p>
            </div>
          </div>
        ) : (
          <form
            action={submitBillingRequest}
            className="mt-5 grid gap-4 sm:grid-cols-2"
          >
            <input type="hidden" name="agency" value={member.agency_id} />
            <label className="text-sm font-medium">
              Request
              <select className={control} name="kind">
                <option value="ACTIVATION">Activate Professional</option>
                <option value="RENEWAL">Renew subscription</option>
                <option value="PLAN_CHANGE">Change to Professional</option>
                <option value="CANCELLATION">Cancel renewal</option>
              </select>
            </label>
            <label className="text-sm font-medium">
              Billing interval
              <select className={control} name="interval">
                <option value="MONTHLY">Monthly</option>
                <option value="ANNUAL">Annual</option>
              </select>
            </label>
            <Button type="submit">Submit request</Button>
          </form>
        )}
      </section>
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-semibold">Request history</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Track every subscription request submitted for your agency.
            </p>
          </div>
          {requests.data?.length ? (
            <span className="text-xs text-muted-foreground">
              {requests.data.length} request
              {requests.data.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
        {requests.data?.length ? (
          <ul className="mt-5 space-y-3">
            {requests.data.map((item) => (
              <li
                className="rounded-xl border border-border bg-background/40 p-4"
                key={item.id}
              >
                {(() => {
                  const meta =
                    requestStatusMeta[
                      item.status as keyof typeof requestStatusMeta
                    ] ?? requestStatusMeta.PENDING;
                  const Icon: LucideIcon = meta.Icon;
                  return (
                    <div className="flex items-start gap-3">
                      <span
                        className={`grid size-9 shrink-0 place-items-center rounded-full border ${meta.className}`}
                      >
                        <Icon size={17} aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-medium">
                            {requestTypeLabels[
                              item.request_type as keyof typeof requestTypeLabels
                            ] ?? item.request_type}
                          </h3>
                          <StatusBadge className={meta.className}>
                            {meta.label}
                          </StatusBadge>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Submitted {date(item.created_at)}
                        </p>
                        <p className="mt-3 text-sm text-muted-foreground">
                          {meta.description}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No requests yet.</p>
        )}
      </section>
    </div>
  );
}
