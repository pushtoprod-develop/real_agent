import type { PropertyInput } from "./schema";

export function exactRupees(price: number) {
  return Number.isSafeInteger(price) && price > 0
    ? `₹${price.toLocaleString("en-IN")}`
    : "—";
}

export function formatPrice(
  price: number,
  transaction: PropertyInput["transactionType"],
) {
  const exact = exactRupees(price);
  if (exact === "—") return exact;
  if (transaction === "RENT") return `${exact}/month`;
  if (price < 100_000) return exact;
  const crore = price >= 10_000_000;
  const amount = (price / (crore ? 10_000_000 : 100_000)).toLocaleString(
    "en-IN",
    { maximumFractionDigits: 2 },
  );
  return `₹${amount} ${crore ? "Cr" : "Lakh"}`;
}

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
