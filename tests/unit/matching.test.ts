import { expect, test } from "vitest";
import { seedCustomers, seedRequirements } from "../fixtures/customers";
import { seedProperties } from "../fixtures/properties";
import { matchProperties, weights } from "@/features/matching/engine";
import type { Requirement } from "@/features/customers/schema";
import type { Property } from "@/features/properties/schema";
import { reconcileShortlist } from "@/features/matching/shortlist";
import {
  shareableProperty,
  whatsappLink,
  whatsappMessage,
} from "@/features/matching/whatsapp";

const customer = seedCustomers[0];
const requirement: Requirement = {
  ...seedRequirements[0],
  transactionType: "BUY",
  propertyType: "FLAT",
  city: " pune ",
  preferredLocalities: ["Wakad", "  Baner  "],
  preferredBhks: [2, 3],
  minimumBudgetInr: undefined,
  maximumBudgetInr: 8_500_000,
  minimumCarpetAreaSqft: 850,
  furnishingPreference: undefined,
};
const property: Property = {
  ...seedProperties[0],
  transactionType: "SALE",
  propertyType: "FLAT",
  availability: "AVAILABLE",
  archivedAt: null,
  city: "PUNE",
  locality: " BANER ",
  bhk: 2,
  priceInr: 7_800_000,
  carpetAreaSqft: 900,
};

test("normalises Buy to Sale and enforces every mandatory property gate, including an inclusive ceiling", () => {
  expect(
    matchProperties(
      [{ ...property, priceInr: 8_500_000 }],
      requirement,
      customer,
    ).summary.totalEligible,
  ).toBe(1);
  for (const fields of [
    { agencyId: "invalid" },
    { archivedAt: property.updatedAt },
    { availability: "RESERVED" },
    { availability: "CLOSED" },
    { transactionType: "RENT" },
    { propertyType: "VILLA" },
    { city: "Mumbai" },
    { priceInr: 8_500_001 },
  ] as Partial<Property>[]) {
    expect(
      matchProperties([{ ...property, ...fields }], requirement, customer)
        .results,
    ).toEqual([]);
  }
  const rent = {
    ...property,
    transactionType: "RENT" as const,
    priceInr: 24_999,
  };
  expect(
    matchProperties(
      [property, rent],
      { ...requirement, transactionType: "RENT", maximumBudgetInr: 25_000 },
      customer,
    ).results.map((result) => result.property),
  ).toEqual([rent]);
  expect(matchProperties([], requirement, customer)).toMatchObject({
    status: "ready",
    summary: { totalEligible: 0 },
  });
});

test("rejects archived customers, inactive or invalid requirements and ownership mismatches", () => {
  expect(
    matchProperties([property], requirement, {
      ...customer,
      archivedAt: customer.updatedAt,
    }).status,
  ).toBe("archived-customer");
  expect(
    matchProperties([property], { ...requirement, isActive: false }, customer)
      .status,
  ).toBe("no-requirement");
  expect(matchProperties([property], null, customer).status).toBe(
    "no-requirement",
  );
  for (const fields of [
    { customerId: seedCustomers[1].id },
    { agencyId: seedCustomers[1].id },
    { maximumBudgetInr: 0 },
    { preferredLocalities: [] },
  ]) {
    expect(
      matchProperties([property], { ...requirement, ...fields }, customer),
    ).toMatchObject({ status: "invalid-requirement", results: [] });
  }
});

