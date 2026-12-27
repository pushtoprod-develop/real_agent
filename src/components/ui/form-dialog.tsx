"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "./button";

/**
 * A button that opens a form in a bottom sheet (phones) or centred dialog.
 * `onSubmit` throws to keep the dialog open and show the message.
 */
export function FormDialog({
  trigger,
  triggerVariant = "outline",
  triggerLabel,
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  onSubmit,
  children,
}: {
  trigger?: ReactNode;
  triggerVariant?: "default" | "outline" | "ghost";
  /** Accessible name when the visible text is not specific enough. */
  triggerLabel?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  submitLabel: string;
  onSubmit: (form: FormData) => Promise<void>;
  children: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      await onSubmit(form);
      onOpenChange(false);
    } catch (failure) {
      setError(
        failure instanceof Error && failure.message
          ? failure.message
          : "That didn’t work. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (pending) return;
        setError("");
        onOpenChange(value);
      }}
    >
      {trigger && (
        <Dialog.Trigger asChild>
          <Button
            type="button"
            variant={triggerVariant}
            aria-label={triggerLabel}
          >
            {trigger}
          </Button>
        </Dialog.Trigger>
      )}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-secondary/45" />
        <Dialog.Content
          {...(description ? {} : { "aria-describedby": undefined })}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-2xl bg-card p-5 shadow-xl sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(32rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl"
        >
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          {description && (
            <Dialog.Description className="mt-1 break-words text-sm text-muted-foreground">
              {description}
            </Dialog.Description>
          )}
          <form onSubmit={submit} noValidate className="mt-4 space-y-4">
            {children}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" disabled={pending}>
                  Cancel
                </Button>
              </Dialog.Close>
              <Button type="submit" loading={pending}>
                {submitLabel}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
