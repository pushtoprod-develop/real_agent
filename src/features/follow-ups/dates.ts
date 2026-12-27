// Follow-ups and visits are calendar dates in India. "Today" must be the same on
// every device, whatever time zone it is set to.
const indiaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in India as YYYY-MM-DD. */
export const todayInIndia = (now: Date = new Date()) => indiaDate.format(now);

const calendar = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "10:30" or "14:05" as "10:30 am" / "2:05 pm". */
export function formatClock(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
}

export const formatDay = (date: string) =>
  calendar.format(new Date(`${date}T00:00:00Z`));

export const formatDue = (date: string, time?: string | null) =>
  time ? `${formatDay(date)}, ${formatClock(time)}` : formatDay(date);

export type Due = "overdue" | "today" | "upcoming";
export const dueGroup = (date: string, today: string): Due =>
  date < today ? "overdue" : date === today ? "today" : "upcoming";

/** Sorts by date then time; untimed entries come first on their day. */
export const bySchedule = (
  a: { date: string; time: string | null },
  b: { date: string; time: string | null },
) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "");
