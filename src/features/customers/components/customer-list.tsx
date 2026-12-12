"use client";
import Link from "next/link";
import { useInventory } from "@/features/properties/use-inventory";
import {
  customerMatches,
  matchGroups,
  type MatchGroup,
} from "@/features/matching/coverage";
import { useState, useDeferredValue, useMemo } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/features/properties/format";
import { propertyTypes } from "@/features/properties/constants";
import {
  control,
  InventoryLoading,
  panel,
} from "@/features/properties/components/property-ui";
import {
  customerStatistics,
  queryCustomers,
  type CustomerQuery,
} from "../repository";
import {
  demandTypes,
  leadSources,
  statuses,
  type CustomerRecord,
} from "../schema";
import { useCustomers } from "../use-customers";
import {
  budgetLabel,
  CustomerActions,
  CustomerLoadError,
  CustomerStatus,
  customerUrl,
  RequirementLine,
} from "./customer-ui";

const filters = [
  ["status", "Customer status", statuses],
  ["transactionType", "Transaction type", demandTypes],
  ["propertyType", "Property type", propertyTypes],
  ["leadSource", "Lead source", leadSources],
] as const;

function CustomerTitle({ record }: { record: CustomerRecord }) {
  return (
    <Link
      className="break-words font-semibold text-primary hover:underline"
      href={customerUrl(record.customer.id)}
    >
      {record.customer.name}
    </Link>
  );
}
export function CustomerList() {
  const state = useCustomers();
  const inventory = useInventory();
  const [matchFilter, setMatchFilter] = useState<MatchGroup | "">("");
  const matches = useMemo(
    () =>
      state.status === "ready" && inventory.status === "ready"
        ? customerMatches(state.data, inventory.data)
        : undefined,
    [state, inventory],
  );
  const strong =
    matches && state.status === "ready"
      ? state.data.filter(
          ({ customer }) =>
            !customer.archivedAt &&
            matches.get(customer.id)?.group === "STRONG",
        ).length
      : undefined;
  const countFor = (record: CustomerRecord) =>
    record.customer.archivedAt
      ? "Archived"
      : matches
        ? String(matches.get(record.customer.id)?.summary.totalEligible ?? 0)
        : "Unavailable";
  const [query, setQuery] = useState<CustomerQuery>({});
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const search = useDeferredValue(query.search);
  function update<K extends keyof CustomerQuery>(
    key: K,
    value: CustomerQuery[K],
  ) {
    setQuery((previous) => ({ ...previous, [key]: value }));
    setPage(1);
  }
  const records = state.status === "ready" ? state.data : [];
  const stats = customerStatistics(records);
  const all = queryCustomers(records, { ...query, search }).filter(
    ({ customer }) =>
      !matchFilter ||
      !matches ||
      matches.get(customer.id)?.group === matchFilter,
  );
  const pages = Math.max(1, Math.ceil(all.length / size));
  const current = Math.min(page, pages);
  const visible = all.slice((current - 1) * size, current * size);
  const localities = [
    ...new Set(
      records.flatMap(
        (record) => record.requirement?.preferredLocalities ?? [],
      ),
    ),
  ].sort();
  return (
    <>
      <PageHeader
        title="Customers"
        description="Manage customer enquiries and property requirements."
        action={
          <Button asChild>
            <Link href="/customers/new">Add Customer</Link>
          </Button>
        }
      />
      {state.status === "loading" && (
        <InventoryLoading label="Loading customers…" />
      )}
      {state.status === "error" && <CustomerLoadError error={state.error} />}
      {state.status === "ready" && (
        <div className="space-y-5">
          {inventory.status === "error" && (
            <p role="alert" className="text-sm text-muted-foreground">
              Match counts are unavailable. Check property inventory and retry.
            </p>
          )}
          <dl
            aria-label="Customer statistics"
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {[
              ["Total active customers", stats.active],
              ["New enquiries", stats.newEnquiries],
              ["Interested customers", stats.interested],
              ["With exact or strong matches", strong ?? "—"],
            ].map(([label, value]) => (
              <div key={label} className={`${panel} p-4`}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <section
            className={`${panel} space-y-3 p-4`}
            aria-label="Customer filters"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Customer view"
                className="flex gap-1 rounded-lg bg-muted p-1"
              >
                {(["active", "archived"] as const).map((scope) => (
                  <Button
                    type="button"
                    variant={
                      (query.scope ?? "active") === scope ? "default" : "ghost"
                    }
                    aria-pressed={(query.scope ?? "active") === scope}
                    key={scope}
                    onClick={() => {
                      update("scope", scope);
                      setMatchFilter("");
                    }}
                  >
                    {scope === "active" ? "Active" : "Archived"}
                  </Button>
                ))}
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setQuery({});
                  setMatchFilter("");
                  setPage(1);
                }}
              >
                Clear Filters
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <input
                type="search"
                aria-label="Search customers"
                placeholder="Search name, phone or email"
                className={control}
                value={query.search ?? ""}
                onChange={(event) => update("search", event.target.value)}
              />
              <label className="flex items-center gap-2 text-sm">
                <span className="shrink-0">Sort by</span>
                <select
                  className={control}
                  value={query.sort ?? "newest"}
                  onChange={(event) =>
                    update("sort", event.target.value as CustomerQuery["sort"])
                  }
                >
                  <option value="newest">Recently added</option>
                  <option value="updated">Recently updated</option>
                  <option value="oldest">Oldest first</option>
                  <option value="name">Customer name</option>
                </select>
              </label>
            </div>
            <details className="rounded-lg border border-border p-3">
              <summary className="cursor-pointer text-sm font-semibold">
                Filters
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {filters.map(([name, label, options]) => (
                  <label key={name} className="text-sm">
                    {label}
                    <select
                      className={`${control} mt-1`}
                      value={query[name] ?? ""}
                      onChange={(event) =>
                        update(
                          name,
                          (event.target.value ||
                            undefined) as CustomerQuery[typeof name],
                        )
                      }
                    >
                      <option value="">Any</option>
                      {Object.entries(options).map(([key, value]) => (
                        <option key={key} value={key}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <label className="text-sm">
                  Preferred locality
                  <select
                    className={`${control} mt-1`}
                    value={query.locality ?? ""}
                    onChange={(event) => update("locality", event.target.value)}
                  >
                    <option value="">Any</option>
                    {localities.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  Match availability
                  <select
                    className={`${control} mt-1`}
                    disabled={!matches || query.scope === "archived"}
                    value={matchFilter}
                    onChange={(event) => {
                      setMatchFilter(event.target.value as MatchGroup | "");
                      setPage(1);
                    }}
                  >
                    <option value="">Any</option>
                    {Object.entries(matchGroups).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </details>
          </section>
          <p role="status" className="text-sm text-muted-foreground">
            {all.length} {all.length === 1 ? "customer" : "customers"} found
          </p>
          {!visible.length ? (
            <section className={`${panel} p-5`}>
              <h2 className="font-semibold">
                {records.length
                  ? "No customers match this view"
                  : "No customers yet"}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {records.length
                  ? "Try clearing a filter, switching between active and archived customers, or searching by another name."
                  : "Add a customer to capture their property requirements."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {records.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setQuery({});
                      setMatchFilter("");
                      setPage(1);
                    }}
                  >
                    Clear filters
                  </Button>
                )}
                <Button asChild>
                  <Link href="/customers/new">Add Customer</Link>
                </Button>
              </div>
            </section>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:hidden">
                {visible.map((record) => (
                  <article
                    key={record.customer.id}
                    className={`${panel} min-w-0 space-y-3 p-4`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="min-w-0">
                        <CustomerTitle record={record} />
                      </h2>
                      <CustomerStatus customer={record.customer} />
                    </div>
                    <RequirementLine requirement={record.requirement} />
                    {record.requirement && (
                      <p className="text-sm font-semibold">
                        {budgetLabel(record.requirement)}
                      </p>
                    )}
                    <p className="text-sm text-muted-foreground">
                      Eligible properties: {countFor(record)}
                    </p>
                    <CustomerActions
                      showMatch
                      showView
                      customer={record.customer}
                      hasRequirement={Boolean(record.requirement)}
                    />
                  </article>
                ))}
              </div>
              <div className={`${panel} hidden overflow-x-auto xl:block`}>
                <table className="w-full table-fixed text-left text-sm">
                  <thead className="bg-muted">
                    <tr>
                      {[
                        "Customer",
                        "Contact",
                        "Requirement",
                        "Budget",
                        "Status",
                        "Matches",
                        "Updated",
                        "Actions",
                      ].map((label) => (
                        <th key={label} scope="col" className="p-3">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visible.map((record) => (
                      <tr key={record.customer.id}>
                        <td className="p-3">
                          <CustomerTitle record={record} />
                        </td>
                        <td className="break-words p-3">
                          {record.customer.phone}
                          {record.customer.email && (
                            <p className="text-muted-foreground">
                              {record.customer.email}
                            </p>
                          )}
                        </td>
                        <td className="p-3">
                          <RequirementLine requirement={record.requirement} />
                        </td>
                        <td className="break-words p-3">
                          {record.requirement
                            ? budgetLabel(record.requirement)
                            : "—"}
                        </td>
                        <td className="p-3">
                          <CustomerStatus customer={record.customer} />
                        </td>
                        <td className="p-3">{countFor(record)}</td>
                        <td className="p-3">
                          {formatDate(record.customer.updatedAt)}
                        </td>
                        <td className="p-2">
                          <CustomerActions
                            showMatch
                            showView
                            customer={record.customer}
                            hasRequirement={Boolean(record.requirement)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <nav
                className="flex flex-wrap items-center justify-between gap-3"
                aria-label="Customer pagination"
              >
                <label className="flex items-center gap-2 text-sm">
                  <span className="shrink-0">Per page</span>
                  <select
                    className={control}
                    value={size}
                    onChange={(event) => {
                      setSize(Number(event.target.value));
                      setPage(1);
                    }}
                  >
                    <option>10</option>
                    <option>25</option>
                    <option>50</option>
                  </select>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    disabled={current === 1}
                    onClick={() => setPage(current - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-sm">
                    Page {current} of {pages}
                  </span>
                  <Button
                    variant="outline"
                    disabled={current === pages}
                    onClick={() => setPage(current + 1)}
                  >
                    Next
                  </Button>
                </div>
              </nav>
            </>
          )}
        </div>
      )}
    </>
  );
}
