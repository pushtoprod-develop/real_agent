"use client";
import { WorkspaceError } from "@/features/workspace/client";
import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWorkspace } from "@/features/workspace/context";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ActionGroup } from "@/components/ui/action-group";
import { Eye, Pencil } from "lucide-react";
import {
  notifyInventory,
  panel,
} from "@/features/properties/components/property-ui";
import { formatPrice } from "@/features/properties/format";
import {
  areaLabel,
  furnishingLabels,
  propertyTypes,
} from "@/features/properties/constants";
import {
  CustomerError,
  customerRepository,
  resetDemoCustomers,
} from "../repository";
import {
  demandTypes,
  statuses,
  timelines,
  type Customer,
  type Requirement,
} from "../schema";

export const matchingUrl = (id: string) =>
  `/matching?customerId=${encodeURIComponent(id)}`;
export const customerUrl = (id: string) => `/customers/${id}`;

export function CustomerStatus({ customer }: { customer: Customer }) {
  return (
    <span className="inline-flex w-fit rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
      {statuses[customer.status]}
      {customer.archivedAt ? " · Archived" : ""}
    </span>
  );
}
export const customerError = (error: unknown) =>
  error instanceof CustomerError || error instanceof WorkspaceError
    ? error.message
    : "The customer operation couldn’t be completed. Try again.";

