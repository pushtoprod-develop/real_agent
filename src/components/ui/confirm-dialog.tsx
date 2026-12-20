"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "./button";
import { SubmitButton } from "./submit-button";

type Copy = {
  title: string;
  description: string;
  confirmLabel: string;
  /** Shown on the confirm button while the action runs. */
  pendingLabel?: string;
  /** Use a red confirm button for actions that cannot be undone. */
  destructive?: boolean;
};

function DialogShell({
  copy,
  error,
  children,
}: {
  copy: Copy;
  error?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-40 bg-secondary/45" />
      <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-card p-5 shadow-xl">
        <Dialog.Title className="font-semibold">{copy.title}</Dialog.Title>
        <Dialog.Description className="mt-2 break-words text-sm text-muted-foreground">
          {copy.description}
        </Dialog.Description>
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}

/**
 * Controlled confirmation. The caller owns `open` and the trigger; this runs
 * `onConfirm`, shows progress, keeps the dialog open on failure and blocks
 * dismissal while the action is running.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  ...copy
}: Copy & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (pending) return;
        if (!value) setError("");
        onOpenChange(value);
      }}
    >
      <DialogShell copy={copy} error={error}>
        <Dialog.Close asChild>
          <Button type="button" variant="outline" disabled={pending}>
            Cancel
          </Button>
        </Dialog.Close>
        <Button
          type="button"
          variant={copy.destructive ? "destructive" : "default"}
          loading={pending}
          onClick={async () => {
            setPending(true);
            setError("");
            try {
              await onConfirm();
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
          }}
        >
          {pending ? (copy.pendingLabel ?? "Working…") : copy.confirmLabel}
        </Button>
      </DialogShell>
    </Dialog.Root>
  );
}

/** Reports the surrounding form's pending state; closes once it finishes. */
function FormStatusBridge({
  onPending,
  onDone,
}: {
  onPending: (pending: boolean) => void;
  onDone: () => void;
}) {
  const { pending } = useFormStatus();
  const was = useRef(false);
  useEffect(() => {
    onPending(pending);
    if (was.current && !pending) onDone();
    was.current = pending;
  }, [pending, onPending, onDone]);
  return null;
}

/**
 * A button that opens a confirmation, then submits a server action with the
 * given hidden `fields`. Use for irreversible actions such as removing a user.
 */
export function ConfirmActionForm({
  action,
  fields,
  triggerLabel,
  ...copy
}: Copy & {
  action: (formData: FormData) => void | Promise<void>;
  fields: Record<string, string>;
  triggerLabel: string;
}) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <form id={formId} action={action}>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <FormStatusBridge onPending={setPending} onDone={() => setOpen(false)} />
      <Dialog.Root
        open={open}
        onOpenChange={(value) => {
          if (!pending) setOpen(value);
        }}
      >
        <Dialog.Trigger asChild>
          <Button type="button" variant="outline">
            {triggerLabel}
          </Button>
        </Dialog.Trigger>
        <DialogShell copy={copy}>
          <Dialog.Close asChild>
            <Button type="button" variant="outline" disabled={pending}>
              Cancel
            </Button>
          </Dialog.Close>
          <SubmitButton
            form={formId}
            variant={copy.destructive ? "destructive" : "default"}
            pendingLabel={copy.pendingLabel}
          >
            {copy.confirmLabel}
          </SubmitButton>
        </DialogShell>
      </Dialog.Root>
    </form>
  );
}
