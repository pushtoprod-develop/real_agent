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
import { seedProperties } from "../fixtures/properties";
import { InventoryPage } from "@/features/properties/components/inventory-page";
import { PropertyForm } from "@/features/properties/components/property-form";
import { PropertyActions } from "@/features/properties/components/property-actions";
import { PropertyStatus } from "@/features/properties/components/property-ui";
import { propertyRepository } from "@/features/properties/repository";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => {
  localStorage.clear();
  loadTestFixtures();
  push.mockClear();
});
afterEach(cleanup);

test("creation validates required data and clears residential fields for a plot", async () => {
  const user = userEvent.setup();
  render(<PropertyForm />);
  await user.click(screen.getByRole("button", { name: "Save Property" }));
  expect(await screen.findByText("Property title is required.")).toBeTruthy();
  await user.type(screen.getByLabelText("BHK configuration"), "3");
  await user.selectOptions(screen.getByLabelText("Property type"), "PLOT");
  expect(screen.queryByLabelText("BHK configuration")).toBeNull();
  expect(screen.queryByLabelText("Furnishing")).toBeNull();
  await user.type(
    screen.getByLabelText("Property title"),
    "Component Test Plot",
  );
  await user.type(screen.getByLabelText("Locality"), "Wakad");
  await user.type(screen.getByLabelText("Land area (sq ft)"), "1000");
  await user.type(screen.getByLabelText("Sale Price (₹)"), "78,00,000");
  await user.click(screen.getByRole("button", { name: "Save Property" }));
  await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
  const { items } = await propertyRepository.list({
    search: "Component Test Plot",
  });
  expect(items[0]).toMatchObject({
    landAreaSqft: 1000,
    bhk: undefined,
    priceInr: 7_800_000,
  });
});

test("edit prepopulates existing values and requires a new amount after transaction change", async () => {
  const user = userEvent.setup();
  const property = seedProperties[1];
  render(<PropertyForm property={property} />);
  expect(
    (screen.getByLabelText("Sale Price (₹)") as HTMLInputElement).value,
  ).toBe(String(property.priceInr));
  await user.selectOptions(screen.getByLabelText("Transaction type"), "RENT");
  expect(
    (screen.getByLabelText("Monthly Rent (₹)") as HTMLInputElement).value,
  ).toBe("");
  await user.click(screen.getByRole("button", { name: "Save Property" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(push).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText("Monthly Rent (₹)"), "25000");
  await user.click(screen.getByRole("button", { name: "Save Property" }));
  await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
  expect(await propertyRepository.getById(property.id)).toMatchObject({
    transactionType: "RENT",
    priceInr: 25_000,
  });
});

test("inventory handles search, filter interactions and no matches", async () => {
  const user = userEvent.setup();
  render(<InventoryPage />);
  expect(await screen.findByText("30 properties found")).toBeTruthy();
  await user.type(screen.getByRole("searchbox"), "Orchid Terraces");
  await waitFor(() =>
    expect(screen.queryByText("30 properties found")).toBeNull(),
  );
  await user.selectOptions(screen.getByLabelText("Transaction type"), "RENT");
  expect(
    await screen.findByText("No properties match your search"),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Remove filter Rent" }));
  await waitFor(() =>
    expect(screen.queryByText("No properties match your search")).toBeNull(),
  );
});

test("archive requires confirmation and keeps availability visible independently", async () => {
  const user = userEvent.setup();
  const property = seedProperties[0];
  render(
    <>
      <PropertyStatus property={property} />
      <PropertyActions property={property} />
    </>,
  );
  expect(screen.getByText("Available")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Archive Property" }));
  const dialog = await screen.findByRole("dialog");
  expect(
    (await propertyRepository.getById(property.id))?.archivedAt,
  ).toBeNull();
  await user.click(
    within(dialog).getByRole("button", { name: "Archive property" }),
  );
  await waitFor(async () =>
    expect(
      (await propertyRepository.getById(property.id))?.archivedAt,
    ).toBeTruthy(),
  );
  cleanup();
  const saved = (await propertyRepository.getById(property.id))!;
  render(<PropertyStatus property={saved} />);
  expect(screen.getByText("Archived")).toBeTruthy();
  expect(screen.getByText("Available")).toBeTruthy();
});
