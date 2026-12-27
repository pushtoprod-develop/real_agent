import { z } from "zod";
import { visitSchema, type Visit } from "./schema";

export const VISIT_KEY = "propvia:visits:v1";
export const visitEvent = "propvia:visit-change";
const stored = z.object({
  version: z.literal(1),
  visits: z.array(visitSchema),
});

export function readDemoVisits(): Visit[] {
  const raw = localStorage.getItem(VISIT_KEY);
  return raw === null ? [] : stored.parse(JSON.parse(raw)).visits;
}
export function writeDemoVisits(visits: Visit[]) {
  localStorage.setItem(VISIT_KEY, JSON.stringify({ version: 1, visits }));
  window.dispatchEvent(new Event(visitEvent));
}
/** The demo equivalent of the database's "on delete cascade". */
export const removeDemoVisits = (customerId: string) =>
  writeDemoVisits(
    readDemoVisits().filter((item) => item.customerId !== customerId),
  );
