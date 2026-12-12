"use client";
import { useWorkspace } from "@/features/workspace/context";
import { Plus, UsersRound } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useMemo } from "react";
import { useCustomers } from "@/features/customers/use-customers";
import {
  CustomerLoadError,
  CustomerStatus,
  customerUrl,
  RequirementLine,
} from "@/features/customers/components/customer-ui";
import { propertyStatistics } from "@/features/properties/query";
import { getOverview } from "./overview";
import { useInventory } from "@/features/properties/use-inventory";
import { queryProperties } from "@/features/properties/query";
import { propertyTypes } from "@/features/properties/constants";
import { formatPrice } from "@/features/properties/format";
import { useSearchParams } from "next/navigation";
import {
  InventoryError,
  InventoryLoading,
  PropertyPlaceholder,
  PropertyStats,
} from "@/features/properties/components/property-ui";

export function Dashboard() {
  const {
    live,
    agencyName,
    trialEndsAt,
    gracePeriodEndsAt,
    subscriptionStatus,
    subscriptionCheckedAt,
  } = useWorkspace();
  const searchParams = useSearchParams();
  const onboarding = live && searchParams.get("onboarding") === "1";
  const inventory = useInventory();
  const customers = useCustomers();
  const overview = useMemo(
    () =>
      inventory.status === "ready" && customers.status === "ready"
        ? getOverview(inventory.data, customers.data)
        : undefined,
    [inventory, customers],
  );
  const recentCustomers =
    customers.status === "ready"
      ? customers.data
          .filter(({ customer }) => !customer.archivedAt)
          .slice(0, 4)
      : [];
  const recent =
    inventory.status === "ready"
      ? queryProperties(inventory.data, { pageSize: 4 }).items
      : [];
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Your inventory and customer activity at a glance."
        action={
          <Button asChild>
            <Link href="/properties/new">
              <Plus size={17} aria-hidden /> Add Property
            </Link>
          </Button>
        }
      />
      {live && (
        <SubscriptionNotice
          status={subscriptionStatus}
          trialEndsAt={trialEndsAt}
          gracePeriodEndsAt={gracePeriodEndsAt}
          now={subscriptionCheckedAt}
        />
      )}
      <section
        aria-labelledby="workspace-heading"
        className="mb-6 rounded-2xl bg-secondary p-6 text-secondary-foreground sm:p-8"
      >
        <p className="mb-3 text-sm font-medium text-secondary-foreground/75">
          {live
            ? "Your agency workspace"
            : "Fictional demo · Pune, Maharashtra"}
        </p>
        <h2
          id="workspace-heading"
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          {agencyName}
        </h2>
        <p className="mt-2 text-secondary-foreground/80">
          Review listings, customer enquiries, and property matches.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            asChild
            variant="outline"
            className="border-white/30 bg-transparent hover:bg-white/10"
          >
            <Link href="/properties">View inventory</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/30 bg-transparent hover:bg-white/10"
          >
            <Link href="/customers">View Customers</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/30 bg-transparent hover:bg-white/10"
          >
            <Link href="/customers/new">Add Customer</Link>
          </Button>
        </div>
        <Link
          href="/matching"
          className="mt-4 inline-block text-sm font-semibold underline"
        >
          Find Matching Properties
        </Link>
      </section>
      {onboarding && (
        <section
          className="mb-5 rounded-xl border border-primary/30 bg-primary/5 p-5"
          role="status"
        >
          <h2 className="font-semibold">Your workspace is ready</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Start with a property, add a customer requirement, then use matching
            to prepare your first recommendation.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/properties/new">Add your first property</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/customers/new">Add a customer</Link>
            </Button>
          </div>
        </section>
      )}
      {inventory.status === "loading" && <InventoryLoading />}
      {inventory.status === "error" && (
        <InventoryError error={inventory.error} />
      )}
      {inventory.status === "ready" && (
        <PropertyStats stats={propertyStatistics(inventory.data)} />
      )}
      {customers.status === "loading" && (
        <div className="mt-5">
          <InventoryLoading label="Loading customers…" />
        </div>
      )}
      {customers.status === "error" && (
        <CustomerLoadError error={customers.error} />
      )}
      {overview && (
        <section
          aria-labelledby="coverage-heading"
          className="mt-5 rounded-xl border border-border bg-card p-5"
        >
          <h2
            id="coverage-heading"
            className="flex items-center gap-2 font-semibold"
          >
            <UsersRound size={18} className="text-primary" aria-hidden />{" "}
            Customer coverage
          </h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              ["Active customers", overview.active],
              ["New enquiries", overview.newEnquiries],
              ["With exact or strong matches", overview.strong],
              ["With only partial or low matches", overview.other],
              ["Without eligible properties", overview.none],
              ["Without an active requirement", overview.noRequirement],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-muted p-3">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section className="rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
            <h2 className="font-semibold">Recently added properties</h2>
            <Link
              href="/properties"
              className="text-sm font-semibold text-primary"
            >
              View all properties
            </Link>
          </div>
          {recent.length ? (
            <ul className="divide-y divide-border">
              {recent.map((property) => (
                <li
                  key={property.id}
                  className="flex flex-wrap items-center gap-3 p-4"
                >
                  <PropertyPlaceholder className="size-10" />
                  <div className="min-w-0 flex-1 basis-32">
                    <Link
                      className="break-words text-sm font-semibold hover:text-primary"
                      href={`/properties/${property.id}`}
                    >
                      {property.title}
                    </Link>
                    <p className="break-words text-sm text-muted-foreground">
                      {property.locality} ·{" "}
                      {propertyTypes[property.propertyType]}
                    </p>
                  </div>
                  <p className="text-sm font-semibold">
                    {formatPrice(property.priceInr, property.transactionType)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            inventory.status === "ready" && (
              <p className="p-4 text-sm text-muted-foreground">
                No active properties yet.
              </p>
            )
          )}
        </section>
        <section className="rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
            <h2 className="font-semibold">Recently added customers</h2>
            <Link
              href="/customers"
              className="text-sm font-semibold text-primary"
            >
              View all customers
            </Link>
          </div>
          {recentCustomers.length > 0 ? (
            <ul className="divide-y divide-border">
              {recentCustomers.map(({ customer, requirement }) => (
                <li
                  key={customer.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0 flex-1 basis-36">
                    <Link
                      href={customerUrl(customer.id)}
                      className="break-words text-sm font-semibold hover:text-primary"
                    >
                      {customer.name}
                    </Link>
                    <RequirementLine requirement={requirement} />
                  </div>
                  <CustomerStatus customer={customer} />
                </li>
              ))}
            </ul>
          ) : (
            customers.status === "ready" && (
              <p className="p-4 text-sm text-muted-foreground">
                No active customers yet.
              </p>
            )
          )}
        </section>
      </div>
    </>
  );
}

function SubscriptionNotice({
  status,
  trialEndsAt,
  gracePeriodEndsAt,
  now,
}: {
  status?: string;
  trialEndsAt?: string;
  gracePeriodEndsAt?: string;
  now: number;
}) {
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeZone: "Asia/Kolkata",
    }).format(new Date(value));
  const trialActive = Boolean(
    status === "TRIALING" && trialEndsAt && Date.parse(trialEndsAt) > now,
  );
  const graceActive = Boolean(
    gracePeriodEndsAt && Date.parse(gracePeriodEndsAt) > now,
  );

  if (trialActive) {
    return (
      <p className="mb-5 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm">
        <strong>Free trial ends {formatDate(trialEndsAt!)}</strong>. Keep your
        workspace organised while you explore Propvia.{" "}
        <Link href="/account/billing" className="font-semibold underline">
          View billing
        </Link>
      </p>
    );
  }
  if (status === "ACTIVE") {
    return (
      <p className="mb-5 rounded-lg border border-success/20 bg-success/10 px-4 py-3 text-sm">
        <strong>Your Propvia subscription is active.</strong> Your workspace is
        ready for everyday property and customer work.
      </p>
    );
  }
  if (graceActive) {
    return (
      <p className="mb-5 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm">
        <strong>Grace period ends {formatDate(gracePeriodEndsAt!)}</strong>.
        Review billing to keep full workspace access.{" "}
        <Link href="/account/billing" className="font-semibold underline">
          Review billing
        </Link>
      </p>
    );
  }
  return null;
}
