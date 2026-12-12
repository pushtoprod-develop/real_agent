"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { normalise } from "@/lib/normalise";
import {
  budgetLabel,
  CustomerLoadError,
  customerUrl,
  matchingUrl,
  RequirementSummary,
} from "@/features/customers/components/customer-ui";
import { demandTypes, type CustomerRecord } from "@/features/customers/schema";
import { useCustomers } from "@/features/customers/use-customers";
import {
  areaLabel,
  canFurnish,
  furnishingLabels,
  propertyTypes,
  transactions,
} from "@/features/properties/constants";
import { formatPrice } from "@/features/properties/format";
import {
  control,
  InventoryError,
  InventoryLoading,
  notifyInventory,
  panel,
  PropertyPlaceholder,
  PropertyStatus,
} from "@/features/properties/components/property-ui";
import { useInventory } from "@/features/properties/use-inventory";
import type { Property } from "@/features/properties/schema";
import {
  classificationLabels,
  criterionLabels,
  matchProperties,
  type Classification,
  type PropertyMatch,
} from "../engine";
import { reconcileShortlist } from "../shortlist";
import { MatchTotals } from "./match-totals";
import { shareableProperty } from "../whatsapp";
import { WhatsAppPreview } from "./whatsapp-preview";
import {
  invokeWorkspace,
  isSupabaseWorkspace,
} from "@/features/workspace/client";

