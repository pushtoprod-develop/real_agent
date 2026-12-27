"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import { FormDialog } from "@/components/ui/form-dialog";
import { Button } from "@/components/ui/button";
import type { Customer } from "@/features/customers/schema";
import { ScheduleFields } from "@/features/follow-ups/components/follow-up-actions";
import { followUpRepository } from "@/features/follow-ups/repository";
import { followUpInput, type FollowUp } from "@/features/follow-ups/schema";
import { formatClock, formatDay } from "@/features/follow-ups/dates";
import {
  control,
  notifyInventory,
} from "@/features/properties/components/property-ui";
import type { Property } from "@/features/properties/schema";
import type { useMembers } from "@/features/team/use-members";
import { useWorkspace } from "@/features/workspace/context";
import { useRepository } from "@/lib/use-repository";
import {
  invokeWorkspace,
  isSupabaseWorkspace,
  subscribeWorkspace,
} from "@/features/workspace/client";
import { whatsappLink } from "@/features/matching/whatsapp";
import { clashes } from "../logic";
import { visitRepository } from "../repository";
import {
  bookingInput,
  outcomeInput,
  outcomes,
  type Outcome,
  type Visit,
} from "../schema";
import { visitMessage } from "../whatsapp";

const label = "flex flex-col gap-1.5 text-sm font-medium";

type Slot = { date: string; time: string; agentId: string };
/** Loaded by the page, so that opening a form asks the server for nothing. */
type Loaded = {
  team: ReturnType<typeof useMembers>;
  visits: readonly Visit[];
};

const loadShortlist = async (customerId: string) =>
  isSupabaseWorkspace()
    ? ((await invokeWorkspace({
        type: "shortlist-list",
        customerId,
      })) as string[])
    : [];
const subscribeShortlist = (reload: () => void) =>
  isSupabaseWorkspace() ? subscribeWorkspace(reload, ["shortlist"]) : () => {};

/** Date, time and agent, with a warning when the agent is already booked. */
function SlotFields({
  slot,
  onChange,
  ignore,
  team,
  visits,
}: Loaded & {
  slot: Slot;
  onChange: (slot: Slot) => void;
  ignore?: string;
}) {
  const clash = clashes(
    visits,
    { ...slot, agentId: slot.agentId || null },
    ignore,
  );
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Visit date
          <input
            type="date"
            className={control}
            value={slot.date}
            onChange={(e) => onChange({ ...slot, date: e.target.value })}
          />
        </label>
        <label className={label}>
          Visit time
          <input
            type="time"
            className={control}
            value={slot.time}
            onChange={(e) => onChange({ ...slot, time: e.target.value })}
          />
        </label>
      </div>
      <label className={label}>
        Agent
        <select
          className={control}
          value={slot.agentId}
          onChange={(e) => onChange({ ...slot, agentId: e.target.value })}
        >
          <option value="">Unassigned</option>
          {team.list.map((member) => (
            <option key={member.id} value={member.id}>
              {member.id === team.userId ? `${member.name} (me)` : member.name}
            </option>
          ))}
        </select>
      </label>
      {clash.length > 0 && (
        <p
          role="status"
          className="rounded-lg border border-destructive/40 p-3 text-sm"
        >
          {team.name(slot.agentId)} already has a visit at{" "}
          {clash.map((visit) => formatClock(visit.time)).join(", ")} on{" "}
          {formatDay(slot.date)}. You can still save this one.
        </p>
      )}
    </>
  );
}

export function BookVisit({
  customer,
  properties,
  team,
  visits,
}: Loaded & {
  customer: Customer;
  properties: readonly Property[];
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const saved = useRepository(loadShortlist, subscribeShortlist, customer.id);
  const shortlist = saved.status === "ready" ? saved.data : [];
  const { userId } = useWorkspace();
  const empty = { date: "", time: "", agentId: userId };
  const [slot, setSlot] = useState<Slot>(empty);
  function change(value: boolean) {
    setOpen(value);
    if (!value) return;
    setSlot(empty);
    setSearch("");
    setPropertyId("");
  }
  const term = search.trim().toLowerCase();
  const available = properties.filter(
    (item) =>
      !item.archivedAt &&
      (item.id === propertyId ||
        `${item.title} ${item.locality} ${item.city}`
          .toLowerCase()
          .includes(term)),
  );
  const groups = [
    ["Shortlisted", available.filter((p) => shortlist.includes(p.id))],
    ["Inventory", available.filter((p) => !shortlist.includes(p.id))],
  ] as const;
  return (
    <FormDialog
      open={open}
      onOpenChange={change}
      trigger="Book visit"
      triggerVariant="default"
      title="Book a site visit"
      description={customer.name}
      submitLabel="Save visit"
      onSubmit={async () => {
        const booking = bookingInput.safeParse({
          ...slot,
          agentId: slot.agentId || null,
          customerId: customer.id,
          propertyId,
        });
        if (!booking.success) throw new Error(booking.error.issues[0].message);
        await visitRepository.book(booking.data);
        notifyInventory("Visit booked.");
      }}
    >
      <label className={label}>
        Find a property
        <input
          type="search"
          className={control}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoComplete="off"
        />
      </label>
      <label className={label}>
        Property
        <select
          className={control}
          value={propertyId}
          onChange={(e) => setPropertyId(e.target.value)}
        >
          <option value="">Choose a property</option>
          {groups.map(([title, items]) =>
            items.length ? (
              <optgroup key={title} label={title}>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} · {item.locality}
                  </option>
                ))}
              </optgroup>
            ) : null,
          )}
        </select>
      </label>
      <SlotFields slot={slot} onChange={setSlot} team={team} visits={visits} />
    </FormDialog>
  );
}

