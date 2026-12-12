import { loadTestFixtures } from "../fixtures/storage";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CustomerForm } from "@/features/customers/components/customer-form";
import { CustomerList } from "@/features/customers/components/customer-list";
import { CustomerActions } from "@/features/customers/components/customer-ui";
import { customerRepository } from "@/features/customers/repository";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
afterEach(cleanup);
beforeEach(() => {
  push.mockClear();
  localStorage.clear();
  loadTestFixtures();
});

test("validates a customer and saves multiple preferences before navigating to matching", async () => {
  const user = userEvent.setup();
  render(<CustomerForm />);
  await user.click(screen.getByRole("button", { name: "Save Customer" }));
  expect(await screen.findByText("Customer name is required.")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Customer name"), {
    target: { value: "Workflow Buyer" },
  });
  fireEvent.change(screen.getByLabelText("Mobile number"), {
    target: { value: "+12025550191" },
  });
  await user.click(await screen.findByRole("checkbox", { name: "Wakad" }));
  await user.click(screen.getByRole("checkbox", { name: "Baner" }));
  await user.click(screen.getByRole("checkbox", { name: "2 BHK" }));
  await user.click(screen.getByRole("checkbox", { name: "3 BHK" }));
  fireEvent.change(screen.getByLabelText("Maximum purchase budget (₹)"), {
    target: { value: "85,00,000" },
  });
  await user.click(screen.getByRole("button", { name: "Save & Find Matches" }));
  await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
  const [record] = await customerRepository.list({ search: "Workflow Buyer" });
  expect(record.requirement).toMatchObject({
    preferredLocalities: ["Wakad", "Baner"],
    preferredBhks: [2, 3],
    maximumBudgetInr: 8_500_000,
  });
  expect(push).toHaveBeenCalledWith(
    `/matching?customerId=${record.customer.id}`,
  );
});

test("prepopulates edit data and clears preferences and budgets when their meaning changes", async () => {
  const [record] = await customerRepository.list({ search: "Isha" });
  const user = userEvent.setup();
  render(<CustomerForm record={record} />);
  expect(
    (screen.getByLabelText("Customer name") as HTMLInputElement).value,
  ).toBe(record.customer.name);
  expect(screen.getByText(/Selected: Wakad/)).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Property type"), "PLOT");
  expect(screen.queryByText("Preferred BHK configurations")).toBeNull();
  expect(screen.queryByLabelText("Furnishing preference")).toBeNull();
  expect(screen.getByLabelText("Minimum land area (sq ft)")).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Transaction type"), "RENT");
  expect(
    (screen.getByLabelText("Maximum monthly rent (₹)") as HTMLInputElement)
      .value,
  ).toBe("");
});

test("customer search and filters handle no results and archive requires confirmation", async () => {
  const user = userEvent.setup();
  render(<CustomerList />);
  expect(await screen.findByText("16 customers found")).toBeTruthy();
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "Isha" },
  });
  expect(await screen.findByText("1 customer found")).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Customer status"), "LOST");
  expect(await screen.findByText("No customers match this view")).toBeTruthy();
  cleanup();
  const [record] = await customerRepository.list({ search: "Isha" });
  render(<CustomerActions customer={record.customer} hasRequirement />);
  await user.click(screen.getByRole("button", { name: "Archive Customer" }));
  const dialog = await screen.findByRole("dialog");
  expect(
    (await customerRepository.getById(record.customer.id))?.customer.archivedAt,
  ).toBeNull();
  await user.click(
    within(dialog).getByRole("button", { name: "Archive customer" }),
  );
  await waitFor(async () =>
    expect(
      (await customerRepository.getById(record.customer.id))?.customer
        .archivedAt,
    ).toBeTruthy(),
  );
});
