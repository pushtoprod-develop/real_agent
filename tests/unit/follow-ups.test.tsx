import { loadTestFixtures } from "../fixtures/storage";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { customerRepository } from "@/features/customers/repository";
import { TodayList } from "@/features/dashboard/today";
import { FollowUpSection } from "@/features/follow-ups/components/follow-up-section";
import { dueGroup, formatDue, todayInIndia } from "@/features/follow-ups/dates";
import { followUpRepository } from "@/features/follow-ups/repository";
import { DEMO_USER_ID } from "@/features/properties/constants";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  loadTestFixtures();
});

const input = (dueDate: string, note = "Call") => ({
  dueDate,
  dueTime: null,
  note,
  assigneeId: DEMO_USER_ID,
});
const customers = () => customerRepository.list({ scope: "all" });

test("uses the date in India whatever the device's time zone", () => {
  // 20:00 UTC on 31 December is already 1 January in India.
  expect(todayInIndia(new Date("2026-12-31T20:00:00Z"))).toBe("2027-01-01");
  expect(todayInIndia(new Date("2026-12-31T18:29:00Z"))).toBe("2026-12-31");
  const original = process.env.TZ;
  for (const zone of ["America/Los_Angeles", "Pacific/Kiritimati", "UTC"]) {
    process.env.TZ = zone;
    expect(todayInIndia(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01-01");
    expect(formatDue("2027-01-01", "14:05")).toContain("2:05 pm");
  }
  process.env.TZ = original;
});

test("a missed follow-up stays overdue until it is completed or moved", async () => {
  const [{ customer }] = await customers();
  await followUpRepository.save(customer.id, input("2020-01-01"));
  let [item] = await followUpRepository.list();
  expect(dueGroup(item.dueDate, "2020-01-02")).toBe("overdue");
  expect(dueGroup(item.dueDate, "2030-06-01")).toBe("overdue");
  await followUpRepository.save(customer.id, input("2030-07-01"), item.id);
  [item] = await followUpRepository.list();
  expect(dueGroup(item.dueDate, "2030-06-01")).toBe("upcoming");
  await followUpRepository.complete(
    item.id,
    "Spoke to them",
    input("2030-08-01"),
    DEMO_USER_ID,
  );
  const all = await followUpRepository.list();
  expect(all.filter((x) => x.completedAt)).toMatchObject([
    { result: "Spoke to them" },
  ]);
  expect(all.filter((x) => !x.completedAt)).toMatchObject([
    { dueDate: "2030-08-01" },
  ]);
});

test("groups the Today list, filters Mine and Everyone, and shows unassigned", async () => {
  const [first, second, third] = await customers();
  await followUpRepository.save(first.customer.id, input("2020-01-01", "Late"));
  await followUpRepository.save(
    second.customer.id,
    input(todayInIndia(), "Now"),
  );
  // As after an agent leaves: the follow-up remains with nobody assigned.
  await followUpRepository.save(third.customer.id, {
    ...input("2099-01-01", "Later"),
    assigneeId: null,
  });
  const user = userEvent.setup();
  render(<TodayList customers={await customers()} />);
  const overdue = await screen.findByRole("list", { name: "Overdue" });
  expect(within(overdue).getByText("Late")).toBeTruthy();
  expect(
    within(screen.getByRole("list", { name: "Today" })).getByText("Now"),
  ).toBeTruthy();
  expect(screen.queryByText("Later")).toBeNull();
  expect(screen.getByText(/1 unassigned/)).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Everyone" }));
  const upcoming = screen.getByRole("list", { name: "Upcoming" });
  expect(within(upcoming).getByText(/Unassigned/)).toBeTruthy();
});

test("shows call and WhatsApp buttons beside a dialable name", async () => {
  const record = await customerRepository.create({
    customer: { name: "Dial Me", phone: "9812345678", status: "NEW" },
    requirement: (await customers())[0].requirement!,
  });
  await followUpRepository.save(record.customer.id, input(todayInIndia()));
  render(<TodayList customers={await customers()} />);
  expect(
    (await screen.findByRole("link", { name: "Call Dial Me" })).getAttribute(
      "href",
    ),
  ).toBe("tel:+919812345678");
  expect(
    screen.getByRole("link", { name: /WhatsApp Dial Me/ }).getAttribute("href"),
  ).toBe("https://wa.me/919812345678");
});

test("marks done with a result and the next date in one step, keeping history", async () => {
  const [{ customer }] = await customers();
  await followUpRepository.save(customer.id, input("2020-01-01", "First call"));
  const user = userEvent.setup();
  render(<FollowUpSection customer={customer} />);
  await user.click(
    await screen.findByRole("button", { name: /Mark follow-up done/ }),
  );
  const dialog = screen.getByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(within(dialog).getByRole("alert").textContent).toBe(
    "Record what happened.",
  );
  await user.type(within(dialog).getByLabelText("Result"), "Wants a visit");
  await user.type(within(dialog).getByLabelText("Next date"), "2099-03-04");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Past follow-ups")).toBeTruthy();
  expect(screen.getByText("Wants a visit")).toBeTruthy();
  expect(screen.getByText(/4 Mar/)).toBeTruthy();
});

test("archiving hides follow-ups and permanent deletion removes them", async () => {
  const [{ customer }] = await customers();
  await followUpRepository.save(customer.id, input("2020-01-01", "Hidden"));
  await customerRepository.archive(customer.id);
  render(<TodayList customers={await customers()} />);
  expect(await screen.findByText(/Nothing scheduled/)).toBeTruthy();
  expect(screen.queryByText("Hidden")).toBeNull();
  await expect(
    followUpRepository.save(customer.id, input("2030-01-01")),
  ).rejects.toThrow("Restore this customer first.");
  await customerRepository.delete(customer.id);
  expect(await followUpRepository.list()).toEqual([]);
});
