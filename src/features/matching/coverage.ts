import type { CustomerRecord } from "@/features/customers/schema";
import type { Property } from "@/features/properties/schema";
import { matchProperties } from "./engine";

export function customerMatches(
  records: readonly CustomerRecord[],
  properties: readonly Property[],
) {
  return new Map(
    records.map(({ customer, requirement }) => {
      const { status, summary } = matchProperties(
        properties,
        requirement,
        customer,
      );
      const strong = summary.exactMatches + summary.strongMatches;
      const group =
        status !== "ready"
          ? "NO_REQUIREMENT"
          : strong
            ? "STRONG"
            : summary.totalEligible
              ? "OTHER"
              : "NONE";
      return [customer.id, { summary, group }] as const;
    }),
  );
}
export type MatchGroup = "STRONG" | "OTHER" | "NONE" | "NO_REQUIREMENT";
export const matchGroups: Record<MatchGroup, string> = {
  STRONG: "Has exact or strong matches",
  OTHER: "Only partial or low matches",
  NONE: "No eligible properties",
  NO_REQUIREMENT: "No active requirement",
};
