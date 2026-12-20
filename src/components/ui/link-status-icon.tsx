"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { Spinner } from "./loading-indicator";

/**
 * Place inside a `<Link>`: shows `children` (normally the link's icon) and
 * swaps it for a spinner while the navigation is pending. Same box size, so
 * nothing shifts.
 */
export function LinkStatusIcon({
  children,
  size = 18,
}: {
  children: ReactNode;
  size?: number;
}) {
  const { pending } = useLinkStatus();
  if (!pending) return <>{children}</>;
  return (
    <span
      role="status"
      aria-label="Loading"
      className="inline-grid shrink-0 place-items-center text-primary"
      style={{ width: size, height: size }}
    >
      <Spinner className="size-full" />
    </span>
  );
}
