import { z } from "zod";
import { clockTime } from "@/features/follow-ups/schema";

export const outcomes = {
  INTERESTED: "Interested",
  NOT_INTERESTED: "Not interested",
  NO_SHOW: "Did not come",
  RESCHEDULED: "Rescheduled",
  CANCELLED: "Cancelled",
} as const;
export type Outcome = keyof typeof outcomes;
const outcomeKeys = Object.keys(outcomes) as [Outcome, ...Outcome[]];

export const slotInput = z.object({
  date: z.iso.date("Choose a date."),
  time: clockTime,
  agentId: z.uuid().nullable(),
});
export const bookingInput = slotInput.extend({
  customerId: z.uuid(),
  propertyId: z.uuid("Choose a property."),
});
export const outcomeInput = z
  .object({
    outcome: z.enum(outcomeKeys, "Choose an outcome."),
    note: z.string().trim().max(1000, "Keep the note under 1,000 characters."),
    next: slotInput.nullable(),
  })
  .refine(
    (value) => value.outcome !== "RESCHEDULED" || value.next,
    "Choose the new date and time.",
  );

export const visitSchema = bookingInput.extend({
  id: z.uuid(),
  outcome: z.enum(outcomeKeys).nullable(),
  outcomeNote: z.string(),
});

export type BookingInput = z.input<typeof bookingInput>;
export type OutcomeInput = z.input<typeof outcomeInput>;
export type Visit = z.output<typeof visitSchema>;
