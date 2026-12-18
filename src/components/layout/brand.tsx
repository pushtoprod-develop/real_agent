import { Building2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { brand } from "@/lib/brand";

export function Brand({
  compact = false,
  href = "/",
  name = brand.name,
}: {
  compact?: boolean;
  href?: string;
  name?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={`${name} home`}
      className="inline-flex w-fit max-w-full items-center gap-3 rounded-lg text-xl font-bold tracking-tight"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
        {brand.assetDir ? (
          <Image
            src={`${brand.assetDir}/icon.png`}
            alt=""
            width={40}
            height={40}
            className="size-10 rounded-xl object-cover"
          />
        ) : (
          <Building2 size={21} aria-hidden />
        )}
      </span>
      {!compact && <span className="min-w-0 break-words">{name}</span>}
    </Link>
  );
}
