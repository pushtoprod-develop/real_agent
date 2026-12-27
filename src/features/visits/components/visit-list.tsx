"use client";
import Link from "next/link";
import { useState } from "react";
import { customerUrl } from "@/features/customers/components/customer-ui";
import type { Customer } from "@/features/customers/schema";
import { useCustomers } from "@/features/customers/use-customers";
import { bySchedule, formatDue } from "@/features/follow-ups/dates";
import { useToday } from "@/features/follow-ups/use-today";
import { panel } from "@/features/properties/components/property-ui";
import type { Property } from "@/features/properties/schema";
import { useInventory } from "@/features/properties/use-inventory";
import { useFollowUps } from "@/features/follow-ups/components/follow-up-section";
import { useMembers } from "@/features/team/use-members";
import { isPast } from "../logic";
import { outcomes, type Visit } from "../schema";
import { useVisits } from "../use-visits";
import {
  BookVisit,
  NextFollowUpOffer,
  UpdateVisit,
  VisitConfirmation,
} from "./visit-actions";

type Row = {
  visit: Visit;
  customer: Customer;
  property?: Property;
};

function Rows({
  rows,
  heading,
  show,
  today,
  onRecorded,
  team,
  visits,
}: {
  team: ReturnType<typeof useMembers>;
  visits: readonly Visit[];
  rows: Row[];
  heading: string;
  /** Which side of the visit to name; the page already shows the other. */
  show: "property" | "customer";
  today: string;
  onRecorded: (customerId: string) => void;
}) {
  if (!rows.length) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold">{heading}</h3>
      <ul aria-label={heading} className="mt-1 divide-y divide-border">
        {rows.map(({ visit, customer, property }) => (
          <li
            key={visit.id}
            className="flex flex-col gap-2 py-3 text-sm md:flex-row md:items-center md:justify-between"
          >
            <div className="min-w-0">
              <p className="break-words font-semibold">
                {show === "customer" ? (
                  <Link href={customerUrl(customer.id)}>{customer.name}</Link>
                ) : property ? (
                  <Link href={`/properties/${property.id}`}>
                    {property.title}
                  </Link>
                ) : (
                  "Property"
                )}
              </p>
              <p className="text-muted-foreground">
                {formatDue(visit.date, visit.time)} · {team.name(visit.agentId)}
              </p>
              <p className={visit.outcome ? "" : "text-muted-foreground"}>
                {visit.outcome
                  ? outcomes[visit.outcome]
                  : visit.date < today
                    ? "Needs an outcome"
                    : "Scheduled"}
              </p>
              {visit.outcomeNote && (
                <p className="break-words text-muted-foreground">
                  {visit.outcomeNote}
                </p>
              )}
            </div>
            {!visit.outcome && (
              <div className="flex flex-wrap gap-2">
                <UpdateVisit
                  visit={visit}
                  customerName={customer.name}
                  onRecorded={onRecorded}
                  team={team}
                  visits={visits}
                />
                <UpdateVisit
                  move
                  visit={visit}
                  customerName={customer.name}
                  onRecorded={onRecorded}
                  team={team}
                  visits={visits}
                />
                {property && (
                  <VisitConfirmation
                    visit={visit}
                    customer={customer}
                    property={property}
                    team={team}
                  />
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function VisitHistory({
  rows,
  show,
  customerName,
  team,
  visits,
  followUps,
}: {
  team: ReturnType<typeof useMembers>;
  visits: readonly Visit[];
  followUps: ReturnType<typeof useFollowUps>;
  rows: Row[];
  show: "property" | "customer";
  customerName: (id: string) => string;
}) {
  const today = useToday();
  const [offer, setOffer] = useState<string>();
  const sorted = [...rows].sort((a, b) => bySchedule(a.visit, b.visit));
  const props = { show, today, onRecorded: setOffer, team, visits };
  return (
    <>
      <Rows
        {...props}
        heading="Scheduled visits"
        rows={sorted.filter((row) => !isPast(row.visit, today))}
      />
      <Rows
        {...props}
        heading="Past visits"
        rows={sorted.filter((row) => isPast(row.visit, today)).reverse()}
      />
      {!rows.length && (
        <p className="text-sm text-muted-foreground">No visits yet.</p>
      )}
      {offer && (
        <NextFollowUpOffer
          customerId={offer}
          customerName={customerName(offer)}
          onClose={() => setOffer(undefined)}
          team={team}
          followUps={followUps.status === "ready" ? followUps.data : undefined}
        />
      )}
    </>
  );
}

export function CustomerVisits({
  customer,
  properties,
}: {
  customer: Customer;
  properties: readonly Property[];
}) {
  const state = useVisits();
  const team = useMembers();
  const followUps = useFollowUps();
  const byId = new Map(properties.map((item) => [item.id, item]));
  return (
    <section aria-labelledby="visits" className={`${panel} space-y-4 p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="visits" className="font-semibold">
          Site visits
        </h2>
        {!customer.archivedAt && (
          <BookVisit
            customer={customer}
            properties={properties}
            team={team}
            visits={state.status === "ready" ? state.data : []}
          />
        )}
      </div>
      {customer.archivedAt ? (
        <p className="text-sm text-muted-foreground">
          Visits are hidden while this customer is archived.
        </p>
      ) : state.status === "loading" ? (
        <p className="text-sm text-muted-foreground">Loading visits…</p>
      ) : state.status === "error" ? (
        <p role="alert" className="text-sm text-destructive">
          Visits could not be loaded.
        </p>
      ) : (
        <VisitHistory
          show="property"
          customerName={() => customer.name}
          team={team}
          visits={state.data}
          followUps={followUps}
          rows={state.data
            .filter((visit) => visit.customerId === customer.id)
            .map((visit) => ({
              visit,
              customer,
              property: byId.get(visit.propertyId),
            }))}
        />
      )}
    </section>
  );
}

export function PropertyVisits({ propertyId }: { propertyId: string }) {
  const state = useVisits();
  const team = useMembers();
  const followUps = useFollowUps();
  const customers = useCustomers();
  const inventory = useInventory();
  const property =
    inventory.status === "ready"
      ? inventory.data.find((item) => item.id === propertyId)
      : undefined;
  // Archived customers' visits are hidden.
  const active = new Map(
    customers.status === "ready"
      ? customers.data
          .filter(({ customer }) => !customer.archivedAt)
          .map(({ customer }) => [customer.id, customer])
      : [],
  );
  return (
    <section
      aria-labelledby="property-visits"
      className={`${panel} space-y-4 p-5`}
    >
      <h2 id="property-visits" className="font-semibold">
        Site visits
      </h2>
      {state.status === "error" || customers.status === "error" ? (
        <p role="alert" className="text-sm text-destructive">
          Visits could not be loaded.
        </p>
      ) : state.status !== "ready" || customers.status !== "ready" ? (
        <p className="text-sm text-muted-foreground">Loading visits…</p>
      ) : (
        <VisitHistory
          show="customer"
          team={team}
          visits={state.data}
          followUps={followUps}
          customerName={(id) => active.get(id)?.name ?? "Customer"}
          rows={state.data.flatMap((visit) => {
            const customer = active.get(visit.customerId);
            return visit.propertyId === propertyId && customer
              ? [{ visit, customer, property }]
              : [];
          })}
        />
      )}
    </section>
  );
}
