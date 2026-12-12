import { normalise } from "@/lib/normalise";
import type { Property, PropertyInput } from "./schema";

export type SortOrder =
  "newest" | "oldest" | "price-asc" | "price-desc" | "title";
export interface PropertyQuery {
  scope?: "active" | "archived" | "all";
  search?: string;
  transactionType?: PropertyInput["transactionType"];
  propertyType?: PropertyInput["propertyType"];
  city?: string;
  locality?: string;
  bhk?: number;
  minPrice?: number;
  maxPrice?: number;
  availability?: PropertyInput["availability"];
  furnishing?: PropertyInput["furnishing"];
  sort?: SortOrder;
  page?: number;
  pageSize?: number;
}

const collator = new Intl.Collator("en-IN", {
  sensitivity: "base",
  numeric: true,
});

export function queryProperties(
  properties: readonly Property[],
  query: PropertyQuery = {},
) {
  const search = normalise(query.search ?? "");
  const filtered = properties.filter(
    (property) =>
      (query.scope === "all" ||
        Boolean(property.archivedAt) === (query.scope === "archived")) &&
      (!search ||
        [
          property.title,
          property.societyName,
          property.locality,
          property.city,
        ].some((value) => value && normalise(value).includes(search))) &&
      (!query.transactionType ||
        property.transactionType === query.transactionType) &&
      (!query.propertyType || property.propertyType === query.propertyType) &&
      (!query.city || normalise(property.city) === normalise(query.city)) &&
      (!query.locality ||
        normalise(property.locality) === normalise(query.locality)) &&
      (!query.bhk || property.bhk === query.bhk) &&
      (query.minPrice === undefined || property.priceInr >= query.minPrice) &&
      (query.maxPrice === undefined || property.priceInr <= query.maxPrice) &&
      (!query.availability || property.availability === query.availability) &&
      (!query.furnishing || property.furnishing === query.furnishing),
  );
  filtered.sort((a, b) => {
    let order: number;
    switch (query.sort) {
      case "title":
        order = collator.compare(a.title, b.title);
        break;
      case "oldest":
        order = a.createdAt.localeCompare(b.createdAt);
        break;
      case "price-asc":
      case "price-desc":
        order =
          a.transactionType.localeCompare(b.transactionType) ||
          (a.priceInr - b.priceInr) * (query.sort === "price-asc" ? 1 : -1);
        break;
      default:
        order = b.createdAt.localeCompare(a.createdAt);
    }
    return order || a.id.localeCompare(b.id);
  });
  const total = filtered.length;
  const size =
    Number.isSafeInteger(query.pageSize) && query.pageSize! > 0
      ? query.pageSize!
      : total || 1;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const page = Math.min(
    pageCount,
    Math.max(1, Number.isSafeInteger(query.page) ? query.page! : 1),
  );
  return {
    items: filtered.slice((page - 1) * size, page * size),
    total,
    page,
    pageCount,
  };
}

export function propertyStatistics(properties: readonly Property[]) {
  const active = properties.filter((property) => !property.archivedAt);
  return {
    total: active.length,
    available: active.filter(
      (property) => property.availability === "AVAILABLE",
    ).length,
    sale: active.filter((property) => property.transactionType === "SALE")
      .length,
    rent: active.filter((property) => property.transactionType === "RENT")
      .length,
  };
}
