import { propertyStatistics } from "@/features/properties/query";
import type { Property } from "@/features/properties/schema";
import type { CustomerRecord } from "@/features/customers/schema";
import { customerStatistics } from "@/features/customers/repository";
import { customerMatches } from "@/features/matching/coverage";

export function getOverview(properties: Property[], records: CustomerRecord[]) {
  const active = records.filter(({ customer }) => !customer.archivedAt);
  const groups = [...customerMatches(active, properties).values()];
  return {
    ...propertyStatistics(properties),
    ...customerStatistics(records),
    strong: groups.filter((item) => item.group === "STRONG").length,
    other: groups.filter((item) => item.group === "OTHER").length,
    none: groups.filter((item) => item.group === "NONE").length,
    noRequirement: groups.filter((item) => item.group === "NO_REQUIREMENT")
      .length,
  };
}
