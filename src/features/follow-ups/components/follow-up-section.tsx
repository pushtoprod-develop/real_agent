"use client";
import type { Customer } from "@/features/customers/schema";
import { panel } from "@/features/properties/components/property-ui";
import { useMembers } from "@/features/team/use-members";
import { useRepository } from "@/lib/use-repository";
import { dueGroup, formatDay, formatDue, todayInIndia } from "../dates";
import { followUpRepository, subscribeFollowUps } from "../repository";
import { useToday } from "../use-today";
import { CompleteFollowUp, ScheduleFollowUp } from "./follow-up-actions";

export const useFollowUps = () =>
  useRepository(followUpRepository.list, subscribeFollowUps);

export function FollowUpSection({ customer }: { customer: Customer }) {
  const state = useFollowUps();
  const team = useMembers();
  const today = useToday();
  const mine =
    state.status === "ready"
      ? state.data.filter((item) => item.customerId === customer.id)
      : [];
  const next = mine.find((item) => !item.completedAt);
  const history = mine
    .filter((item) => item.completedAt)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!));
  return (
    <section aria-labelledby="follow-ups" className={`${panel} space-y-4 p-5`}>
      <h2 id="follow-ups" className="font-semibold">
        Follow-ups
      </h2>
      {customer.archivedAt ? (
        <p className="text-sm text-muted-foreground">
          Follow-ups are hidden while this customer is archived.
        </p>
      ) : state.status === "loading" ? (
        <p className="text-sm text-muted-foreground">Loading follow-ups…</p>
      ) : state.status === "error" ? (
        <p role="alert" className="text-sm text-destructive">
          Follow-ups could not be loaded.
        </p>
      ) : (
        <>
          {next ? (
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-muted p-3">
              <div className="min-w-0 text-sm">
                <p className="font-semibold">
                  {formatDue(next.dueDate, next.dueTime)}
                  {dueGroup(next.dueDate, today) === "overdue" && (
                    <span className="ml-2 text-destructive">Overdue</span>
                  )}
                </p>
                {next.note && <p className="break-words">{next.note}</p>}
                <p className="text-muted-foreground">
                  {team.name(next.assigneeId)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <CompleteFollowUp
                  followUp={next}
                  customerName={customer.name}
                />
                <ScheduleFollowUp
                  customerId={customer.id}
                  customerName={customer.name}
                  followUp={next}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                No follow-up scheduled.
              </p>
              <ScheduleFollowUp
                customerId={customer.id}
                customerName={customer.name}
              />
            </div>
          )}
          {history.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Past follow-ups</h3>
              <ul className="mt-2 divide-y divide-border">
                {history.map((item) => (
                  <li key={item.id} className="py-2 text-sm">
                    <p className="break-words font-medium">{item.result}</p>
                    <p className="break-words text-muted-foreground">
                      Due {formatDay(item.dueDate)} · done{" "}
                      {formatDay(todayInIndia(new Date(item.completedAt!)))} by{" "}
                      {team.name(item.completedBy)}
                      {item.note && ` · ${item.note}`}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
