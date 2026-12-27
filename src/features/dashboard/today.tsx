"use client";
import Link from "next/link";
import { ContactButtons } from "@/components/ui/phone-link";
import { Button } from "@/components/ui/button";
import { customerUrl } from "@/features/customers/components/customer-ui";
import type { CustomerRecord } from "@/features/customers/schema";
import {
  CompleteFollowUp,
  ScheduleFollowUp,
} from "@/features/follow-ups/components/follow-up-actions";
import { useFollowUps } from "@/features/follow-ups/components/follow-up-section";
import {
  bySchedule,
  dueGroup,
  formatDue,
  type Due,
} from "@/features/follow-ups/dates";
import { useToday } from "@/features/follow-ups/use-today";
import { useMembers } from "@/features/team/use-members";
import { useSessionState } from "@/lib/use-session-state";
import { useState } from "react";
import type { Property } from "@/features/properties/schema";
import { useVisits } from "@/features/visits/use-visits";
import {
  NextFollowUpOffer,
  UpdateVisit,
  VisitConfirmation,
} from "@/features/visits/components/visit-actions";

const groups: [Due, string][] = [
  ["overdue", "Overdue"],
  ["today", "Today"],
  ["upcoming", "Upcoming"],
];

type Entry = {
  key: string;
  date: string;
  time: string | null;
  assigneeId: string | null;
  customer: CustomerRecord["customer"];
  detail: string;
  actions: React.ReactNode;
};

/** What needs attention: follow-ups and visits, overdue, today and coming up. */
export function TodayList({
  customers,
  properties = [],
}: {
  customers: readonly CustomerRecord[];
  properties?: readonly Property[];
}) {
  const visits = useVisits();
  const [offer, setOffer] = useState<string>();
  const followUps = useFollowUps();
  const team = useMembers();
  const today = useToday();
  const booked = visits.status === "ready" ? visits.data : [];
  const [scope, setScope] = useSessionState<"mine" | "everyone">(
    "propvia:view:today:scope:v1",
    "mine",
  );
  // Archived customers' entries are hidden.
  const active = new Map(
    customers
      .filter(({ customer }) => !customer.archivedAt)
      .map(({ customer }) => [customer.id, customer]),
  );
  const entries: Entry[] =
    followUps.status === "ready"
      ? followUps.data.flatMap((item) => {
          const customer = active.get(item.customerId);
          return customer && !item.completedAt
            ? [
                {
                  key: item.id,
                  date: item.dueDate,
                  time: item.dueTime,
                  assigneeId: item.assigneeId,
                  customer,
                  detail: item.note || "Follow up",
                  actions: (
                    <>
                      <CompleteFollowUp
                        followUp={item}
                        customerName={customer.name}
                      />
                      <ScheduleFollowUp
                        customerId={customer.id}
                        customerName={customer.name}
                        followUp={item}
                      />
                    </>
                  ),
                },
              ]
            : [];
        })
      : [];
  const listings = new Map(properties.map((item) => [item.id, item]));
  if (visits.status === "ready")
    for (const visit of visits.data) {
      const customer = active.get(visit.customerId);
      // A scheduled visit whose day has passed stays until it is recorded.
      if (!customer || visit.outcome) continue;
      const property = listings.get(visit.propertyId);
      entries.push({
        key: visit.id,
        date: visit.date,
        time: visit.time,
        assigneeId: visit.agentId,
        customer,
        detail: property
          ? `Site visit: ${property.title}, ${property.locality}`
          : "Site visit",
        actions: (
          <>
            <UpdateVisit
              visit={visit}
              customerName={customer.name}
              onRecorded={setOffer}
              team={team}
              visits={booked}
            />
            <UpdateVisit
              move
              visit={visit}
              customerName={customer.name}
              onRecorded={setOffer}
              team={team}
              visits={booked}
            />
            {property && (
              <VisitConfirmation
                visit={visit}
                customer={customer}
                property={property}
                team={team}
              />
            )}
          </>
        ),
      });
    }
  const shown = entries
    .filter((item) => scope === "everyone" || item.assigneeId === team.userId)
    .sort(bySchedule);
  const unassigned = entries.filter((item) => item.assigneeId === null).length;
  return (
    <section
      aria-labelledby="today-heading"
      className="mb-6 rounded-xl border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="today-heading" className="text-lg font-semibold">
          Today
        </h2>
        <div role="group" aria-label="Show work for" className="flex gap-1">
          {(["mine", "everyone"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              variant={scope === value ? "default" : "outline"}
              aria-pressed={scope === value}
              onClick={() => setScope(value)}
            >
              {value === "mine" ? "Mine" : "Everyone"}
            </Button>
          ))}
        </div>
      </div>
      {scope === "mine" && unassigned > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">
          {unassigned} unassigned.{" "}
          <button
            type="button"
            className="font-semibold text-primary underline"
            onClick={() => setScope("everyone")}
          >
            Show everyone
          </button>
        </p>
      )}
      {followUps.status === "loading" || visits.status === "loading" ? (
        <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
      ) : followUps.status === "error" || visits.status === "error" ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Follow-ups and visits could not be loaded.
        </p>
      ) : shown.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Nothing scheduled. Add a follow-up or book a visit from a customer’s
          page.
        </p>
      ) : (
        groups.map(([group, title]) => {
          const items = shown.filter(
            (item) => dueGroup(item.date, today) === group,
          );
          return items.length ? (
            <div key={group} className="mt-4">
              <h3
                className={`text-sm font-semibold ${group === "overdue" ? "text-destructive" : ""}`}
              >
                {title} ({items.length})
              </h3>
              <ul aria-label={title} className="mt-1 divide-y divide-border">
                {items.map((item) => (
                  <li
                    key={item.key}
                    className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={customerUrl(item.customer.id)}
                          className="break-words font-semibold hover:text-primary"
                        >
                          {item.customer.name}
                        </Link>
                        <ContactButtons
                          phone={item.customer.phone}
                          name={item.customer.name}
                        />
                      </div>
                      <p className="break-words text-sm">{item.detail}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDue(item.date, item.time)} ·{" "}
                        {team.name(item.assigneeId)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">{item.actions}</div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null;
        })
      )}
      {offer && (
        <NextFollowUpOffer
          customerId={offer}
          customerName={active.get(offer)?.name ?? "Customer"}
          onClose={() => setOffer(undefined)}
          team={team}
          followUps={followUps.status === "ready" ? followUps.data : undefined}
        />
      )}
    </section>
  );
}
