import { panel } from "@/features/properties/components/property-ui";
import type { MatchingSummary } from "../engine";

export function MatchTotals({ summary: s }: { summary: MatchingSummary }) {
  return (
    <dl
      aria-label="Match totals"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
    >
      {[
        ["Eligible properties", s.totalEligible],
        ["Exact matches", s.exactMatches],
        ["Strong matches", s.strongMatches],
        ["Partial matches", s.partialMatches],
        ["Low matches", s.lowMatches],
      ].map(([label, value]) => (
        <div key={label} className={`${panel} p-4`}>
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-2xl font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
