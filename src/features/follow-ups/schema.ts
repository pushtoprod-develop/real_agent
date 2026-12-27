import { z } from "zod";

export const clockTime = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time.");

export const followUpInput = z.object({
  dueDate: z.iso.date("Choose a date."),
  dueTime: clockTime.nullable(),
  note: z.string().trim().max(500, "Keep the note under 500 characters."),
  assigneeId: z.uuid().nullable(),
});
export const followUpResult = z
  .string()
  .trim()
  .min(1, "Record what happened.")
  .max(1000, "Keep the result under 1,000 characters.");

export const followUpSchema = followUpInput.extend({
  id: z.uuid(),
  customerId: z.uuid(),
  completedAt: z.string().nullable(),
  completedBy: z.uuid().nullable(),
  result: z.string().nullable(),
});

export type FollowUpInput = z.input<typeof followUpInput>;
export type FollowUp = z.output<typeof followUpSchema>;
