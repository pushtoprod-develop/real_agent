import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A motion-reduced shimmer placeholder for loading content. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      className={cn("shimmer rounded-lg", className)}
      {...props}
    />
  );
}
