export const TRIAL_DAYS = 7;
export const GRACE_DAYS = 3;
export const FOUNDING_CAP = 10;
export const FOUNDING_MONTHS = 12;
export const BILLING_CURRENCY = "INR";

export type Interval = "monthly" | "annual";
export type PlanCode = "FOUNDING" | "PROFESSIONAL" | "AGENCY";
export type FeatureKey =
  | "PROPERTY_INVENTORY"
  | "CUSTOMER_MANAGEMENT"
  | "PROPERTY_MATCHING"
  | "PROPERTY_SHORTLISTING"
  | "WHATSAPP_SHARING"
  | "PROPERTY_IMAGES"
  | "DATA_EXPORT"
  | "TEAM_MANAGEMENT"
  | "CUSTOMER_ASSIGNMENT"
  | "BUSINESS_REPORTS"
  | "CUSTOM_BRANDING"
  | "PUBLIC_PROPERTY_CATALOGUE";

export const coreFeatures = {
  PROPERTY_INVENTORY: "Property inventory",
  CUSTOMER_MANAGEMENT: "Customer requirements",
  PROPERTY_MATCHING: "Property matching",
  PROPERTY_SHORTLISTING: "Property shortlisting",
  WHATSAPP_SHARING: "WhatsApp message preparation",
} satisfies Partial<Record<FeatureKey, string>>;

type Plan = {
  name: string;
  availability: "invitation" | "public" | "coming-soon";
  prices: Partial<Record<Interval, number>>;
  agentLimit: number;
  enabledFeatures: readonly FeatureKey[];
};

const implementedFeatures = Object.keys(
  coreFeatures,
) as (keyof typeof coreFeatures)[];

/** Public catalogue defaults in paise. A future agreement stores its own price snapshot. */
export const plans: Readonly<Record<PlanCode, Plan>> = {
  FOUNDING: {
    name: "Founding Customer",
    availability: "invitation",
    prices: { monthly: 29_900 },
    agentLimit: 1,
    enabledFeatures: implementedFeatures,
  },
  PROFESSIONAL: {
    name: "Professional",
    availability: "public",
    prices: { monthly: 59_900, annual: 599_900 },
    agentLimit: 1,
    enabledFeatures: implementedFeatures,
  },
  AGENCY: {
    name: "Agency",
    availability: "coming-soon",
    prices: { monthly: 149_900 },
    agentLimit: 5,
    enabledFeatures: [],
  },
};

export function formatPaise(amountMinor: number) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    throw new RangeError("Expected a non-negative integer amount in paise.");
  }
  const paise = BigInt(amountMinor);
  const wholeRupees = (paise / 100n).toLocaleString("en-IN");
  const fraction = paise % 100n;
  return `₹${wholeRupees}${fraction ? `.${fraction.toString().padStart(2, "0")}` : ""}`;
}

export function professionalSavings() {
  const { monthly, annual } = plans.PROFESSIONAL.prices;
  if (monthly === undefined || annual === undefined) return null;
  const monthlyBilledForYear = monthly * 12;
  return {
    monthlyBilledForYear,
    annual,
    savings: monthlyBilledForYear - annual,
  };
}
