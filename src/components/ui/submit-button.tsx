"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "./button";

/**
 * Submit button for forms that use a server action. It must render inside the
 * `<form>`: while the action (and any redirect it triggers) is running it
 * shows a spinner, swaps to `pendingLabel` and announces the change.
 */
export function SubmitButton({
  children,
  pendingLabel = "Working…",
  ...props
}: Omit<ComponentProps<typeof Button>, "loading" | "type" | "asChild"> & {
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <>
      <Button type="submit" loading={pending} {...props}>
        {pending ? pendingLabel : children}
      </Button>
      <span role="status" className="sr-only">
        {pending ? pendingLabel : ""}
      </span>
    </>
  );
}
