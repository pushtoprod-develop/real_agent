import { loadTestFixtures } from "../fixtures/storage";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { customerRepository } from "@/features/customers/repository";
import { TodayList } from "@/features/dashboard/today";
import { todayInIndia } from "@/features/follow-ups/dates";
import { followUpRepository } from "@/features/follow-ups/repository";
import { DEMO_USER_ID } from "@/features/properties/constants";
import { propertyRepository } from "@/features/properties/repository";
import {
  CustomerVisits,
  PropertyVisits,
} from "@/features/visits/components/visit-list";
import { clashes } from "@/features/visits/logic";
import { visitRepository } from "@/features/visits/repository";
import { visitMessage } from "@/features/visits/whatsapp";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  loadTestFixtures();
});

async function setup() {
  const [{ customer }] = await customerRepository.list();
  const [property] = (await propertyRepository.list()).items.filter(
    (item) => !item.archivedAt,
  );
  return { customer, property };
}
const slot = (date: string, time = "10:00") => ({
  date,
  time,
  agentId: DEMO_USER_ID,
});

test("books, moves, cancels and completes, keeping each step", async () => {
  const { customer, property } = await setup();
  const booking = { customerId: customer.id, propertyId: property.id };
  await visitRepository.book({ ...booking, ...slot("2030-01-01") });
  let [visit] = await visitRepository.list();
  await visitRepository.record(visit.id, {
    outcome: "RESCHEDULED",
    note: "",
    next: slot("2030-01-02", "11:30"),
  });
  [visit] = (await visitRepository.list()).filter((item) => !item.outcome);
  expect(visit).toMatchObject({ date: "2030-01-02", time: "11:30" });
  await visitRepository.record(visit.id, {
    outcome: "CANCELLED",
    note: "",
    next: null,
  });
  await visitRepository.book({ ...booking, ...slot("2030-01-03") });
  [visit] = (await visitRepository.list()).filter((item) => !item.outcome);
  await visitRepository.record(visit.id, {
    outcome: "INTERESTED",
    note: "",
    next: null,
  });
  expect(
    (await visitRepository.list()).map((item) => item.outcome).sort(),
  ).toEqual(["CANCELLED", "INTERESTED", "RESCHEDULED"]);
});

test("finds clashes for the same agent within an hour only", async () => {
  const { customer, property } = await setup();
  await visitRepository.book({
    customerId: customer.id,
    propertyId: property.id,
    ...slot("2030-01-01"),
  });
  const visits = await visitRepository.list();
  expect(clashes(visits, slot("2030-01-01", "10:45"))).toHaveLength(1);
  expect(clashes(visits, slot("2030-01-01", "11:00"))).toHaveLength(0);
  expect(clashes(visits, slot("2030-01-02"))).toHaveLength(0);
  expect(
    clashes(visits, { ...slot("2030-01-01"), agentId: null }),
  ).toHaveLength(0);
  expect(clashes(visits, slot("2030-01-01"), visits[0].id)).toHaveLength(0);
});

test("warns about a clash in the booking form and still saves", async () => {
  const { customer, property } = await setup();
  await visitRepository.book({
    customerId: customer.id,
    propertyId: property.id,
    ...slot("2030-01-01"),
  });
  const user = userEvent.setup();
  render(<CustomerVisits customer={customer} properties={[property]} />);
  await user.click(screen.getByRole("button", { name: "Book visit" }));
  const dialog = screen.getByRole("dialog");
  await user.selectOptions(
    within(dialog).getByLabelText("Property"),
    property.id,
  );
  await user.type(within(dialog).getByLabelText("Visit date"), "2030-01-01");
  await user.type(within(dialog).getByLabelText("Visit time"), "10:30");
  expect(within(dialog).getByRole("status").textContent).toContain(
    "already has a visit",
  );
  await user.click(within(dialog).getByRole("button", { name: "Save visit" }));
  expect(await visitRepository.list()).toHaveLength(2);
});

test("keeps owner details, notes and the address out of the confirmation", async () => {
  const { property } = await setup();
  // Everything private is present on the record the message is built from.
  const listing = {
    ...property,
    ownerName: "Secret Owner",
    ownerPhone: "+919999999999",
    internalNotes: "Secret note",
    address: "Flat 12, Secret Lane",
    societyName: "Secret Towers",
  };
  const message = visitMessage({
    customerName: "Asha",
    property: listing,
    date: "2030-01-01",
    time: "17:30",
    agent: "agent@example.test",
    agency: "Prime Properties",
  });
  expect(message).toContain(property.title);
  expect(message).toContain("5:30 pm");
  expect(message).not.toMatch(/Secret|9999999999|@/);
});

test("shows today's visit with follow-ups, records it and offers the next follow-up", async () => {
  const { customer, property } = await setup();
  await visitRepository.book({
    customerId: customer.id,
    propertyId: property.id,
    ...slot(todayInIndia()),
  });
  const user = userEvent.setup();
  render(
    <TodayList
      customers={await customerRepository.list({ scope: "all" })}
      properties={[property]}
    />,
  );
  const today = await screen.findByRole("list", { name: "Today" });
  expect(within(today).getByText(/Site visit:/)).toBeTruthy();
  await user.click(
    within(today).getByRole("button", { name: /Record visit outcome/ }),
  );
  await user.selectOptions(screen.getByLabelText("Outcome"), "NO_SHOW");
  await user.click(screen.getByRole("button", { name: "Save" }));
  const offer = await screen.findByRole("dialog", {
    name: "Set the next follow-up?",
  });
  await user.type(within(offer).getByLabelText("Date"), "2030-02-02");
  await user.click(
    within(offer).getByRole("button", { name: "Save follow-up" }),
  );
  expect(await followUpRepository.list()).toMatchObject([
    { customerId: customer.id, dueDate: "2030-02-02" },
  ]);
});

test("lists past visits on the property page, hides archived customers and removes deleted ones", async () => {
  const { customer, property } = await setup();
  await visitRepository.book({
    customerId: customer.id,
    propertyId: property.id,
    ...slot("2020-01-01"),
  });
  render(<PropertyVisits propertyId={property.id} />);
  const past = await screen.findByRole("list", { name: "Past visits" });
  expect(within(past).getByText(customer.name)).toBeTruthy();
  expect(within(past).getByText("Needs an outcome")).toBeTruthy();
  await customerRepository.archive(customer.id);
  expect(await screen.findByText("No visits yet.")).toBeTruthy();
  await customerRepository.delete(customer.id);
  expect(await visitRepository.list()).toEqual([]);
});
