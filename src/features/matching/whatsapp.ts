import { internationalPhone } from "@/features/customers/schema";
import { formatPrice } from "@/features/properties/format";
import { areaLabel, isResidential } from "@/features/properties/constants";
import type { Property } from "@/features/properties/schema";

export type ShareProperty = Pick<
  Property,
  | "title"
  | "city"
  | "locality"
  | "bhk"
  | "carpetAreaSqft"
  | "landAreaSqft"
  | "propertyType"
  | "priceInr"
  | "transactionType"
>;
export function shareableProperty({
  title,
  city,
  locality,
  bhk,
  carpetAreaSqft,
  landAreaSqft,
  propertyType,
  priceInr,
  transactionType,
}: Property): ShareProperty {
  return {
    title,
    city,
    locality,
    bhk,
    carpetAreaSqft,
    landAreaSqft,
    propertyType,
    priceInr,
    transactionType,
  };
}
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
export function whatsappMessage(
  name: string,
  properties: readonly ShareProperty[],
  signoff = { agent: "Aarav Mehta", agency: "Prime Properties" },
) {
  const listings = properties.map((property, index) => {
    const area =
      property.propertyType === "PLOT"
        ? property.landAreaSqft
        : property.carpetAreaSqft;
    return [
      `${index + 1}. ${oneLine(property.title)}`,
      `Location: ${oneLine(property.locality)}, ${oneLine(property.city)}`,
      isResidential(property.propertyType) &&
        property.bhk &&
        `Configuration: ${property.bhk} BHK`,
      area !== undefined &&
        `${areaLabel(property.propertyType)}: ${area.toLocaleString("en-IN")} sq ft`,
      `Price: ${formatPrice(property.priceInr, property.transactionType)}`,
    ]
      .filter(Boolean)
      .join("\n");
  });
  return [
    `Hi ${oneLine(name)},`,
    "Here are some properties matching your requirements:",
    ...listings,
    "Please let me know if you would like to schedule a site visit.",
    ["Regards,", oneLine(signoff.agent), oneLine(signoff.agency)]
      .filter(Boolean)
      .join("\n"),
  ].join("\n\n");
}
export const MAX_WHATSAPP_URL = 2000;
export function whatsappLink(message: string, phone: string, seeded = false) {
  const recipient = internationalPhone(phone);
  // NANP reserves 555-0100 through 555-0199 for fictional use.
  const targeted = Boolean(
    recipient && !seeded && !/^\+1\d{3}55501\d{2}$/.test(recipient),
  );
  const url = `https://wa.me/${targeted ? recipient!.slice(1) : ""}?text=${encodeURIComponent(message.replace(/[\uD800-\uDFFF]/gu, "\uFFFD"))}`;
  const tooLong = url.length > MAX_WHATSAPP_URL;
  return { href: message.trim() && !tooLong ? url : null, targeted, tooLong };
}
