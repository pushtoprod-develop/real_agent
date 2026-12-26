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
import { MatchingPage } from "@/features/matching/components/matching-page";
import { customerRepository } from "@/features/customers/repository";
import { propertyRepository } from "@/features/properties/repository";
import type { PropertyInput } from "@/features/properties/schema";
const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
beforeEach(() => {
  localStorage.clear();
  loadTestFixtures();
});
afterEach(cleanup);

const listing: PropertyInput = {
  title: "Sample Matched Flat",
  city: "Pune",
  locality: "Wakad",
  bhk: 2,
  priceInr: 7_800_000,
  transactionType: "SALE",
  propertyType: "FLAT",
  availability: "AVAILABLE",
};
let buyers = 0;
async function buyer(name: string) {
  return customerRepository.create({
    customer: {
      name,
      phone: `+1202555017${buyers++ % 10}`,
      status: "NEW",
      internalNotes: "Hidden customer note",
    },
    requirement: {
      transactionType: "BUY",
      propertyType: "FLAT",
      city: "Pune",
      preferredLocalities: ["Wakad"],
      preferredBhks: [2],
      maximumBudgetInr: 8_500_000,
    },
  });
}
test("shortlists across filters, previews an edited message, clears selection and resets when switching customer", async () => {
  const first = await buyer("First Buyer");
  const second = await buyer("Second Buyer");
  await propertyRepository.create({ ...listing, ownerName: "Hidden owner" });
  await propertyRepository.create({ ...listing, title: "Second Matched Flat" });
  const user = userEvent.setup();
  const view = render(<MatchingPage customerId={first.customer.id} />);
  await user.click(
    await screen.findByRole("checkbox", {
      name: "Shortlist Sample Matched Flat",
    }),
  );
  await user.click(
    screen.getByRole("checkbox", { name: "Shortlist Second Matched Flat" }),
  );
  expect(
    screen.getByRole("heading", { name: "Shortlist · 2 selected" }),
  ).toBeTruthy();
  await user.click(screen.getByText("Result filters"));
  await user.selectOptions(screen.getByLabelText("Classification"), "LOW");
  expect(screen.getByText("2 outside the current results")).toBeTruthy();
  await user.click(
    screen.getByRole("button", { name: "Prepare WhatsApp Message" }),
  );
  const dialog = await screen.findByRole("dialog");
  const field = within(dialog).getByLabelText("Message") as HTMLTextAreaElement;
  expect(field.value).toContain("Sample Matched Flat");
  expect(field.value).not.toMatch(/Hidden owner|Hidden customer note/);
  expect(
    within(dialog)
      .getByRole("link", { name: "Open WhatsApp" })
      .getAttribute("href"),
  ).toMatch(/^https:\/\/wa\.me\/\?text=/);
  fireEvent.change(field, { target: { value: "Updated preview text" } });
  const clipboard = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockRejectedValue(new Error("denied"));
  try {
    await user.click(
      within(dialog).getByRole("button", { name: "Copy Message" }),
    );
    expect(
      await within(dialog).findByText(/Clipboard access is unavailable/),
    ).toBeTruthy();
    expect(field.selectionEnd - field.selectionStart).toBe(field.value.length);
  } finally {
    clipboard.mockRestore();
  }
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await user.click(screen.getByRole("button", { name: "Clear Filters" }));
  await user.click(screen.getByRole("button", { name: "Select all visible" }));
  expect(
    (
      screen.getByRole("checkbox", {
        name: "Shortlist Second Matched Flat",
      }) as HTMLInputElement
    ).checked,
  ).toBe(true);
  await user.click(screen.getByRole("button", { name: "Clear selection" }));
  expect(
    (
      screen.getByRole("checkbox", {
        name: "Shortlist Second Matched Flat",
      }) as HTMLInputElement
    ).checked,
  ).toBe(false);
  await user.click(
    screen.getByRole("checkbox", { name: "Shortlist Sample Matched Flat" }),
  );
  view.rerender(<MatchingPage customerId={second.customer.id} />);
  await waitFor(() =>
    expect(
      (
        screen.getByRole("checkbox", {
          name: "Shortlist Sample Matched Flat",
        }) as HTMLInputElement
      ).checked,
    ).toBe(false),
  );
});

test("reconciles an open shortlist when a property becomes reserved", async () => {
  const record = await buyer("Test Buyer");
  const property = await propertyRepository.create(listing);
  const notices: string[] = [];
  const spy = (event: Event) =>
    notices.push((event as CustomEvent<string>).detail);
  window.addEventListener("propvia:inventory-notice", spy);
  try {
    const user = userEvent.setup();
    render(<MatchingPage customerId={record.customer.id} />);
    await user.click(
      await screen.findByRole("checkbox", {
        name: "Shortlist Sample Matched Flat",
      }),
    );
    await propertyRepository.update(property.id, {
      ...listing,
      availability: "RESERVED",
    });
    await waitFor(() =>
      expect(
        screen.queryByRole("checkbox", {
          name: "Shortlist Sample Matched Flat",
        }),
      ).toBeNull(),
    );
    expect(
      screen.queryByRole("button", { name: "Prepare WhatsApp Message" }),
    ).toBeNull();
    expect(notices[0]).toMatch(/1 property was removed/);
  } finally {
    window.removeEventListener("propvia:inventory-notice", spy);
  }
});
