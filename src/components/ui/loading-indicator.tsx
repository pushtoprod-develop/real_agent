import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/** A spinning icon. Decorative: always pair it with visible or sr-only text. */
export function Spinner({ className }: { className?: string }) {
  return (
    <LoaderCircle
      aria-hidden="true"
      className={cn("size-4 shrink-0 motion-safe:animate-spin", className)}
    />
  );
}

export function LoadingIndicator({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-sm font-medium text-foreground">
      <Spinner className="size-5 text-primary" />
      <span>{label}</span>
    </div>
  );
}
