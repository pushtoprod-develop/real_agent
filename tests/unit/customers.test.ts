import { loadTestFixtures } from "../fixtures/storage";
import { beforeEach, expect, test, vi } from "vitest";
import {
  CUSTOMER_KEY,
  customerRepository,
  queryCustomers,
  resetDemoCustomers,
} from "@/features/customers/repository";
import {
  customerInput,
  internationalPhone,
  type CustomerInput,
} from "@/features/customers/schema";

export const example: CustomerInput = {
  customer: {
    name: "  Test Buyer  ",
    phone: "98765 43210",
    status: "INTERESTED",
    email: "buyer@example.test",
  },
  requirement: {
    transactionType: "BUY",
    propertyType: "FLAT",
    city: "Pune",
    preferredLocalities: ["Wakad", " BANER ", "waKAD"],
    preferredBhks: [3, 2, 2],
    minimumBudgetInr: 7_000_000,
    maximumBudgetInr: 8_500_000,
  },
};
beforeEach(() => {
  localStorage.clear();
  loadTestFixtures();
});

test("normalises identity and multiple preferences; rejects invalid contact, budgets and values", () => {
  const result = customerInput.parse(example);
  expect(result.customer).toMatchObject({
    name: "Test Buyer",
    phone: "+919876543210",
  });
  expect(
    result.requirement.preferredLocalities.map((value) => value.toLowerCase()),
  ).toEqual(["wakad", "baner"]);
  expect(result.requirement.preferredBhks).toEqual([2, 3]);
  expect(internationalPhone("+1 (202) 555-0101")).toBe("+12025550101");
  expect(internationalPhone("+91 12345 67890")).toBeUndefined();
  for (const customer of [
    { name: " " },
    { phone: "123456" },
    { email: "wrong" },
    { status: "UNKNOWN" },
  ]) {
    expect(
      customerInput.safeParse({
        ...example,
        customer: { ...example.customer, ...customer },
      }).success,
    ).toBe(false);
  }
  for (const requirement of [
    { maximumBudgetInr: 0 },
    { maximumBudgetInr: 4.5 },
    { maximumBudgetInr: Infinity },
    { maximumBudgetInr: Number.MAX_SAFE_INTEGER + 1 },
    { minimumBudgetInr: 9_000_000 },
    { minimumBudgetInr: -1 },
    { preferredLocalities: [] },
    { preferredBhks: [0] },
    { minimumCarpetAreaSqft: 0 },
  ]) {
    expect(
      customerInput.safeParse({
        ...example,
        requirement: { ...example.requirement, ...requirement },
      }).success,
    ).toBe(false);
  }
  expect(
    customerInput.parse({
      ...example,
      requirement: {
        ...example.requirement,
        propertyType: "PLOT",
        minimumLandAreaSqft: 900,
        minimumCarpetAreaSqft: 750,
        furnishingPreference: "FURNISHED",
      },
    }).requirement,
  ).toMatchObject({
    preferredBhks: [],
    minimumLandAreaSqft: 900,
    minimumCarpetAreaSqft: undefined,
    furnishingPreference: undefined,
  });
});

test("writes profiles and requirements together and preserves IDs through updates, archive and restore", async () => {
  const original = await customerRepository.getStatistics();
  const first = await customerRepository.create(example);
  const second = await customerRepository.create({
    ...example,
    customer: { ...example.customer, phone: "98765 43211" },
  });
  expect(second.customer.id).not.toBe(first.customer.id);
  expect(first.requirement).toMatchObject({
    customerId: first.customer.id,
    agencyId: first.customer.agencyId,
  });
  const updated = await customerRepository.update(first.customer.id, {
    ...example,
    customer: { ...example.customer, status: "NEW" },
  });
  expect(updated.customer).toMatchObject({
    id: first.customer.id,
    createdAt: first.customer.createdAt,
    status: "NEW",
  });
  expect(updated.requirement).toMatchObject({
    id: first.requirement?.id,
    createdAt: first.requirement?.createdAt,
  });
  await customerRepository.updateRequirement(first.customer.id, {
    ...example.requirement,
    maximumBudgetInr: 8_000_000,
  });
  expect(
    (await customerRepository.getActiveRequirement(first.customer.id))
      ?.maximumBudgetInr,
  ).toBe(8_000_000);
  await customerRepository.archive(first.customer.id);
  expect(
    await customerRepository.getActiveRequirement(first.customer.id),
  ).toBeNull();
  await expect(
    customerRepository.update(first.customer.id, example),
  ).rejects.toMatchObject({ code: "conflict" });
  expect(await customerRepository.getStatistics()).toMatchObject({
    active: original.active + 1,
  });
  await customerRepository.restore(first.customer.id);
  expect(await customerRepository.getById(first.customer.id)).toMatchObject({
    customer: { archivedAt: null, status: "NEW" },
    requirement: { id: first.requirement?.id },
  });
  expect(
    queryCustomers(await customerRepository.list(), {
      search: "(98765) 43210",
      status: "NEW",
      locality: "   BANER",
    }).map((item) => item.customer.id),
  ).toEqual([first.customer.id]);
});

test("rejects inconsistent ownership and failed writes without losing the previous data", async () => {
  const created = await customerRepository.create(example);
  const saved = localStorage.getItem(CUSTOMER_KEY)!;
  const failure = vi
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
  try {
    await expect(
      customerRepository.create({
        ...example,
        customer: { ...example.customer, phone: "98765 43299" },
      }),
    ).rejects.toMatchObject({ code: "storage" });
    expect(localStorage.getItem(CUSTOMER_KEY)).toBe(saved);
  } finally {
    failure.mockRestore();
  }
  for (const replacement of [
    "{",
    saved.replace(created.customer.id, "aa999999-1111-4111-9111-123456789abc"),
  ]) {
    localStorage.setItem(CUSTOMER_KEY, replacement);
    await expect(customerRepository.list()).rejects.toMatchObject({
      code: "corrupt",
    });
    expect(localStorage.getItem(CUSTOMER_KEY)).toBe(replacement);
  }
  await resetDemoCustomers();
  expect(await customerRepository.getStatistics()).toMatchObject({
    active: 0,
  });
});

test("one mobile number identifies one customer, including archived ones", async () => {
  const first = await customerRepository.create(example);
  // Same number in a different notation is still the same customer.
  await expect(
    customerRepository.create({
      ...example,
      customer: {
        ...example.customer,
        name: "Someone else",
        phone: "+91 98765-43210",
      },
    }),
  ).rejects.toMatchObject({ code: "conflict" });
  const other = await customerRepository.create({
    ...example,
    customer: { ...example.customer, phone: "9876543212" },
  });
  // Editing onto another customer's number is rejected; keeping your own is fine.
  await expect(
    customerRepository.update(other.customer.id, example),
  ).rejects.toMatchObject({ code: "conflict" });
  await customerRepository.update(first.customer.id, example);
  // An archived customer still owns the number, so they are restored, not re-added.
  await customerRepository.archive(first.customer.id);
  await expect(customerRepository.create(example)).rejects.toMatchObject({
    code: "conflict",
  });
});
