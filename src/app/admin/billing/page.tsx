import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { panel } from "@/features/properties/components/property-ui";
import { formatPaise } from "@/features/billing/plans";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

const date = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeZone: "Asia/Kolkata",
      }).format(new Date(value))
    : "—";

type BillingRequest =
  Database["public"]["Functions"]["admin_list_billing_requests"]["Returns"][number];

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

export const dynamic = "force-dynamic";

export default async function AdminBillingPage({
  searchParams,
}: PageProps<"/admin/billing">) {
  if (!supabaseConfig()) redirect("/login");
  const client = await createSupabaseServerClient();
  const { data: identity, error: authError } = await client.auth.getClaims();
  if (authError || !identity?.claims?.sub) redirect("/login");

  const [requestsResult, pricesResult] = await Promise.all([
    client.rpc("admin_list_billing_requests"),
    client
      .from("plan_prices")
      .select("plan_code,billing_interval,amount_minor")
      .eq("plan_code", "PROFESSIONAL")
      .lte("effective_from", new Date().toISOString())
      .order("effective_from", { ascending: false }),
  ]);
  const params = await searchParams;

  if (requestsResult.error) {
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

  const prices = new Map<string, number>();
  for (const price of pricesResult.data ?? []) {
    const key = `${price.plan_code}:${price.billing_interval}`;
    if (!prices.has(key)) prices.set(key, price.amount_minor);
  }
  const requests = requestsResult.data ?? [];

  return (
    <main className="min-h-dvh bg-background px-5 py-8 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm text-muted-foreground">Propvia administration</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Billing requests
            </h1>
            <p className="mt-2 text-muted-foreground">
              Review pending requests from every agency in one place.
            </p>
          </div>
          <Link className="text-sm underline" href="/">
            Exit
          </Link>
        </div>
        {params.updated && (
          <p
            role="status"
            className="mt-5 rounded-lg bg-success/15 p-3 text-sm"
          >
            The billing operation completed successfully.
          </p>
        )}
        {params.error && (
          <p
            role="alert"
            className="mt-5 rounded-lg bg-destructive/15 p-3 text-sm"
          >
            The billing operation could not be completed. Check the request and
            try again.
          </p>
        )}

        <section className={`${panel} mt-7 overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="font-semibold">Pending requests</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {requests.length} request{requests.length === 1 ? "" : "s"}{" "}
                awaiting review
              </p>
            </div>
            <span className="rounded-full bg-warning/15 px-3 py-1 text-xs font-semibold">
              Admin only
            </span>
          </div>
          {requests.length === 0 ? (
            <div className="px-5 py-10 text-sm text-muted-foreground">
              No pending requests. New activation, renewal and plan-change
              requests will appear here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Agency</th>
                    <th className="px-5 py-3 font-medium">Request</th>
                    <th className="px-5 py-3 font-medium">Plan</th>
                    <th className="px-5 py-3 font-medium">Amount</th>
                    <th className="px-5 py-3 font-medium">Subscription</th>
                    <th className="px-5 py-3 font-medium">Requested</th>
                    <th className="px-5 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {requests.map((request: BillingRequest) => {
                    const amount =
                      prices.get(
                        `${request.plan_code}:${request.billing_interval}`,
                      ) ?? null;
                    return (
                      <tr key={request.request_id} className="align-middle">
                        <td className="px-5 py-4">
                          <p className="font-semibold">{request.agency_name}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {request.agency_id.slice(0, 8)}…
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-medium">
                            {request.request_type.replaceAll("_", " ")}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {request.billing_interval ?? "—"}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          {request.plan_code ?? "—"}
                        </td>
                        <td className="px-5 py-4">
                          {amount === null ? "—" : formatPaise(amount)}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(request.subscription_status)}`}
                          >
                            {statusLabel(request.subscription_status)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                          {date(request.requested_at)}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Button asChild variant="outline">
                            <Link href={`/admin/billing/${request.request_id}`}>
                              Review
                            </Link>
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
