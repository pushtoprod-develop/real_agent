"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LinkStatusIcon } from "@/components/ui/link-status-icon";
import { ActionGroup } from "@/components/ui/action-group";
import { propertyRepository } from "../repository";
import type { Property } from "../schema";
import { notifyInventory, propertyErrorMessage } from "./property-ui";

export function PropertyActions({
  property,
  showDetails = false,
}: {
  property: Property;
  showDetails?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const verb = property.archivedAt ? "Restore" : "Archive";
  async function confirm() {
    setBusy(true);
    setError("");
    try {
      if (property.archivedAt) await propertyRepository.restore(property.id);
      else await propertyRepository.archive(property.id);
      notifyInventory(
        property.archivedAt ? "Property restored." : "Property archived.",
      );
      setOpen(false);
    } catch (failure) {
      setError(propertyErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <ActionGroup>
      {showDetails && (
        <Button
          asChild
          variant="outline"
          className="border-primary/20 bg-primary/5 px-3 text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Link href={`/properties/${property.id}`}>
            <LinkStatusIcon size={16}>
              <Eye size={16} aria-hidden />
            </LinkStatusIcon>
            View details
          </Link>
        </Button>
      )}
      {!property.archivedAt && (
        <Button
          asChild
          variant={showDetails ? "outline" : "default"}
          className={
            showDetails
              ? "border-border px-3 text-foreground hover:border-primary/30 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              : undefined
          }
        >
          <Link href={`/properties/${property.id}/edit`}>
            <LinkStatusIcon size={16}>
              <Pencil size={16} aria-hidden />
            </LinkStatusIcon>
            {showDetails ? "Edit" : "Edit Property"}
          </Link>
        </Button>
      )}
      <Dialog.Root
        open={open}
        onOpenChange={(value) => {
          if (!busy) {
            setOpen(value);
            setError("");
          }
        }}
      >
        <Dialog.Trigger asChild>
          <Button
            type="button"
            variant={showDetails ? "ghost" : "outline"}
            className={showDetails ? "px-2" : undefined}
          >
            {showDetails ? verb : `${verb} Property`}
          </Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-secondary/45" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-card p-6 shadow-xl">
            <Dialog.Title className="text-lg font-semibold">
              {verb} property?
            </Dialog.Title>
            <Dialog.Description className="mt-2 break-words text-sm text-muted-foreground">
              {property.archivedAt
                ? `Return “${property.title}” to active inventory. Its availability stays the same.`
                : `Move “${property.title}” out of active inventory. You can restore it from archived inventory.`}
            </Dialog.Description>
            {error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild>
                <Button type="button" variant="outline" disabled={busy}>
                  Cancel
                </Button>
              </Dialog.Close>
              <Button type="button" loading={busy} onClick={confirm}>
                {busy
                  ? property.archivedAt
                    ? "Restoring…"
                    : "Archiving…"
                  : `${verb} property`}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </ActionGroup>
  );
}
