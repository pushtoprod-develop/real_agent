import { z } from "zod";
import { followUpSchema, type FollowUp } from "./schema";

export const FOLLOW_UP_KEY = "propvia:follow-ups:v1";
export const followUpEvent = "propvia:follow-up-change";
const stored = z.object({
  version: z.literal(1),
  followUps: z.array(followUpSchema),
});

export function readDemoFollowUps(): FollowUp[] {
  const raw = localStorage.getItem(FOLLOW_UP_KEY);
  return raw === null ? [] : stored.parse(JSON.parse(raw)).followUps;
}
export function writeDemoFollowUps(followUps: FollowUp[]) {
  localStorage.setItem(
    FOLLOW_UP_KEY,
    JSON.stringify({ version: 1, followUps }),
  );
  window.dispatchEvent(new Event(followUpEvent));
}
/** The demo equivalent of the database's "on delete cascade". */
export const removeDemoFollowUps = (customerId: string) =>
  writeDemoFollowUps(
    readDemoFollowUps().filter((item) => item.customerId !== customerId),
  );
