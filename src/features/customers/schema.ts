import { z } from "zod";
import { normalise } from "@/lib/normalise";
import {
  canFurnish,
  furnishingLabels,
  isResidential,
  propertyTypes,
} from "@/features/properties/constants";

export const statuses = {
  NEW: "New enquiry",
  CONTACTED: "Contacted",
  INTERESTED: "Interested",
  CLOSED: "Closed",
  LOST: "Lost",
} as const;
export const leadSources = {
  REFERRAL: "Referral",
  WHATSAPP: "WhatsApp",
  WEBSITE: "Website",
  PROPERTY_PORTAL: "Property portal",
  WALK_IN: "Walk-in",
  SOCIAL_MEDIA: "Social media",
  OTHER: "Other",
} as const;
export const timelines = {
  IMMEDIATE: "Immediate",
  WITHIN_ONE_MONTH: "Within one month",
  ONE_TO_THREE_MONTHS: "One to three months",
  THREE_TO_SIX_MONTHS: "Three to six months",
  EXPLORING: "Exploring",
} as const;
export const demandTypes = { BUY: "Buy", RENT: "Rent" } as const;
const keys = <T extends Record<string, string>>(values: T) =>
  Object.keys(values) as (keyof T & string)[];
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);
export function internationalPhone(value: string) {
  const phone = value.trim().replace(/[\s()-]/g, "");
  if (/^[6-9]\d{9}$/.test(phone)) return `+91${phone}`;
  if (phone.startsWith("+91"))
    return /^\+91[6-9]\d{9}$/.test(phone) ? phone : undefined;
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : undefined;
}
const profile = z.object({
  name: z.string().trim().min(1, "Customer name is required.").max(120),
  phone: z
    .string()
    .max(32)
    .transform((value, context) => {
      const result = internationalPhone(value);
      if (result) return result;
      context.addIssue({
        code: "custom",
        message: "Enter a valid Indian mobile or international number.",
      });
      return z.NEVER;
    }),
  email: optional(254).pipe(z.email("Enter a valid email address.").optional()),
  status: z.enum(keys(statuses)),
  leadSource: z.enum(keys(leadSources)).optional(),
  internalNotes: optional(3000),
});
const money = z
  .number({ error: "Enter a positive amount in whole rupees." })
  .int("Enter whole rupees.")
  .positive("Enter a positive amount.")
  .max(Number.MAX_SAFE_INTEGER);
const area = z
  .number()
  .positive("Enter an area greater than zero.")
  .max(Number.MAX_SAFE_INTEGER)
  .optional();
const preferences = z.object({
  transactionType: z.enum(keys(demandTypes)),
  propertyType: z.enum(keys(propertyTypes)),
  city: z.string().trim().min(1, "Preferred city is required.").max(80),
  preferredLocalities: z
    .array(z.string().trim().min(1).max(100))
    .min(1, "Select at least one preferred locality.")
    .max(30)
    .transform((items) => [
      ...new Map(
        items.map((item) => [normalise(item), item.replace(/\s+/g, " ")]),
      ).values(),
    ]),
  preferredBhks: z
    .array(z.number().int().min(1).max(20))
    .max(20)
    .transform((items) => [...new Set(items)].sort((a, b) => a - b)),
  minimumBudgetInr: money.optional(),
  maximumBudgetInr: z.preprocess((value: number | undefined) => value, money),
  minimumCarpetAreaSqft: area,
  minimumLandAreaSqft: area,
  furnishingPreference: z.enum(keys(furnishingLabels)).optional(),
  purchaseTimeline: z.enum(keys(timelines)).optional(),
  additionalPreferences: optional(3000),
});
type Preferences = z.output<typeof preferences>;
const validRange = (item: Preferences) =>
  item.minimumBudgetInr === undefined ||
  item.minimumBudgetInr <= item.maximumBudgetInr;
const rangeError = {
  path: ["minimumBudgetInr"],
  message: "Minimum budget cannot exceed maximum budget.",
};
const applicable = <T extends Preferences>(item: T): T => ({
  ...item,
  preferredBhks: isResidential(item.propertyType) ? item.preferredBhks : [],
  furnishingPreference: canFurnish(item.propertyType)
    ? item.furnishingPreference
    : undefined,
  minimumCarpetAreaSqft:
    item.propertyType === "PLOT" ? undefined : item.minimumCarpetAreaSqft,
  minimumLandAreaSqft:
    item.propertyType === "PLOT" ? item.minimumLandAreaSqft : undefined,
});
const identity = {
  id: z.uuid(),
  agencyId: z.uuid(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
};
export const requirementInput = preferences
  .refine(validRange, rangeError)
  .transform(applicable);
export const customerInput = z.object({
  customer: profile,
  requirement: requirementInput,
});
export const customerSchema = profile.extend({
  ...identity,
  archivedAt: z.iso.datetime().nullable(),
});
export const requirementSchema = preferences
  .extend({ ...identity, customerId: z.uuid(), isActive: z.boolean() })
  .refine(validRange, rangeError)
  .transform(applicable);
export type Customer = z.output<typeof customerSchema>;
export type Requirement = z.output<typeof requirementSchema>;
export type CustomerInput = z.input<typeof customerInput>;
export type CustomerRecord = {
  customer: Customer;
  requirement: Requirement | null;
};