test("normalises optional criteria and classifies exact, proportional area and locality mismatch", () => {
  const exact = matchProperties(
    [{ ...property, bhk: 3 }],
    requirement,
    customer,
  ).results[0];
  expect(exact).toMatchObject({
    score: 100,
    classification: "EXACT",
    matchedCriteria: ["LOCALITY", "BUDGET", "BHK", "AREA"],
  });
  expect(exact.criteria.reduce((sum, item) => sum + item.weight, 0)).toBe(95);
  expect(
    exact.criteria.find((item) => item.criterion === "FURNISHING"),
  ).toMatchObject({ applicable: false, weight: 0 });
  const area = matchProperties(
    [{ ...property, carpetAreaSqft: 765 }],
    requirement,
    customer,
  ).results[0];
  expect(area).toMatchObject({
    score: 99,
    classification: "STRONG",
    unmatchedCriteria: ["AREA"],
  });
  expect(area.criteria.find((item) => item.criterion === "AREA")).toMatchObject(
    {
      earnedWeight: 9,
      explanation: "Property area is smaller than preferred.",
    },
  );
  const location = matchProperties(
    [{ ...property, locality: "Baner Extension" }],
    requirement,
    customer,
  ).results[0];
  expect(location).toMatchObject({ score: 63, classification: "PARTIAL" });
  expect(location.criteria[0].explanation).toBe(
    "Outside the preferred localities.",
  );
});

test("scores cheaper-than-preferred budgets proportionally and explains unknown values", () => {
  const prefs = {
    ...requirement,
    minimumBudgetInr: 8_000_000,
    furnishingPreference: "FURNISHED" as const,
  };
  const low = matchProperties(
    [
      {
        ...property,
        locality: "Kharadi",
        priceInr: 4_000_000,
        bhk: undefined,
        carpetAreaSqft: undefined,
        furnishing: undefined,
      },
    ],
    prefs,
    customer,
  ).results[0];
  expect(low).toMatchObject({ score: 15, classification: "LOW" });
  expect(low.criteria.map((item) => item.explanation)).toEqual([
    "Outside the preferred localities.",
    "Price is below the preferred budget range.",
    "BHK configuration is unknown.",
    "Property area is unknown.",
    "Furnishing status is unknown.",
  ]);
  const mismatched = matchProperties(
    [{ ...property, priceInr: 8_000_000, furnishing: "UNFURNISHED" }],
    prefs,
    customer,
  ).results[0];
  expect(mismatched).toMatchObject({ score: 95, classification: "STRONG" });
  const exact = matchProperties(
    [{ ...property, priceInr: 8_000_000, furnishing: "FURNISHED" }],
    prefs,
    customer,
  ).results[0];
  expect(exact.score).toBe(100);
});

test("compares plot land area only and rejects invalid or zero applicable weights", () => {
  const plot = {
    ...property,
    propertyType: "PLOT" as const,
    carpetAreaSqft: 2000,
    landAreaSqft: 400,
  };
  const plotPrefs = {
    ...requirement,
    propertyType: "PLOT" as const,
    minimumLandAreaSqft: 800,
    furnishingPreference: "FURNISHED" as const,
  };
  const result = matchProperties([plot], plotPrefs, customer).results[0];
  expect(
    result.criteria.find((item) => item.criterion === "AREA"),
  ).toMatchObject({ earnedWeight: 5 });
  expect(
    result.criteria.find((item) => item.criterion === "BHK")?.applicable,
  ).toBe(false);
  expect(
    result.criteria.find((item) => item.criterion === "FURNISHING")?.applicable,
  ).toBe(false);
  for (const config of [
    { ...weights, AREA: -1 },
    { ...weights, AREA: Infinity },
    { ...weights, LOCALITY: 0, BUDGET: 0, AREA: 0 },
  ]) {
    expect(matchProperties([plot], plotPrefs, customer, config).status).toBe(
      "invalid-config",
    );
  }
});

test("uses exact class and raw thresholds despite rounded display values", () => {
  const noOptional = {
    ...requirement,
    preferredBhks: [],
    minimumCarpetAreaSqft: undefined,
  };
  const away = { ...property, locality: "elsewhere" };
  for (const [budget, expected] of [
    [80, "STRONG"],
    [79.9, "PARTIAL"],
    [50, "PARTIAL"],
    [49.99, "LOW"],
    [0, "LOW"],
  ] as const) {
    const match = matchProperties([away], noOptional, customer, {
      ...weights,
      LOCALITY: 100 - budget,
      BUDGET: budget,
    }).results[0];
    expect(match.classification).toBe(expected);
    expect(match.score).toBeGreaterThanOrEqual(0);
    expect(match.score).toBeLessThanOrEqual(100);
  }
  const near = matchProperties(
    [{ ...property, carpetAreaSqft: 849.99 }],
    requirement,
    customer,
  ).results[0];
  expect(near.rawScore).toBeGreaterThan(99.9);
  expect(near).toMatchObject({ classification: "STRONG", score: 99 });
});

