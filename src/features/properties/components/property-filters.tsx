"use client";

import {
  availabilityLabels,
  furnishingLabels,
  propertyTypes,
  transactions,
} from "../constants";
import type { Property } from "../schema";
import { parseRupees } from "../schema";
import type { PropertyQuery } from "../query";
import { control } from "./property-ui";

export type Filters = {
  transactionType: NonNullable<PropertyQuery["transactionType"]> | "";
  propertyType: NonNullable<PropertyQuery["propertyType"]> | "";
  availability: NonNullable<PropertyQuery["availability"]> | "";
  furnishing: NonNullable<PropertyQuery["furnishing"]> | "";
  city: string;
  locality: string;
  bhk: string;
  minPrice: string;
  maxPrice: string;
};
export const emptyFilters: Filters = {
  transactionType: "",
  propertyType: "",
  availability: "",
  furnishing: "",
  city: "",
  locality: "",
  bhk: "",
  minPrice: "",
  maxPrice: "",
};

export function getPriceFilter(filters: Filters) {
  const min = filters.minPrice.trim()
    ? parseRupees(filters.minPrice)
    : undefined;
  const max = filters.maxPrice.trim()
    ? parseRupees(filters.maxPrice)
    : undefined;
  if (
    [min, max].some(
      (value) =>
        value !== undefined && (!Number.isSafeInteger(value) || value <= 0),
    )
  )
    return { error: "Enter positive whole rupee amounts." };
  if (min !== undefined && max !== undefined && min > max)
    return {
      error: "Minimum price must be less than or equal to maximum price.",
    };
  return { min, max };
}

export function PropertyFilters({
  filters,
  properties,
  change,
}: {
  filters: Filters;
  properties: Property[];
  change: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
}) {
  const uniqueOptions = (values: string[]) =>
    Array.from(
      new Map(values.map((value) => [value.toLowerCase(), value])).values(),
    )
      .sort((a, b) => a.localeCompare(b, "en-IN", { numeric: true }))
      .map((value) => [value, value]);
  const choices = [
    {
      key: "transactionType",
      label: "Transaction type",
      options: Object.entries(transactions),
    },
    {
      key: "propertyType",
      label: "Property type",
      options: Object.entries(propertyTypes),
    },
    {
      key: "city",
      label: "City",
      options: uniqueOptions(properties.map((property) => property.city)),
    },
    {
      key: "locality",
      label: "Locality",
      options: uniqueOptions(properties.map((property) => property.locality)),
    },
    {
      key: "bhk",
      label: "BHK",
      options: uniqueOptions(
        properties.flatMap((property) =>
          property.bhk === undefined ? [] : [String(property.bhk)],
        ),
      ),
    },
    {
      key: "availability",
      label: "Availability",
      options: Object.entries(availabilityLabels),
    },
    {
      key: "furnishing",
      label: "Furnishing",
      options: Object.entries(furnishingLabels),
    },
  ] as const;
  const { error } = getPriceFilter(filters);
  const priceLabel =
    filters.transactionType === "RENT" ? "monthly rent" : "sale price";
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {choices.map(({ key, label, options }) => (
        <label key={key} className="flex flex-col gap-2 text-sm font-medium">
          <span>{label}</span>
          <select
            className={control}
            value={filters[key]}
            onChange={(event) =>
              change(key, event.target.value as Filters[typeof key])
            }
          >
            <option value="">Any</option>
            {options.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      ))}
      {filters.transactionType ? (
        (["minPrice", "maxPrice"] as const).map((key) => (
          <label key={key} className="flex flex-col gap-2 text-sm font-medium">
            <span>
              {key === "minPrice" ? "Minimum" : "Maximum"} {priceLabel} (₹)
            </span>
            <input
              className={control}
              inputMode="numeric"
              value={filters[key]}
              onChange={(event) => change(key, event.target.value)}
              aria-invalid={Boolean(error)}
            />
          </label>
        ))
      ) : (
        <p className="self-end py-2 text-sm text-muted-foreground">
          Select Sale or Rent to filter by price.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {error}
        </p>
      )}
    </div>
  );
}
