"use client";
import { PhoneLink } from "@/components/ui/phone-link";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useInventory } from "@/features/properties/use-inventory";
import { matchProperties } from "@/features/matching/engine";
import { MatchTotals } from "@/features/matching/components/match-totals";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  InventoryLoading,
  panel,
} from "@/features/properties/components/property-ui";
import { formatDate } from "@/features/properties/format";
import { useCustomer } from "../use-customers";
import { CustomerVisits } from "@/features/visits/components/visit-list";
import { FollowUpSection } from "@/features/follow-ups/components/follow-up-section";
import { leadSources } from "../schema";
import { CustomerForm } from "./customer-form";
import {
  CustomerActions,
  CustomerLoadError,
  CustomerStatus,
  DetailGrid,
  RequirementSummary,
  customerUrl,
} from "./customer-ui";

export function CustomerDetail({
  id,
  edit = false,
}: {
  id: string;
  edit?: boolean;
}) {
  const state = useCustomer(id);
  const inventory = useInventory();
  const match = useMemo(
    () =>
      state.status === "ready" && state.data && inventory.status === "ready"
        ? matchProperties(
            inventory.data,
            state.data.requirement,
            state.data.customer,
          )
        : null,
    [state, inventory],
  );
  useEffect(() => {
    if (state.status === "ready" && state.data)
      window.dispatchEvent(
        new CustomEvent("propvia:property-title", {
          detail: state.data.customer.name,
        }),
      );
  }, [state]);
  const back = (
    <Button asChild variant="outline">
      <Link href="/customers">Back to Customers</Link>
    </Button>
  );
  if (state.status === "loading")
    return <InventoryLoading label="Loading customer…" compact />;
  if (state.status === "error")
    return <CustomerLoadError error={state.error} />;
  const record = state.data;
  if (!record)
    return (
      <PageHeader
        title="Customer not found"
        description="This profile isn’t available in this browser."
        action={back}
      />
    );
  const { customer, requirement } = record;
  if (edit)
    return customer.archivedAt ? (
      <PageHeader
        title="Customer is archived"
        description="Restore this customer before editing."
        action={
          <Button asChild>
            <Link href={customerUrl(id)}>View Customer</Link>
          </Button>
        }
      />
    ) : (
      <>
        <PageHeader title="Edit Customer" description={customer.name} />
        <CustomerForm key={id} record={record} />
      </>
    );
  return (
    <>
      <PageHeader
        title={customer.name}
        description="Customer profile and property requirements."
      />
      <div className="space-y-5">
        <section className={`${panel} space-y-4 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CustomerStatus customer={customer} />
            <CustomerActions
              showMatch
              customer={customer}
              hasRequirement={Boolean(requirement)}
            />
          </div>
          <DetailGrid
            items={[
              [
                "Mobile number",
                <PhoneLink key="phone" phone={customer.phone} />,
              ],
              ["Email", customer.email],
              [
                "Lead source",
                customer.leadSource && leadSources[customer.leadSource],
              ],
              ["Created", formatDate(customer.createdAt)],
              ["Updated", formatDate(customer.updatedAt)],
            ]}
          />
        </section>
        <FollowUpSection customer={customer} />
        <CustomerVisits
          customer={customer}
          properties={inventory.status === "ready" ? inventory.data : []}
        />
        <section className={`${panel} p-5`}>
          <h2 className="mb-4 font-semibold">Property requirements</h2>
          {requirement ? (
            <RequirementSummary requirement={requirement} />
          ) : (
            <p className="text-sm text-muted-foreground">
              No active requirement.
            </p>
          )}
        </section>
        {match?.status === "ready" && (
          <section aria-label="Matching summary" className="space-y-3">
            <h2 className="font-semibold">Matching summary</h2>
            <MatchTotals summary={match.summary} />
          </section>
        )}
        {!edit &&
          requirement &&
          !customer.archivedAt &&
          inventory.status === "error" && (
            <p role="alert" className="text-sm text-muted-foreground">
              Match counts are unavailable. Check property inventory and retry.
            </p>
          )}
        <section className="rounded-xl border border-border bg-muted p-5">
          <h2 className="font-semibold">Internal notes</h2>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm">
            {customer.internalNotes || "—"}
          </p>
        </section>
      </div>
    </>
  );
}