test("ranks by exactness, raw score, price and stable id without mutating inputs", () => {
  const create = (index: number, priceInr: number, carpetAreaSqft: number) =>
    Object.freeze({
      ...property,
      id: seedProperties[index].id,
      priceInr,
      carpetAreaSqft,
    });
  const input = Object.freeze([
    create(4, 7_800_000, 849),
    create(3, 7_500_000, 848),
    create(2, 7_900_000, 900),
    create(0, 7_800_000, 849),
    create(1, 7_700_000, 849),
  ]);
  const result = matchProperties(
    input,
    Object.freeze(requirement),
    customer,
  ).results;
  expect(result.map((item) => item.property.id)).toEqual(
    [2, 1, 0, 4, 3].map((index) => seedProperties[index].id),
  );
  expect(result[1].score).toBe(result[4].score);
  expect(
    matchProperties([...input].reverse(), requirement, customer).results,
  ).toEqual(result);
});

test("reconciles shortlisted ids when archive, availability or price changes", () => {
  const input = [
    property,
    ...seedProperties.slice(1, 4).map((item) => ({ ...property, id: item.id })),
  ];
  const ids = new Set(input.map((item) => item.id));
  const changed: Property[] = [
    { ...input[0], archivedAt: property.updatedAt },
    { ...input[1], availability: "RESERVED" },
    { ...input[2], priceInr: 9_000_000 },
    input[3],
  ];
  const result = reconcileShortlist(
    ids,
    matchProperties(changed, requirement, customer).results,
  );
  expect([...result.retained]).toEqual([input[3].id]);
  expect(result.removed).toBe(3);
  expect(ids.size).toBe(4);
});

test("WhatsApp formats approved fields, omits private or irrelevant values and validates link recipients", () => {
  const sensitive = {
    ...property,
    ownerName: "PRIVATE NAME",
    ownerPhone: "PRIVATE PHONE",
    address: "PRIVATE ADDRESS",
    internalNotes: "PRIVATE NOTES",
  };
  const message = whatsappMessage("Asha & Co", [
    shareableProperty(sensitive),
    shareableProperty({
      ...property,
      propertyType: "PLOT",
      bhk: undefined,
      landAreaSqft: 1500,
      transactionType: "RENT",
      priceInr: 25_000,
    }),
  ]);
  expect(message).toContain("Configuration: 2 BHK");
  expect(message.match(/Configuration:/g)).toHaveLength(1);
  expect(message).toContain("Land area: 1,500 sq ft");
  expect(message).toContain("₹78 Lakh");
  expect(message).toContain("₹25,000/month");
  expect(message).not.toContain("PRIVATE");
  expect(message).not.toContain(property.agencyId);
  expect(message).not.toContain("https://");
  const delivery = whatsappLink(message, "(98765) 43210");
  expect(delivery).toMatchObject({ targeted: true, tooLong: false });
  const url = new URL(delivery.href!);
  expect(url.pathname).toBe("/919876543210");
  expect(url.searchParams.get("text")).toBe(message);
  for (const [phone, seeded] of [
    ["123", false],
    ["+12025550101", false],
    ["9876543210", true],
  ] as const) {
    const link = whatsappLink(message, phone, seeded);
    expect(link.targeted).toBe(false);
    expect(new URL(link.href!).pathname).toBe("/");
  }
  expect(whatsappLink("₹".repeat(1000), "9876543210")).toMatchObject({
    href: null,
    tooLong: true,
  });
  expect(whatsappLink("   ", "9876543210").href).toBeNull();
});
