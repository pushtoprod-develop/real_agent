import { Building2 } from "lucide-react";
import Link from "next/link";

export function Brand({
  compact = false,
  href = "/",
}: {
  compact?: boolean;
  href?: string;
}) {
  return (
    <Link
      href={href}
      aria-label="Propvia home"
      className="inline-flex w-fit items-center gap-3 rounded-lg text-xl font-bold tracking-tight"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
        <Building2 size={21} aria-hidden />
      </span>
      {!compact && "Propvia"}
    </Link>
  );
}
