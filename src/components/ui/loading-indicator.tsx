import { LoaderCircle } from "lucide-react";

export function LoadingIndicator({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-sm font-medium text-foreground">
      <LoaderCircle
        aria-hidden="true"
        className="size-5 shrink-0 text-primary motion-safe:animate-spin"
      />
      <span>{label}</span>
    </div>
  );
}
