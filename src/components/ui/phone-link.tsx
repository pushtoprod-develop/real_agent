import { MessageCircle, Phone } from "lucide-react";
import { internationalPhone } from "@/features/customers/schema";

/**
 * A phone number as tap-to-call plus a WhatsApp chat link. Numbers that can't
 * be normalised, and the reserved fictional demo range, stay plain text.
 */
export function PhoneLink({ phone }: { phone?: string | null }) {
  if (!phone) return <>—</>;
  const international = internationalPhone(phone);
  // NANP reserves 555-0100 through 555-0199 for fictional use.
  if (!international || /^\+1\d{3}55501\d{2}$/.test(international))
    return <>{phone}</>;
  const link =
    "inline-flex min-h-8 items-center gap-1.5 rounded-md text-primary underline-offset-2 hover:underline";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
      <a href={`tel:${international}`} className={link}>
        <Phone size={14} aria-hidden />
        <span className="sr-only">Call </span>
        {phone}
      </a>
      <a
        href={`https://wa.me/${international.slice(1)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={link}
      >
        <MessageCircle size={14} aria-hidden />
        WhatsApp
        <span className="sr-only"> {phone} (opens in a new tab)</span>
      </a>
    </span>
  );
}