function Confirm({
  trigger,
  title,
  description,
  action,
  actionLabel,
  pendingLabel = "Working…",
  compact = false,
  destructive = false,
}: {
  trigger: string;
  title: string;
  description: string;
  action: () => Promise<unknown>;
  actionLabel: string;
  pendingLabel?: string;
  compact?: boolean;
  destructive?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!pending) {
          setOpen(value);
          setError("");
        }
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          type="button"
          variant={compact ? "ghost" : "outline"}
          className={[compact && "px-2", destructive && "text-destructive"]
            .filter(Boolean)
            .join(" ")}
        >
          {trigger}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-secondary/45" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-card p-5 shadow-xl">
          <Dialog.Title className="font-semibold">{title}</Dialog.Title>
          <Dialog.Description className="mt-2 break-words text-sm text-muted-foreground">
            {description}
          </Dialog.Description>
          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" disabled={pending} variant="outline">
                Cancel
              </Button>
            </Dialog.Close>
            <Button
              type="button"
              variant={destructive ? "destructive" : "default"}
              loading={pending}
              onClick={async () => {
                setPending(true);
                try {
                  await action();
                  setOpen(false);
                } catch (failure) {
                  setError(customerError(failure));
                } finally {
                  setPending(false);
                }
              }}
            >
              {pending ? pendingLabel : actionLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function DeleteCustomer({
  customer,
  compact,
}: {
  customer: Customer;
  compact: boolean;
}) {
  const router = useRouter();
  return (
    <Confirm
      trigger="Delete permanently"
      title="Delete this customer permanently?"
      description={`${customer.name}, their requirements, shortlist, follow-ups and visits will be deleted. This cannot be undone.`}
      actionLabel="Delete permanently"
      pendingLabel="Deleting…"
      compact={compact}
      destructive
      action={async () => {
        await customerRepository.delete(customer.id);
        try {
          // An unsaved edit of this customer may still be kept in the browser.
          localStorage.removeItem(`propvia:draft:customer:${customer.id}`);
        } catch {
          /* Storage can be unavailable; there is then no draft either. */
        }
        notifyInventory("Customer permanently deleted.");
        router.push("/customers");
      }}
    />
  );
}
export function CustomerActions({
  customer,
  hasRequirement,
  showView = false,
  showMatch = false,
}: {
  customer: Customer;
  hasRequirement: boolean;
  showView?: boolean;
  showMatch?: boolean;
}) {
  const { isAdmin } = useWorkspace();
  const archived = Boolean(customer.archivedAt);
  const verb = archived ? "Restore" : "Archive";
  return (
    <ActionGroup>
      {showView && (
        <Button
          asChild
          variant="outline"
          className="border-primary/20 bg-primary/5 px-3 text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Link href={customerUrl(customer.id)}>
            <Eye size={16} aria-hidden />
            View details
          </Link>
        </Button>
      )}
      {!archived && (
        <>
          <Button
            asChild
            variant={showView ? "outline" : "default"}
            className={
              showView
                ? "border-border px-3 text-foreground hover:border-primary/30 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                : undefined
            }
          >
            <Link href={`${customerUrl(customer.id)}/edit`}>
              <Pencil size={16} aria-hidden />
              {showView ? "Edit" : "Edit Customer"}
            </Link>
          </Button>
          {showMatch && hasRequirement && (
            <Button asChild variant={showView ? "outline" : "default"}>
              <Link href={matchingUrl(customer.id)}>Find Matches</Link>
            </Button>
          )}
        </>
      )}
      <Confirm
        trigger={showView ? verb : `${verb} Customer`}
        title={`${verb} customer?`}
        description={
          archived
            ? `Return ${customer.name} to active customers.`
            : `Move ${customer.name} to Archived. Their details and requirements will be retained.`
        }
        actionLabel={`${verb} customer`}
        pendingLabel={archived ? "Restoring…" : "Archiving…"}
        compact={showView}
        action={async () => {
          if (archived) await customerRepository.restore(customer.id);
          else await customerRepository.archive(customer.id);
          notifyInventory(
            archived ? "Customer restored." : "Customer archived.",
          );
        }}
      />
      {archived && isAdmin && (
        <DeleteCustomer customer={customer} compact={showView} />
      )}
    </ActionGroup>
  );
}
export function CustomerLoadError({ error }: { error: unknown }) {
  const message = customerError(error);
  const restricted =
    error instanceof WorkspaceError ||
    /agency membership|workspace access/i.test(message);
  return (
    <div className={`${panel} border-destructive/30 p-5`}>
      <h2 className="font-semibold">
        {restricted
          ? "Workspace access is restricted"
          : "Customers could not load"}
      </h2>
      <p role="alert" className="mt-1 text-sm text-muted-foreground">
        {message}
      </p>
      {error instanceof CustomerError && error.code === "corrupt" ? (
        <Confirm
          trigger="Reset demo customers"
          title="Reset demo customers?"
          description="This removes the saved customers and requirements in this browser and starts with an empty customer list."
          actionLabel="Reset customers"
          pendingLabel="Resetting…"
          action={resetDemoCustomers}
        />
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
export function budgetLabel(requirement: Requirement) {
  const transaction = requirement.transactionType === "BUY" ? "SALE" : "RENT";
  const max = formatPrice(requirement.maximumBudgetInr, transaction);
  return requirement.minimumBudgetInr
    ? `${formatPrice(requirement.minimumBudgetInr, transaction)} – ${max}`
    : `Up to ${max}`;
}
export function RequirementLine({
  requirement,
}: {
  requirement: Requirement | null;
}) {
  return requirement ? (
    <div className="break-words text-sm">
      <p className="font-medium">
        {demandTypes[requirement.transactionType]} ·{" "}
        {propertyTypes[requirement.propertyType]}
        {requirement.preferredBhks.length > 0
          ? ` · ${requirement.preferredBhks.join("/")} BHK`
          : ""}
      </p>
      <p className="text-muted-foreground">
        {requirement.preferredLocalities.join(", ")}, {requirement.city}
      </p>
    </div>
  ) : (
    <p className="text-sm text-muted-foreground">No active requirement</p>
  );
}
export function DetailGrid({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {items.map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="text-sm text-muted-foreground">{name}</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words font-medium">
            {value || "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function RequirementSummary({
  requirement: r,
}: {
  requirement: Requirement;
}) {
  const area = r.minimumLandAreaSqft ?? r.minimumCarpetAreaSqft;
  return (
    <DetailGrid
      items={[
        ["Transaction", demandTypes[r.transactionType]],
        ["Property type", propertyTypes[r.propertyType]],
        ["Preferred city", r.city],
        ["Preferred localities", r.preferredLocalities.join(", ")],
        ["Budget", budgetLabel(r)],
        ...(r.preferredBhks.length
          ? [["Preferred BHK", r.preferredBhks.join(", ")] as [string, string]]
          : []),
        ...(area !== undefined
          ? [
              [
                `Minimum ${areaLabel(r.propertyType).toLowerCase()}`,
                `${area.toLocaleString("en-IN")} sq ft`,
              ] as [string, string],
            ]
          : []),
        ...(r.furnishingPreference
          ? [
              ["Furnishing", furnishingLabels[r.furnishingPreference]] as [
                string,
                string,
              ],
            ]
          : []),
        ...(r.purchaseTimeline
          ? [["Timeline", timelines[r.purchaseTimeline]] as [string, string]]
          : []),
        ...(r.additionalPreferences
          ? [
              ["Additional preferences", r.additionalPreferences] as [
                string,
                string,
              ],
            ]
          : []),
      ]}
    />
  );
}
