import type { Property } from "./schema";

const squash = (value: string | undefined) =>
  (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Identity of a listing. Must stay in step with the unique index
 * `properties_agency_listing_key` in the database. Price is deliberately left
 * out, so a re-uploaded listing with a revised price is still the same property.
 */
export function propertyKey(
  property: Pick<
    Property,
    | "title"
    | "city"
    | "locality"
    | "societyName"
    | "transactionType"
    | "propertyType"
    | "bhk"
  >,
) {
  return JSON.stringify([
    squash(property.title),
    squash(property.city),
    squash(property.locality),
    squash(property.societyName),
    property.transactionType,
    property.propertyType,
    property.bhk ?? "",
  ]);
}

export const duplicatePropertyMessage =
  "This property is already in your inventory (same title, location, type and BHK). Open the existing listing instead.";
