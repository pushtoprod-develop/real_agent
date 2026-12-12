import { normalise } from "@/lib/normalise";
import { canFurnish, isResidential } from "@/features/properties/constants";
import type { Property } from "@/features/properties/schema";
import {
  requirementSchema,
  type Customer,
  type Requirement,
} from "@/features/customers/schema";

export const weights = {
  LOCALITY: 35,
  BUDGET: 30,
  BHK: 20,
  AREA: 10,
  FURNISHING: 5,
} as const;
export type Criterion = keyof typeof weights;
export type MatchingConfig = Readonly<Record<Criterion, number>>;
export type Classification = "EXACT" | "STRONG" | "PARTIAL" | "LOW";
export const classificationLabels: Record<Classification, string> = {
  EXACT: "Exact match",
  STRONG: "Strong match",
  PARTIAL: "Partial match",
  LOW: "Low match",
};
export const criterionLabels: Record<Criterion, string> = {
  LOCALITY: "Locality",
  BUDGET: "Budget",
  BHK: "BHK",
  AREA: "Area",
  FURNISHING: "Furnishing",
};
export type CriterionScore = {
  criterion: Criterion;
  applicable: boolean;
  weight: number;
  earnedWeight: number;
  fullyMatched: boolean;
  explanation: string;
};
export type PropertyMatch = {
  property: Property;
  rawScore: number;
  score: number;
  classification: Classification;
  criteria: CriterionScore[];
  matchedCriteria: Criterion[];
  unmatchedCriteria: Criterion[];
};
export type MatchingContext = Pick<Customer, "id" | "agencyId" | "archivedAt">;
export type MatchingSummary = {
  totalEligible: number;
  exactMatches: number;
  strongMatches: number;
  partialMatches: number;
  lowMatches: number;
};
export type MatchingResponse = {
  results: PropertyMatch[];
  summary: MatchingSummary;
  status:
    | "ready"
    | "no-requirement"
    | "invalid-requirement"
    | "archived-customer"
    | "invalid-config";
};
const criteria = Object.keys(weights) as Criterion[];
const blank = (): MatchingSummary => ({
  totalEligible: 0,
  exactMatches: 0,
  strongMatches: 0,
  partialMatches: 0,
  lowMatches: 0,
});
const empty = (status: MatchingResponse["status"]): MatchingResponse => ({
  status,
  results: [],
  summary: blank(),
});

function isEligible(property: Property, r: Requirement, city: string) {
  return (
    property.agencyId === r.agencyId &&
    !property.archivedAt &&
    property.availability === "AVAILABLE" &&
    property.transactionType ===
      (r.transactionType === "BUY" ? "SALE" : "RENT") &&
    property.propertyType === r.propertyType &&
    normalise(property.city) === city &&
    Number.isSafeInteger(property.priceInr) &&
    property.priceInr > 0 &&
    property.priceInr <= r.maximumBudgetInr
  );
}

function classify(raw: number, exact: boolean): Classification {
  if (exact) return "EXACT";
  if (raw >= 80) return "STRONG";
  return raw >= 50 ? "PARTIAL" : "LOW";
}

