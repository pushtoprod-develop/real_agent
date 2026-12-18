import {
  availabilityLabels,
  furnishingLabels,
  propertyTypes,
  transactions,
} from "@/features/properties/constants";
import {
  demandTypes,
  leadSources,
  statuses,
  timelines,
} from "@/features/customers/schema";

export type ColumnKind =
  "text" | "number" | "phone" | "list" | "numbers" | "choice";
export type Column = {
  key: string;
  label: string;
  kind: ColumnKind;
  required?: boolean;
  choices?: Record<string, string>;
  /** Where the value goes for a customer row: the customer or its requirement. */
  target?: "customer" | "requirement";
  help: string;
};

export const propertyColumns: Column[] = [
  {
    key: "title",
    label: "Title",
    kind: "text",
    required: true,
    help: "Listing title, up to 120 characters.",
  },
  {
    key: "city",
    label: "City",
    kind: "text",
    required: true,
    help: "For example Pune.",
  },
  {
    key: "locality",
    label: "Locality",
    kind: "text",
    required: true,
    help: "For example Baner.",
  },
  {
    key: "transactionType",
    label: "Transaction Type",
    kind: "choice",
    required: true,
    choices: transactions,
    help: "Sale or Rent.",
  },
  {
    key: "propertyType",
    label: "Property Type",
    kind: "choice",
    required: true,
    choices: propertyTypes,
    help: "Flat, Villa, Independent house, Office, Shop, Plot or Warehouse.",
  },
  {
    key: "availability",
    label: "Availability",
    kind: "choice",
    choices: availabilityLabels,
    help: "Available, Reserved or Closed. Blank means Available.",
  },
  {
    key: "priceInr",
    label: "Price (INR)",
    kind: "number",
    required: true,
    help: "Whole rupees. Sale price, or monthly rent for Rent.",
  },
  {
    key: "bhk",
    label: "BHK",
    kind: "number",
    help: "Required for Flat, Villa and Independent house (1 to 20).",
  },
  {
    key: "carpetAreaSqft",
    label: "Carpet Area (sq ft)",
    kind: "number",
    help: "For every type except Plot.",
  },
  {
    key: "landAreaSqft",
    label: "Land Area (sq ft)",
    kind: "number",
    help: "For Plot only.",
  },
  {
    key: "furnishing",
    label: "Furnishing",
    kind: "choice",
    choices: furnishingLabels,
    help: "Furnished, Semi-furnished or Unfurnished. Not used for Plot and Warehouse.",
  },
  {
    key: "societyName",
    label: "Society Name",
    kind: "text",
    help: "Optional.",
  },
  {
    key: "address",
    label: "Address",
    kind: "text",
    help: "Optional, up to 400 characters.",
  },
  {
    key: "ownerName",
    label: "Owner Name",
    kind: "text",
    help: "Optional. Never shared in customer messages.",
  },
  {
    key: "ownerPhone",
    label: "Owner Phone",
    kind: "phone",
    help: "Optional. 10-digit Indian mobile or number with country code.",
  },
  { key: "description", label: "Description", kind: "text", help: "Optional." },
  {
    key: "internalNotes",
    label: "Internal Notes",
    kind: "text",
    help: "Optional. Never shared in customer messages.",
  },
];

export const customerColumns: Column[] = [
  {
    key: "name",
    label: "Name",
    kind: "text",
    required: true,
    target: "customer",
    help: "Customer name.",
  },
  {
    key: "phone",
    label: "Phone",
    kind: "phone",
    required: true,
    target: "customer",
    help: "10-digit Indian mobile or number with country code.",
  },
  {
    key: "email",
    label: "Email",
    kind: "text",
    target: "customer",
    help: "Optional.",
  },
  {
    key: "status",
    label: "Status",
    kind: "choice",
    choices: statuses,
    target: "customer",
    help: "New enquiry, Contacted, Interested, Closed or Lost. Blank means New enquiry.",
  },
  {
    key: "leadSource",
    label: "Lead Source",
    kind: "choice",
    choices: leadSources,
    target: "customer",
    help: "Referral, WhatsApp, Website, Property portal, Walk-in, Social media or Other.",
  },
  {
    key: "internalNotes",
    label: "Internal Notes",
    kind: "text",
    target: "customer",
    help: "Optional. Never shared in customer messages.",
  },
  {
    key: "transactionType",
    label: "Looking To",
    kind: "choice",
    required: true,
    choices: demandTypes,
    target: "requirement",
    help: "Buy or Rent.",
  },
  {
    key: "propertyType",
    label: "Property Type",
    kind: "choice",
    required: true,
    choices: propertyTypes,
    target: "requirement",
    help: "Flat, Villa, Independent house, Office, Shop, Plot or Warehouse.",
  },
  {
    key: "city",
    label: "City",
    kind: "text",
    required: true,
    target: "requirement",
    help: "Preferred city.",
  },
  {
    key: "preferredLocalities",
    label: "Preferred Localities",
    kind: "list",
    required: true,
    target: "requirement",
    help: "One or more localities separated by commas.",
  },
  {
    key: "preferredBhks",
    label: "Preferred BHKs",
    kind: "numbers",
    target: "requirement",
    help: "Numbers separated by commas, for example 2, 3. Residential types only.",
  },
  {
    key: "minimumBudgetInr",
    label: "Minimum Budget (INR)",
    kind: "number",
    target: "requirement",
    help: "Optional, whole rupees.",
  },
  {
    key: "maximumBudgetInr",
    label: "Maximum Budget (INR)",
    kind: "number",
    required: true,
    target: "requirement",
    help: "Whole rupees. Monthly rent for Rent.",
  },
  {
    key: "minimumCarpetAreaSqft",
    label: "Minimum Carpet Area (sq ft)",
    kind: "number",
    target: "requirement",
    help: "Optional. Not used for Plot.",
  },
  {
    key: "minimumLandAreaSqft",
    label: "Minimum Land Area (sq ft)",
    kind: "number",
    target: "requirement",
    help: "Optional. Plot only.",
  },
  {
    key: "furnishingPreference",
    label: "Furnishing Preference",
    kind: "choice",
    choices: furnishingLabels,
    target: "requirement",
    help: "Furnished, Semi-furnished or Unfurnished.",
  },
  {
    key: "purchaseTimeline",
    label: "Timeline",
    kind: "choice",
    choices: timelines,
    target: "requirement",
    help: "Immediate, Within one month, One to three months, Three to six months or Exploring.",
  },
  {
    key: "additionalPreferences",
    label: "Additional Preferences",
    kind: "text",
    target: "requirement",
    help: "Optional.",
  },
];
