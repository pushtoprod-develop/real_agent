import type { Visit } from "./schema";

const minutes = (time: string) => {
  const [hours, rest] = time.split(":").map(Number);
  return hours * 60 + rest;
};

/** A visit is assumed to take about an hour. */
export const VISIT_MINUTES = 60;

/** Scheduled visits of the same agent that overlap the proposed slot. */
export function clashes(
  visits: readonly Visit[],
  slot: { date: string; time: string; agentId: string | null },
  ignore?: string,
) {
  if (!slot.date || !slot.time || !slot.agentId) return [];
  return visits.filter(
    (visit) =>
      visit.id !== ignore &&
      visit.outcome === null &&
      visit.agentId === slot.agentId &&
      visit.date === slot.date &&
      Math.abs(minutes(visit.time) - minutes(slot.time)) < VISIT_MINUTES,
  );
}

/** Past means recorded, or scheduled for a day that has gone. */
export const isPast = (visit: Visit, today: string) =>
  visit.outcome !== null || visit.date < today;