function scoreProperty(
  property: Property,
  r: Requirement,
  applicable: Set<Criterion>,
  minimumArea: number | undefined,
  locations: Set<string>,
  config: MatchingConfig,
  totalWeight: number,
): PropertyMatch {
  function score(
    criterion: Criterion,
    fraction: number,
    explanation: string,
  ): CriterionScore {
    const active = applicable.has(criterion);
    return {
      criterion,
      applicable: active,
      weight: active ? config[criterion] : 0,
      earnedWeight: active ? config[criterion] * fraction : 0,
      fullyMatched: active && fraction === 1,
      explanation: active
        ? explanation
        : "Preference not specified or not applicable.",
    };
  }
  const sameLocality = locations.has(normalise(property.locality));
  const budgetFraction =
    r.minimumBudgetInr === undefined
      ? 1
      : Math.min(property.priceInr / r.minimumBudgetInr, 1);
  const bhkMatch =
    property.bhk !== undefined && r.preferredBhks.includes(property.bhk);
  const value =
    r.propertyType === "PLOT" ? property.landAreaSqft : property.carpetAreaSqft;
  const areaKnown = value !== undefined && Number.isFinite(value) && value > 0;
  const areaFraction =
    minimumArea && areaKnown ? Math.min(value / minimumArea, 1) : 0;
  const furnishingMatch =
    property.furnishing !== undefined &&
    property.furnishing === r.furnishingPreference;
  const scores = [
    score(
      "LOCALITY",
      +sameLocality,
      sameLocality
        ? "Preferred locality matched."
        : "Outside the preferred localities.",
    ),
    score(
      "BUDGET",
      budgetFraction,
      budgetFraction === 1
        ? "Within the preferred budget."
        : "Price is below the preferred budget range.",
    ),
    score(
      "BHK",
      +bhkMatch,
      bhkMatch
        ? "BHK preference matched."
        : property.bhk === undefined
          ? "BHK configuration is unknown."
          : "BHK differs from the preferred configurations.",
    ),
    score(
      "AREA",
      areaFraction,
      !areaKnown
        ? "Property area is unknown."
        : areaFraction === 1
          ? "Minimum area is met."
          : "Property area is smaller than preferred.",
    ),
    score(
      "FURNISHING",
      +furnishingMatch,
      furnishingMatch
        ? "Furnishing preference matched."
        : property.furnishing === undefined
          ? "Furnishing status is unknown."
          : "Furnishing differs from the preference.",
    ),
  ];
  const exact = scores.every((item) => !item.applicable || item.fullyMatched);
  const earned = scores.reduce((sum, item) => sum + item.earnedWeight, 0);
  const rawScore = exact
    ? 100
    : Math.min(100, Math.max(0, (earned / totalWeight) * 100));
  return {
    property,
    rawScore,
    score: exact ? 100 : Math.min(99, Math.round(rawScore)),
    classification: classify(rawScore, exact),
    criteria: scores,
    matchedCriteria: scores
      .filter((item) => item.fullyMatched)
      .map((item) => item.criterion),
    unmatchedCriteria: scores
      .filter((item) => item.applicable && !item.fullyMatched)
      .map((item) => item.criterion),
  };
}

export function matchProperties(
  properties: readonly Property[],
  requirement: Requirement | null | undefined,
  customer: MatchingContext,
  config: MatchingConfig = weights,
): MatchingResponse {
  if (customer.archivedAt) return empty("archived-customer");
  if (!requirement) return empty("no-requirement");
  const parsed = requirementSchema.safeParse(requirement);
  if (
    !parsed.success ||
    parsed.data.agencyId !== customer.agencyId ||
    parsed.data.customerId !== customer.id
  )
    return empty("invalid-requirement");
  const r = parsed.data;
  if (!r.isActive) return empty("no-requirement");
  if (criteria.some((key) => !Number.isFinite(config[key]) || config[key] < 0))
    return empty("invalid-config");

  const applicable = new Set<Criterion>(["LOCALITY", "BUDGET"]);
  const minimumArea =
    r.propertyType === "PLOT" ? r.minimumLandAreaSqft : r.minimumCarpetAreaSqft;
  if (isResidential(r.propertyType) && r.preferredBhks.length)
    applicable.add("BHK");
  if (minimumArea !== undefined) applicable.add("AREA");
  if (canFurnish(r.propertyType) && r.furnishingPreference)
    applicable.add("FURNISHING");
  const totalWeight = [...applicable].reduce(
    (sum, key) => sum + config[key],
    0,
  );
  if (!Number.isFinite(totalWeight) || totalWeight <= 0)
    return empty("invalid-config");

  const city = normalise(r.city);
  const locations = new Set(r.preferredLocalities.map(normalise));
  const results = properties
    .filter((property) => isEligible(property, r, city))
    .map((property) =>
      scoreProperty(
        property,
        r,
        applicable,
        minimumArea,
        locations,
        config,
        totalWeight,
      ),
    )
    .sort(
      (a, b) =>
        Number(b.classification === "EXACT") -
          Number(a.classification === "EXACT") ||
        b.rawScore - a.rawScore ||
        a.property.priceInr - b.property.priceInr ||
        a.property.id.localeCompare(b.property.id),
    );
  const summary = blank();
  summary.totalEligible = results.length;
  for (const result of results) {
    switch (result.classification) {
      case "EXACT":
        summary.exactMatches++;
        break;
      case "STRONG":
        summary.strongMatches++;
        break;
      case "PARTIAL":
        summary.partialMatches++;
        break;
      case "LOW":
        summary.lowMatches++;
    }
  }
  return { results, summary, status: "ready" };
}
