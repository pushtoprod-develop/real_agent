"use client";
import { WorkspaceError } from "@/features/workspace/client";

import {
  Building2,
  Building,
  CircleCheck,
  House,
  KeyRound,
  CheckCircle2,
  CircleAlert,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { availabilityLabels } from "../constants";
import { PropertyError, resetDemoInventory } from "../repository";
import type { PropertyStatistics } from "../repository";
import type { Property } from "../schema";

export const control =
  "min-h-11 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm aria-invalid:border-destructive";
export const panel = "rounded-xl border border-border bg-card";

export function PropertyPlaceholder({
  className = "",
  alt = "Property image placeholder",
}: {
  className?: string;
  alt?: string;
}) {
  return (
    <div
      role="img"
      aria-label={alt}
      className={`grid shrink-0 place-items-center rounded-lg bg-primary/10 text-primary ${className}`}
    >
      <Building2 aria-hidden />
    </div>
  );
}

export function PropertyStatus({ property }: { property: Property }) {
  const tone = {
    AVAILABLE: "bg-success/10 text-foreground",
    RESERVED: "bg-warning/15 text-foreground",
    CLOSED: "bg-muted text-foreground",
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${tone[property.availability]}`}
      >
        {availabilityLabels[property.availability]}
      </span>
      {property.archivedAt && (
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
          Archived
        </span>
      )}
    </div>
  );
}

export function PropertyStats({
  stats,
  inventory = false,
}: {
  stats: PropertyStatistics;
  inventory?: boolean;
}) {
  const items = [
    {
      label: inventory ? "Total active properties" : "Total properties",
      value: stats.total,
      icon: Building,
    },
    {
      label: "Available properties",
      value: stats.available,
      icon: CircleCheck,
    },
    { label: "For sale", value: stats.sale, icon: House },
    { label: "For rent", value: stats.rent, icon: KeyRound },
  ];
  return (
    <dl
      aria-label="Inventory summary"
      className="grid grid-cols-2 gap-3 sm:grid-cols-4"
    >
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label} className={`${panel} p-4 sm:p-5`}>
          <span className="mb-3 grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
            <Icon size={18} aria-hidden />
          </span>
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-3xl font-bold tracking-tight">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function InventoryLoading({
  label = "Loading inventory…",
  compact = false,
}: { label?: string; compact?: boolean } = {}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 1400);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">{label}</span>
      {compact ? (
        <div className={`${panel} space-y-4 p-5 sm:p-6`}>
          <Skeleton className="h-8 w-2/3 max-w-sm" />
          <Skeleton className="h-5 w-1/2 max-w-xs" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-24" />
            ))}
          </div>
          <div className={`${panel} space-y-4 p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Skeleton className="h-10 w-36" />
              <Skeleton className="h-10 w-28" />
            </div>
            <Skeleton className="h-11 w-full" />
            <div className="space-y-3">
              {Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          </div>
        </>
      )}
      {slow && (
        <p className="text-sm text-muted-foreground">
          Still loading—your connection may be slow. You can wait or retry the
          page.
        </p>
      )}
    </div>
  );
}

export const propertyErrorMessage = (error: unknown) =>
  error instanceof PropertyError || error instanceof WorkspaceError
    ? error.message
    : "The inventory operation couldn’t be completed. Try again.";

export function InventoryError({ error }: { error: unknown }) {
  const [failure, setFailure] = useState("");
  const [resetting, setResetting] = useState(false);
  const message = failure || propertyErrorMessage(error);
  const restricted =
    error instanceof WorkspaceError ||
    /agency membership|workspace access/i.test(message);
  return (
    <div className={`${panel} border-destructive/30 p-5`}>
      <h2 className="font-semibold">
        {restricted
          ? "Workspace access is restricted"
          : "Inventory could not load"}
      </h2>
      <p role="alert" className="mt-1 text-sm text-muted-foreground">
        {message}
      </p>
      {error instanceof PropertyError && error.code === "corrupt" ? (
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <Button type="button" variant="outline" className="mt-3">
              Reset demo inventory
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-secondary/45" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-card p-5 shadow-xl">
              <Dialog.Title className="font-semibold">
                Reset demo inventory?
              </Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted-foreground">
                This removes the saved inventory on this browser and restores
                the fictional listings.
              </Dialog.Description>
              <div className="mt-4 flex flex-wrap gap-2">
                <Dialog.Close asChild>
                  <Button variant="outline" type="button">
                    Cancel
                  </Button>
                </Dialog.Close>
                <Button
                  type="button"
                  loading={resetting}
                  onClick={async () => {
                    setResetting(true);
                    try {
                      await resetDemoInventory();
                    } catch (resetError) {
                      setFailure(propertyErrorMessage(resetError));
                    } finally {
                      setResetting(false);
                    }
                  }}
                >
                  {resetting ? "Resetting…" : "Reset inventory"}
                </Button>
              </div>
              {failure && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  {failure}
                </p>
              )}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => location.reload()}
          >
            Try again
          </Button>
          {restricted && (
            <Button asChild variant="ghost">
              <Link href="/account">Check account access</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

const noticeEvent = "propvia:inventory-notice";
export type NoticeTone = "success" | "error" | "warning";
type NoticeDetail = { message: string; tone: NoticeTone };
export function notifyInventory(message: string, tone: NoticeTone = "success") {
  window.dispatchEvent(
    new CustomEvent<NoticeDetail | string>(noticeEvent, {
      detail: tone === "success" ? message : { message, tone },
    }),
  );
}

export function InventoryNotice() {
  const [notice, setNotice] = useState<{
    message: string;
    tone: NoticeTone;
  } | null>(null);
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const listener = (event: Event) => {
      clearTimeout(timeout);
      const detail = (event as CustomEvent<NoticeDetail | string>).detail;
      setNotice(
        typeof detail === "string"
          ? { message: detail, tone: "success" }
          : detail,
      );
      const next = typeof detail === "string" ? "success" : detail.tone;
      // Only success fades; errors and warnings stay until dismissed.
      if (next === "success") timeout = setTimeout(() => setNotice(null), 6000);
    };
    window.addEventListener(noticeEvent, listener);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener(noticeEvent, listener);
    };
  }, []);
  return (
    <div
      role={notice?.tone === "error" ? "alert" : "status"}
      className={
        notice
          ? `fixed inset-x-4 bottom-4 z-30 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-start gap-2 rounded-xl border px-4 py-3 text-sm shadow-lg ${notice.tone === "success" ? "border-success/30 bg-success/10 text-foreground" : notice.tone === "warning" ? "border-warning/30 bg-warning/10 text-foreground" : "border-destructive/30 bg-destructive/10 text-foreground"}`
          : "sr-only"
      }
    >
      {notice?.tone === "success" && <CheckCircle2 size={17} aria-hidden />}
      {notice?.tone !== "success" && <CircleAlert size={17} aria-hidden />}
      <span>{notice?.message}</span>
      {notice && notice.tone !== "success" && (
        <button
          type="button"
          aria-label="Dismiss message"
          onClick={() => setNotice(null)}
          className="-my-1 -mr-2 grid size-8 shrink-0 place-items-center rounded-md hover:bg-muted"
        >
          <X size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}
