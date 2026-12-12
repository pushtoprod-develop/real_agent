import { DEMO_AGENCY_ID } from "@/features/properties/constants";
import {
  customerSchema,
  requirementSchema,
  type Customer,
  type Requirement,
} from "@/features/customers/schema";
import { seedProperties, locations } from "./properties";

const names = [
  "Isha Desai",
  "Rohan Kulkarni",
  "Neha Shah",
  "Vikram Joshi",
  "Anaya Rao",
  "Farhan Khan",
  "Tara Patil",
  "Kabir Sethi",
  "Meera Pillai",
  "Riya Nair",
  "Aditya Sen",
  "Zoya Sheikh",
  "Dev Menon",
  "Sana Roy",
  "Nikhil Kapoor",
  "Anika Dalvi",
  "Kunal Apte",
  "Maya Suri",
];
const references = [
  7, 0, 1, 2, 3, 5, 4, 8, 9, 10, 11, 12, 14, 15, 16, 18, 19, 20,
];
const statuses = ["NEW", "CONTACTED", "INTERESTED", "CLOSED", "LOST"] as const;
const key = (index: number) => String(index + 1).padStart(12, "0");

export const seedCustomers: Customer[] = names.map((name, index) => {
  const createdAt = new Date(Date.UTC(2026, 11, 2 - index)).toISOString();
  const archivedAt = index >= 16 ? "2026-12-03T09:00:00.000Z" : null;
  return customerSchema.parse({
    id: `354aa61c-de22-4c74-a8e1-${key(index)}`,
    agencyId: DEMO_AGENCY_ID,
    name,
    phone: `+120255501${String(index).padStart(2, "0")}`,
    status: statuses[index % (index < 10 ? 3 : 5)],
    leadSource: index % 2 ? "REFERRAL" : "WALK_IN",
    createdAt,
    updatedAt: archivedAt ?? createdAt,
    archivedAt,
  });
});

export const seedRequirements: Requirement[] = seedCustomers.flatMap(
  (customer, index) => {
    if (index === 13) return [];
    const property = seedProperties[references[index]];
    return [
      requirementSchema.parse({
        id: `1492cd68-a418-4752-b1c5-${key(index)}`,
        customerId: customer.id,
        agencyId: customer.agencyId,
        transactionType: property.transactionType === "SALE" ? "BUY" : "RENT",
        propertyType: property.propertyType,
        city: property.city,
        preferredLocalities:
          index === 2
            ? ["Hadapsar"]
            : [property.locality, locations[(index + 2) % locations.length]],
        preferredBhks: property.bhk
          ? [property.bhk, property.bhk === 2 ? 3 : 2]
          : [],
        maximumBudgetInr: index === 12 ? 1 : property.priceInr,
        minimumCarpetAreaSqft: property.carpetAreaSqft,
        minimumLandAreaSqft: property.landAreaSqft,
        furnishingPreference: index % 2 === 0 ? property.furnishing : undefined,
        purchaseTimeline: "ONE_TO_THREE_MONTHS",
        isActive: index !== 14,
        createdAt: customer.createdAt,
        updatedAt: customer.createdAt,
      }),
    ];
  },
);