/** Records an outcome, or moves the visit when `move` is set. */
export function UpdateVisit({
  visit,
  customerName,
  move = false,
  onRecorded,
  team,
  visits,
}: Loaded & {
  visit: Visit;
  customerName: string;
  move?: boolean;
  onRecorded: (customerId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | "">("");
  const [note, setNote] = useState("");
  const [slot, setSlot] = useState<Slot>({ date: "", time: "", agentId: "" });
  const rescheduling = outcome === "RESCHEDULED";
  return (
    <FormDialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) return;
        setOutcome(move ? "RESCHEDULED" : "");
        setNote("");
        setSlot({
          date: visit.date,
          time: visit.time,
          agentId: visit.agentId ?? "",
        });
      }}
      trigger={move ? "Move" : "Outcome"}
      triggerVariant={move ? "outline" : "default"}
      triggerLabel={`${move ? "Move visit" : "Record visit outcome"} for ${customerName}`}
      title={move ? "Move visit" : "Record visit outcome"}
      description={customerName}
      submitLabel="Save"
      onSubmit={async () => {
        const input = outcomeInput.safeParse({
          outcome: outcome || undefined,
          note,
          next: rescheduling
            ? { ...slot, agentId: slot.agentId || null }
            : null,
        });
        if (!input.success) throw new Error(input.error.issues[0].message);
        await visitRepository.record(visit.id, input.data);
        notifyInventory(rescheduling ? "Visit moved." : "Outcome saved.");
        onRecorded(visit.customerId);
      }}
    >
      {!move && (
        <label className={label}>
          Outcome
          <select
            className={control}
            value={outcome}
            onChange={(e) => setOutcome(e.target.value as Outcome)}
          >
            <option value="">Choose an outcome</option>
            {Object.entries(outcomes).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      {rescheduling && (
        <SlotFields
          slot={slot}
          onChange={setSlot}
          ignore={visit.id}
          team={team}
          visits={visits}
        />
      )}
      <label className={label}>
        Private note (optional)
        <textarea
          rows={2}
          maxLength={1000}
          className={control}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
    </FormDialog>
  );
}

/**
 * Offered after an outcome. Lives above the lists, because the recorded visit
 * leaves them as soon as it is saved.
 */
export function NextFollowUpOffer({
  customerId,
  customerName,
  onClose,
  team,
  followUps,
}: {
  customerId: string;
  customerName: string;
  onClose: () => void;
  team: Loaded["team"];
  /** Undefined until they have loaded. */
  followUps: readonly FollowUp[] | undefined;
}) {
  if (!followUps) return null;
  // There is one open follow-up per customer, so an existing one is moved.
  const current = followUps.find(
    (item) => item.customerId === customerId && !item.completedAt,
  );
  return (
    <FormDialog
      open
      onOpenChange={(value) => !value && onClose()}
      title="Set the next follow-up?"
      description={
        current
          ? `${customerName} already has one. Saving will move it.`
          : `${customerName}. Choose Cancel to skip.`
      }
      submitLabel="Save follow-up"
      onSubmit={async (form) => {
        const text = (name: string) => String(form.get(name) ?? "");
        const input = followUpInput.safeParse({
          dueDate: text("dueDate"),
          dueTime: text("dueTime") || null,
          note: text("note"),
          assigneeId: text("assigneeId") || null,
        });
        if (!input.success) throw new Error(input.error.issues[0].message);
        await followUpRepository.save(customerId, input.data, current?.id);
        notifyInventory("Follow-up saved.");
      }}
    >
      <ScheduleFields
        value={current}
        members={team.list}
        currentUser={team.userId}
      />
    </FormDialog>
  );
}

export function VisitConfirmation({
  visit,
  customer,
  property,
  team,
}: {
  visit: Visit;
  customer: Customer;
  property: Property;
  team: Loaded["team"];
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState("");
  const { agencyName, agentName } = useWorkspace();
  const link = whatsappLink(message, customer.phone);
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setFeedback("Message copied.");
    } catch {
      setFeedback("Select the message and copy it manually.");
    }
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-label={`Prepare WhatsApp confirmation for ${customer.name}`}
        onClick={() => {
          setMessage(
            visitMessage({
              customerName: customer.name,
              property,
              date: visit.date,
              time: visit.time,
              agent: visit.agentId ? team.name(visit.agentId) : agentName,
              agency: agencyName,
            }),
          );
          setFeedback("");
          setOpen(true);
        }}
      >
        Confirmation
      </Button>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-secondary/45" />
          <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-2xl bg-card p-5 shadow-xl sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(32rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
            <Dialog.Title className="text-lg font-semibold">
              WhatsApp confirmation
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">
              Review the message. Nothing is sent until you send it in WhatsApp.
            </Dialog.Description>
            <label className={`${label} mt-4`}>
              Message
              <textarea
                rows={11}
                className={control}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setFeedback("");
                }}
              />
            </label>
            {link.tooLong && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                This message is too long for a WhatsApp link. Shorten or copy
                it.
              </p>
            )}
            {feedback && (
              <p role="status" className="mt-2 text-sm">
                {feedback}
              </p>
            )}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild>
                <Button type="button" variant="ghost">
                  Close
                </Button>
              </Dialog.Close>
              <Button type="button" variant="outline" onClick={copy}>
                Copy message
              </Button>
              {link.href && (
                <Button asChild>
                  <a href={link.href} target="_blank" rel="noopener noreferrer">
                    Open WhatsApp
                  </a>
                </Button>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