function MatchCard({
  match,
  checked,
  toggle,
}: {
  match: PropertyMatch;
  checked: boolean;
  toggle: () => void;
}) {
  const { property: p } = match;
  const area = p.propertyType === "PLOT" ? p.landAreaSqft : p.carpetAreaSqft;
  return (
    <article
      aria-label={p.title}
      className={`${panel} min-w-0 space-y-3 p-4 ${checked ? "ring-2 ring-primary" : ""}`}
    >
      <div className="flex flex-wrap items-start gap-3">
        <PropertyPlaceholder className="size-12" />
        <div className="min-w-0 flex-1 basis-36">
          <h3 className="break-words font-semibold">{p.title}</h3>
          <p className="break-words text-sm text-muted-foreground">
            {p.locality}, {p.city}
          </p>
        </div>
        <div className="rounded-lg bg-primary/10 px-3 py-2 text-primary">
          <p className="text-xl font-bold leading-tight">{match.score}%</p>
          <p className="text-xs font-semibold">
            {classificationLabels[match.classification]}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">
          {formatPrice(p.priceInr, p.transactionType)}
        </p>
        <PropertyStatus property={p} />
      </div>
      <p className="text-sm text-muted-foreground">
        {[
          transactions[p.transactionType],
          propertyTypes[p.propertyType],
          p.bhk && `${p.bhk} BHK`,
          area === undefined
            ? `${areaLabel(p.propertyType)} unknown`
            : `${areaLabel(p.propertyType)} ${area.toLocaleString("en-IN")} sq ft`,
          canFurnish(p.propertyType) &&
            (p.furnishing
              ? furnishingLabels[p.furnishing]
              : "Furnishing unknown"),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <ul className="space-y-1 text-sm">
        {match.criteria
          .filter((item) => item.applicable)
          .map((item) => (
            <li key={item.criterion} className="flex gap-2">
              <span
                aria-hidden
                className={
                  item.fullyMatched
                    ? "font-medium text-primary"
                    : "text-muted-foreground"
                }
              >
                {item.fullyMatched ? "✓" : "•"}
              </span>
              {item.explanation}
            </li>
          ))}
      </ul>
      <details className="rounded-lg bg-muted px-3 py-2 text-sm">
        <summary className="cursor-pointer font-medium">
          Score breakdown
        </summary>
        <dl className="mt-2 space-y-1">
          {match.criteria.map((item) => (
            <div key={item.criterion} className="flex justify-between gap-2">
              <dt>{criterionLabels[item.criterion]}</dt>
              <dd>
                {item.applicable
                  ? `${item.earnedWeight.toLocaleString("en-IN", { maximumFractionDigits: 2 })} / ${item.weight}`
                  : "Not applied"}
              </dd>
            </div>
          ))}
        </dl>
      </details>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            aria-label={`Shortlist ${p.title}`}
            checked={checked}
            onChange={toggle}
          />{" "}
          Shortlist
        </label>
        <Button asChild variant="outline">
          <Link href={`/properties/${p.id}`}>View Property</Link>
        </Button>
      </div>
    </article>
  );
}

function SelectedCustomer({
  record,
  properties,
}: {
  record: CustomerRecord;
  properties: Property[];
}) {
  const { customer, requirement } = record;
  const response = useMemo(
    () => matchProperties(properties, requirement, customer),
    [properties, requirement, customer],
  );
  const [filter, setFilter] = useState<Classification | "ALL">("ALL");
  const [locality, setLocality] = useState("");
  const [sort, setSort] = useState<"score" | "low" | "high">("score");
  const [selection, setSelection] = useState(() => ({
    results: response.results,
    ids: new Set<string>(),
    removed: 0,
  }));
  useEffect(() => {
    if (!isSupabaseWorkspace()) return;
    void invokeWorkspace({
      type: "shortlist-list",
      customerId: customer.id,
    }).then((data) => {
      if (Array.isArray(data))
        setSelection((previous) => ({
          ...previous,
          ids: new Set(data as string[]),
        }));
    });
  }, [customer.id]);
  if (selection.results !== response.results) {
    const { retained, removed } = reconcileShortlist(
      selection.ids,
      response.results,
    );
    setSelection({ results: response.results, ids: retained, removed });
  }
  useEffect(() => {
    if (selection.removed)
      notifyInventory(
        `${selection.removed} ${selection.removed === 1 ? "property was" : "properties were"} removed from the shortlist because eligibility changed.`,
      );
  }, [selection]);
  const selected = response.results.filter((item) =>
    selection.ids.has(item.property.id),
  );
  const visible = response.results.filter(
    (item) =>
      (filter === "ALL" || item.classification === filter) &&
      (!locality || normalise(item.property.locality) === locality),
  );
  if (sort !== "score")
    visible.sort(
      (a, b) =>
        (a.property.priceInr - b.property.priceInr) *
          (sort === "low" ? 1 : -1) ||
        a.property.id.localeCompare(b.property.id),
    );
  const localities = new Map(
    response.results.map(({ property }) => [
      normalise(property.locality),
      property.locality,
    ]),
  );
  const outside =
    selected.length -
    visible.filter((item) => selection.ids.has(item.property.id)).length;
  const shareKey = JSON.stringify([
    customer.name,
    customer.phone,
    selected.map(({ property }) => [property.id, shareableProperty(property)]),
  ]);
  const edit = (
    <Button asChild variant="outline">
      <Link href={`${customerUrl(customer.id)}/edit`}>Edit Requirements</Link>
    </Button>
  );
  function updateIds(update: (ids: Set<string>) => void) {
    setSelection((previous) => {
      const before = new Set(previous.ids);
      const ids = new Set(previous.ids);
      update(ids);
      if (isSupabaseWorkspace()) {
        for (const added of ids)
          if (!before.has(added))
            void invokeWorkspace({
              type: "shortlist-add",
              customerId: customer.id,
              propertyId: added,
            });
        for (const removed of before)
          if (!ids.has(removed))
            void invokeWorkspace({
              type: "shortlist-remove",
              customerId: customer.id,
              propertyId: removed,
            });
      }
      return { ...previous, ids, removed: 0 };
    });
  }
  function clearFilters() {
    setFilter("ALL");
    setLocality("");
    setSort("score");
  }

  if (!requirement || response.status !== "ready")
    return (
      <section className={`${panel} space-y-3 p-5`}>
        <h2 className="font-semibold">
          {response.status === "invalid-requirement"
            ? "Customer requirements need review"
            : "No active requirement"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Save an active property requirement for {customer.name} to calculate
          matches.
        </p>
        {edit}
      </section>
    );

  return (
    <>
      <section className={`${panel} p-5`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="break-words text-lg font-semibold">{customer.name}</h2>
          {response.results.length > 0 && edit}
        </div>
        <RequirementSummary requirement={requirement} />
      </section>
      <MatchTotals summary={response.summary} />
      {!response.results.length ? (
        <section className={`${panel} space-y-3 p-5`}>
          <h2 className="font-semibold">No eligible properties</h2>
          <p className="break-words text-sm text-muted-foreground">
            No available {propertyTypes[requirement.propertyType].toLowerCase()}{" "}
            listings in {requirement.city} for{" "}
            {demandTypes[requirement.transactionType].toLowerCase()} meet the
            maximum of{" "}
            {formatPrice(
              requirement.maximumBudgetInr,
              requirement.transactionType === "BUY" ? "SALE" : "RENT",
            )}
            .
          </p>
          <div className="flex flex-wrap gap-2">
            {edit}
            <Button asChild>
              <Link href="/properties/new">Add Property</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/properties">View Property Inventory</Link>
            </Button>
          </div>
        </section>
      ) : (
        <>
          <details className={`${panel} p-4`}>
            <summary className="cursor-pointer font-semibold">
              Result filters
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="text-sm">
                Classification
                <select
                  className={`${control} mt-1`}
                  value={filter}
                  onChange={(event) =>
                    setFilter(event.target.value as typeof filter)
                  }
                >
                  <option value="ALL">All eligible properties</option>
                  {Object.entries(classificationLabels).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="text-sm">
                Result locality
                <select
                  className={`${control} mt-1`}
                  value={locality}
                  onChange={(event) => setLocality(event.target.value)}
                >
                  <option value="">Any locality</option>
                  {[...localities]
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                </select>
              </label>
              <label className="text-sm">
                Sort results
                <select
                  className={`${control} mt-1`}
                  value={sort}
                  onChange={(event) =>
                    setSort(event.target.value as typeof sort)
                  }
                >
                  <option value="score">Highest match score</option>
                  <option value="low">Lowest price</option>
                  <option value="high">Highest price</option>
                </select>
              </label>
            </div>
          </details>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">
              Matching properties{" "}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {visible.length} of {response.summary.totalEligible} eligible
              </span>
            </h2>
            <Button
              type="button"
              variant="outline"
              disabled={
                !visible.length ||
                visible.every((item) => selection.ids.has(item.property.id))
              }
              onClick={() =>
                updateIds((ids) =>
                  visible.forEach((item) => ids.add(item.property.id)),
                )
              }
            >
              Select all visible
            </Button>
          </div>
          {visible.length ? (
            <div className="grid gap-3 lg:grid-cols-2">
              {visible.map((match) => (
                <MatchCard
                  key={match.property.id}
                  match={match}
                  checked={selection.ids.has(match.property.id)}
                  toggle={() =>
                    updateIds((ids) => {
                      if (ids.has(match.property.id))
                        ids.delete(match.property.id);
                      else ids.add(match.property.id);
                    })
                  }
                />
              ))}
            </div>
          ) : (
            <section className={`${panel} p-5`}>
              <h3 className="font-semibold">
                No properties match these result filters
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Clear a filter or add another available property to broaden the
                recommendations.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-3"
                onClick={clearFilters}
              >
                Clear Filters
              </Button>
            </section>
          )}
          {selected.length > 0 && (
            <section
              aria-label="Property shortlist"
              className={`${panel} sticky bottom-2 z-10 space-y-3 p-4 shadow-md`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold">
                    Shortlist · {selected.length} selected
                  </h2>
                  {outside > 0 && (
                    <p className="text-sm text-muted-foreground">
                      {outside} outside the current results
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => updateIds((ids) => ids.clear())}
                  >
                    Clear selection
                  </Button>
                  <WhatsAppPreview
                    key={shareKey}
                    customer={customer}
                    selected={selected}
                  />
                </div>
              </div>
              <details>
                <summary className="cursor-pointer text-sm font-medium">
                  View shortlisted properties
                </summary>
                <ul className="mt-2 max-h-[25dvh] divide-y divide-border overflow-auto">
                  {selected.map(({ property }) => (
                    <li
                      key={property.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-1"
                    >
                      <span className="min-w-0 break-words text-sm">
                        {property.title}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        aria-label={`Remove ${property.title}`}
                        onClick={() =>
                          updateIds((ids) => {
                            ids.delete(property.id);
                          })
                        }
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              </details>
            </section>
          )}
        </>
      )}
    </>
  );
}

export function MatchingPage({
  customerId,
  invalidId,
}: {
  customerId?: string;
  invalidId?: boolean;
}) {
  const router = useRouter();
  const customers = useCustomers();
  const properties = useInventory();
  const [search, setSearch] = useState("");
  const available =
    customers.status === "ready"
      ? customers.data.filter(({ customer }) => !customer.archivedAt)
      : [];
  const selected = available.find(({ customer }) => customer.id === customerId);
  const options = available.filter(
    ({ customer }) =>
      customer.id === customerId ||
      normalise(customer.name).includes(normalise(search)),
  );
  return (
    <>
      <PageHeader
        title="Property Matching"
        description="Find the right property for every customer."
      />
      <div className="space-y-5">
        {(customers.status === "loading" ||
          properties.status === "loading") && (
          <InventoryLoading label="Loading customers and properties…" />
        )}
        {customers.status === "error" && (
          <CustomerLoadError error={customers.error} />
        )}
        {properties.status === "error" && (
          <InventoryError error={properties.error} />
        )}
        {customers.status === "ready" && (
          <>
            {available.length ? (
              <section
                aria-label="Customer selection"
                className={`${panel} grid gap-3 p-4 sm:grid-cols-2`}
              >
                <label className="text-sm font-medium">
                  Search customers
                  <input
                    className={`${control} mt-1`}
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by customer name"
                  />
                </label>
                <label className="min-w-0 text-sm font-medium">
                  Customer
                  <select
                    className={`${control} mt-1`}
                    value={selected?.customer.id ?? ""}
                    onChange={(event) => {
                      setSearch("");
                      router.replace(
                        event.target.value
                          ? matchingUrl(event.target.value)
                          : "/matching",
                        { scroll: false },
                      );
                    }}
                  >
                    <option value="">Choose a customer</option>
                    {options.map(({ customer, requirement }) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name} ·{" "}
                        {requirement
                          ? `${demandTypes[requirement.transactionType]} · ${budgetLabel(requirement)} · ${requirement.preferredLocalities.join(", ")}`
                          : "No active requirement"}
                      </option>
                    ))}
                  </select>
                </label>
                {!options.length && (
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground sm:col-span-2">
                    <p role="status">No customers match this search.</p>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setSearch("")}
                    >
                      Clear search
                    </Button>
                  </div>
                )}
              </section>
            ) : (
              <section className={`${panel} space-y-3 p-5`}>
                <h2 className="font-semibold">No active customers</h2>
                <Button asChild>
                  <Link href="/customers/new">Add Customer</Link>
                </Button>
              </section>
            )}
            {(invalidId || (customerId && !selected)) && (
              <p role="status" className={`${panel} p-4 text-sm`}>
                This customer is invalid, archived, or unavailable in this
                browser. Choose an active customer.
              </p>
            )}
            {!selected && !invalidId && !customerId && available.length > 0 && (
              <p className={`${panel} p-5 text-sm text-muted-foreground`}>
                Choose a customer to see listings ranked by their requirements.
              </p>
            )}
            {selected && properties.status === "ready" && (
              <SelectedCustomer
                key={selected.customer.id}
                record={selected}
                properties={properties.data}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}
