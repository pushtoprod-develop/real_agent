import {
  DEMO_AGENCY_ID,
  canFurnish,
  isResidential,
  propertyTypes,
} from "@/features/properties/constants";
import type { Property } from "@/features/properties/schema";

export const locations = [
  "Wakad",
  "Baner",
  "Balewadi",
  "Hinjawadi",
  "Kharadi",
  "Hadapsar",
  "Pimple Saudagar",
];
const projects = [
  "Cedar Court",
  "Orchid Terraces",
  "Maple Grove",
  "Riverstone",
  "Juniper House",
  "Silver Oak",
];

export const demoPropertyId = (index: number) =>
  `589b9d89-246a-4aef-b4f4-${String(index + 1).padStart(12, "0")}`;

const types = Object.keys(propertyTypes) as (keyof typeof propertyTypes)[];
export const seedProperties: Property[] = Array.from(
  { length: 34 },
  (_, index) => {
    const propertyType = types[index % types.length];
    const societyName = projects[index % projects.length];
    const transactionType = index % 3 === 0 ? "RENT" : "SALE";
    const createdAt = new Date(Date.UTC(2026, 10, 30 - index)).toISOString();
    const archivedAt = index >= 30 ? "2026-12-01T09:00:00.000Z" : null;
    return {
      id: demoPropertyId(index),
      agencyId: DEMO_AGENCY_ID,
      title: `${societyName} · ${101 + index}`,
      societyName,
      propertyType,
      transactionType,
      city: "Pune",
      locality: locations[index % locations.length],
      availability:
        index % 7 === 5 ? "RESERVED" : index % 7 === 6 ? "CLOSED" : "AVAILABLE",
      bhk: isResidential(propertyType) ? 1 + (index % 4) : undefined,
      furnishing: canFurnish(propertyType)
        ? (["FURNISHED", "SEMI_FURNISHED", "UNFURNISHED"] as const)[index % 3]
        : undefined,
      carpetAreaSqft: propertyType === "PLOT" ? undefined : 680 + index * 45,
      landAreaSqft: propertyType === "PLOT" ? 1800 + index * 70 : undefined,
      priceInr:
        transactionType === "RENT"
          ? 24_000 + index * 500
          : 6_500_000 + index * 225_000,
      ownerName: ["Mira Kale", "Amol Bendre", "Saira Gokhale"][index % 3],
      ownerPhone: `+1202555010${index % 10}`,
      address: undefined,
      internalNotes: undefined,

      description: `Fictional ${propertyTypes[propertyType].toLowerCase()} listing in ${locations[index % locations.length]}, Pune.`,
      createdAt,
      updatedAt: archivedAt ?? createdAt,
      archivedAt,
    };
  },
);
