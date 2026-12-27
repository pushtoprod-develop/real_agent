import type { Property } from "@/features/properties/schema";
import { formatClock, formatDay } from "@/features/follow-ups/dates";

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * The customer-facing confirmation. Only these property fields may appear: never
 * the owner, internal notes, society or address.
 */
export function visitMessage({
  customerName,
  property,
  date,
  time,
  agent,
  agency,
}: {
  customerName: string;
  property: Pick<Property, "title" | "locality" | "city">;
  date: string;
  time: string;
  agent: string;
  agency: string;
}) {
  // A member without a display name is listed by email; do not send that.
  const signer = agent.includes("@") ? "" : oneLine(agent);
  return [
    `Hi ${oneLine(customerName)},`,
    "This is to confirm your site visit.",
    [
      `Property: ${oneLine(property.title)}`,
      `Area: ${oneLine(property.locality)}, ${oneLine(property.city)}`,
      `Date: ${formatDay(date)}`,
      `Time: ${formatClock(time)}`,
    ].join("\n"),
    "Please reply to confirm, or let me know if you need another time.",
    ["Regards,", signer, oneLine(agency)].filter(Boolean).join("\n"),
  ].join("\n\n");
}
