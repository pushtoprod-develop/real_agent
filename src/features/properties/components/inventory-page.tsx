"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Plus, Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  availabilityLabels,
  furnishingLabels,
  propertyTypes,
  transactions,
} from "../constants";
import { propertyStatistics, queryProperties, type SortOrder } from "../query";
import { useInventory } from "../use-inventory";
import { InventoryResults } from "./inventory-results";
import {
  emptyFilters,
  getPriceFilter,
  PropertyFilters,
  type Filters,
} from "./property-filters";
import {
  control,
  InventoryError,
  InventoryLoading,
  panel,
  PropertyStats,
} from "./property-ui";

export function InventoryPage() {
  const state = useInventory();
  const [filters, setFilters] = useState(emptyFilters);
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<"active" | "archived">("active");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const deferredSearch = useDeferredValue(search);

  function change<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
      ...(key === "transactionType" && previous.transactionType !== value
        ? { minPrice: "", maxPrice: "" }
        : {}),
    }));
    setPage(1);
  }
  function clear() {
    setFilters(emptyFilters);
    setSearch("");
    setScope("active");
    setPage(1);
  }
  const records = state.status === "ready" ? state.data : [];
  const price = getPriceFilter(filters);
  const result = queryProperties(records, {
    scope,
    sort,
    page,
    pageSize,
    search: deferredSearch,
    transactionType: filters.transactionType || undefined,
    propertyType: filters.propertyType || undefined,
    city: filters.city || undefined,
    locality: filters.locality || undefined,
    bhk: Number(filters.bhk) || undefined,
    availability: filters.availability || undefined,
    furnishing: filters.furnishing || undefined,
    minPrice: price.min,
    maxPrice: price.max,
  });
  const chips: [keyof Filters, string][] = [
    [
      "transactionType",
      filters.transactionType && transactions[filters.transactionType],
    ],
    [
      "propertyType",
      filters.propertyType && propertyTypes[filters.propertyType],
    ],
    ["city", filters.city],
    ["locality", filters.locality],
    ["bhk", filters.bhk && `${filters.bhk} BHK`],
    [
      "availability",
      filters.availability && availabilityLabels[filters.availability],
    ],
    ["furnishing", filters.furnishing && furnishingLabels[filters.furnishing]],
    ["minPrice", filters.minPrice && `Min ₹${filters.minPrice}`],
    ["maxPrice", filters.maxPrice && `Max ₹${filters.maxPrice}`],
  ];
  const active = chips.filter(([, label]) => label);
  const count =
    active.length +
    Number(Boolean(search.trim())) +
    Number(scope === "archived");

  return (
    <>
      <PageHeader
        title="Property Inventory"
        description="Manage and organise your property listings."
        action={
          <Button asChild>
            <Link href="/properties/new">
              <Plus size={17} aria-hidden /> Add Property
            </Link>
          </Button>
        }
      />
      {state.status === "loading" && <InventoryLoading />}
      {state.status === "error" && <InventoryError error={state.error} />}
      {state.status === "ready" && (
        <div className="space-y-5">
          <PropertyStats inventory stats={propertyStatistics(records)} />
          <section
            aria-label="Inventory controls"
            className={`${panel} space-y-4 p-4`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Inventory view"
                className="flex gap-1 rounded-lg bg-muted p-1"
              >
                {(["active", "archived"] as const).map((value) => (
                  <Button
                    key={value}
                    type="button"
                    variant={scope === value ? "default" : "ghost"}
                    aria-pressed={scope === value}
                    onClick={() => {
                      setScope(value);
                      setPage(1);
                    }}
                  >
                    {value === "active" ? "Active" : "Archived"}
                  </Button>
                ))}
              </div>
              <Button
                type="button"
                variant="ghost"
                disabled={!count}
                onClick={clear}
              >
                Clear All Filters{count ? ` (${count})` : ""}
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <label className="relative block">
                <Search
                  size={17}
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-3.5 text-muted-foreground"
                />
                <span className="sr-only">Search properties</span>
                <input
                  type="search"
                  className={`${control} pl-9`}
                  placeholder="Search by title, society or location"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <span className="shrink-0">Sort by</span>
                <select
                  className={control}
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value as SortOrder);
                    setPage(1);
                  }}
                >
                  <option value="newest">Recently added</option>
                  <option value="oldest">Oldest first</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="title">Property title</option>
                </select>
              </label>
            </div>
            {(sort === "price-asc" || sort === "price-desc") &&
              !filters.transactionType && (
                <p className="text-sm text-muted-foreground">
                  Prices are sorted within Rent and Sale separately.
                </p>
              )}
            <details className="hidden rounded-lg border border-border p-3 lg:block">
              <summary className="cursor-pointer text-sm font-semibold">
                Filters{count ? ` (${count})` : ""}
              </summary>
              <div className="mt-3">
                <PropertyFilters
                  filters={filters}
                  properties={records}
                  change={change}
                />
              </div>
            </details>
            <Dialog.Root>
              <Dialog.Trigger asChild>
                <Button type="button" variant="outline" className="lg:hidden">
                  <SlidersHorizontal size={16} aria-hidden /> Filters
                  {count ? ` (${count})` : ""}
                </Button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-40 bg-secondary/45" />
                <Dialog.Content className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto bg-card p-5 shadow-xl">
                  <Dialog.Title className="text-xl font-semibold">
                    Property filters
                  </Dialog.Title>
                  <Dialog.Description className="mb-5 mt-1 text-sm text-muted-foreground">
                    Filters update the inventory as you change them.
                  </Dialog.Description>
                  <PropertyFilters
                    filters={filters}
                    properties={records}
                    change={change}
                  />
                  <Dialog.Close asChild>
                    <Button type="button" className="mt-5">
                      Show results
                    </Button>
                  </Dialog.Close>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            {active.length > 0 && (
              <ul
                aria-label="Applied property filters"
                className="flex flex-wrap gap-2"
              >
                {active.map(([key, label]) => (
                  <li key={key}>
                    <button
                      type="button"
                      aria-label={`Remove filter ${label}`}
                      className="min-h-9 max-w-full break-all rounded-full bg-muted px-3 text-sm"
                      onClick={() => change(key, "")}
                    >
                      {label} ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {price.error ? (
            <p role="status" className={`${panel} p-5`}>
              Correct the price range in Filters to see results. {price.error}
            </p>
          ) : (
            <>
              <p role="status" className="text-sm text-muted-foreground">
                {result.total} {result.total === 1 ? "property" : "properties"}{" "}
                found
              </p>
              {result.total ? (
                <InventoryResults properties={result.items} />
              ) : (
                <section className={`${panel} p-6`}>
                  <h2 className="font-semibold">
                    {search.trim() || active.length
                      ? "No properties match your search"
                      : scope === "archived"
                        ? "No archived properties"
                        : "No active properties"}
                  </h2>
                  <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                    Try a broader search, remove one of the applied filters, or
                    add a new property if your inventory is empty.
                  </p>
                  {search.trim() || active.length ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button type="button" variant="outline" onClick={clear}>
                        Clear All Filters
                      </Button>
                      <Button asChild variant="ghost">
                        <Link href="/properties/new">Add Property</Link>
                      </Button>
                    </div>
                  ) : (
                    scope === "active" && (
                      <Button asChild className="mt-3">
                        <Link href="/properties/new">Add Property</Link>
                      </Button>
                    )
                  )}
                </section>
              )}
              {result.total > 0 && (
                <nav
                  aria-label="Inventory pagination"
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <label className="flex items-center gap-2 text-sm">
                    <span className="shrink-0">Per page</span>
                    <select
                      className={control}
                      value={pageSize}
                      onChange={(event) => {
                        setPageSize(Number(event.target.value));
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
                      type="button"
                      variant="outline"
                      disabled={result.page === 1}
                      onClick={() => setPage(result.page - 1)}
                    >
                      Previous
                    </Button>
                    <span className="text-sm">
                      Page {result.page} of {result.pageCount}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={result.page === result.pageCount}
                      onClick={() => setPage(result.page + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
