import { z } from "zod";
import {
  availabilityLabels,
  furnishingLabels,
  isResidential,
  canFurnish,
  propertyTypes,
  transactions,
} from "./constants";

const keys = <T extends Record<string, string>>(values: T) =>
  Object.keys(values) as (keyof T & string)[];

const required = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required.`).max(max);
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);
const positiveArea = z
  .number({ error: "Enter an area greater than zero." })
  .positive("Enter an area greater than zero.")
  .max(Number.MAX_SAFE_INTEGER);
const fields = z.object({
  title: required("Property title", 120),
  city: required("City", 80),
  locality: required("Locality", 100),
  transactionType: z.enum(keys(transactions)),
  propertyType: z.enum(keys(propertyTypes)),
  availability: z.enum(keys(availabilityLabels)),
  societyName: optional(120),
  address: optional(400),
  bhk: z
    .number({ error: "Enter a whole BHK value from 1 to 20." })
    .int()
    .min(1)
    .max(20)
    .optional(),
  carpetAreaSqft: positiveArea.optional(),
  landAreaSqft: positiveArea.optional(),
  priceInr: z.preprocess(
    (value: number | undefined) => value,
    z
      .number({ error: "Enter an amount in whole rupees." })
      .int("Enter whole rupees.")
      .positive("Enter a price greater than zero.")
      .max(Number.MAX_SAFE_INTEGER),
  ),
  furnishing: z.enum(keys(furnishingLabels)).optional(),
  ownerName: optional(120),
  ownerPhone: optional(30)
    .refine(
      (value) =>
        !value ||
        /^(?:[6-9]\d{9}|\+[1-9]\d{7,14})$/.test(value.replace(/[\s()-]/g, "")),
      "Enter a 10-digit Indian mobile or international number with country code.",
    )
    .transform((value) => value?.replace(/[\s()-]/g, "")),
  description: optional(3000),
  internalNotes: optional(3000),
});

const applicableFields = <T extends z.infer<typeof fields>>(item: T): T => ({
  ...item,
  bhk: isResidential(item.propertyType) ? item.bhk : undefined,
  furnishing: canFurnish(item.propertyType) ? item.furnishing : undefined,
  carpetAreaSqft:
    item.propertyType === "PLOT" ? undefined : item.carpetAreaSqft,
  landAreaSqft: item.propertyType === "PLOT" ? item.landAreaSqft : undefined,
});

const needsBhk = (item: z.infer<typeof fields>) =>
  !isResidential(item.propertyType) || item.bhk !== undefined;
const bhkError = {
  path: ["bhk"],
  message: "BHK is required for residential properties.",
};
export const propertyInputSchema = fields
  .refine(needsBhk, bhkError)
  .transform(applicableFields);
export const propertySchema = fields
  .extend({
    id: z.uuid(),
    agencyId: z.uuid(),
    images: z.array(z.object({ alt: z.string().max(160) })).optional(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    archivedAt: z.iso.datetime().nullable(),
  })
  .refine(needsBhk, bhkError)
  .transform(applicableFields);

export type PropertyInput = z.input<typeof propertyInputSchema>;
export type Property = z.output<typeof propertySchema>;

export function parseRupees(value: string | number): number {
  if (typeof value === "number") return value;
  const amount = value.trim().replace(/^₹\s*/, "");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})$/.test(amount))
    return Number.NaN;
  return Number(amount.replaceAll(",", ""));
}
