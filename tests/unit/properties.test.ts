import { loadTestFixtures } from "../fixtures/storage";
import { beforeEach, expect, test, vi } from "vitest";
import { seedProperties } from "../fixtures/properties";
import { propertyKey } from "@/features/properties/duplicates";
import { exactRupees, formatPrice } from "@/features/properties/format";
import { queryProperties } from "@/features/properties/query";
import {
  propertyRepository,
  resetDemoInventory,
  STORAGE_KEY,
} from "@/features/properties/repository";
import {
  propertyInputSchema,
  parseRupees,
  type PropertyInput,
} from "@/features/properties/schema";

const input: PropertyInput = {
  title: "  Test Listing  ",
  city: "Pune",
  locality: "Baner",
  transactionType: "SALE",
  propertyType: "FLAT",
  availability: "AVAILABLE",
  priceInr: 7_500_000,
  bhk: 2,
};

beforeEach(() => {
  window.localStorage.clear();
  loadTestFixtures();
});

test("normalises required fields, optional blanks and phone formats", () => {
  expect(
    propertyInputSchema.parse({
      ...input,
      ownerName: "  ",
      ownerPhone: "+91 98765 43210",
    }),
  ).toMatchObject({
    title: "Test Listing",
    ownerName: undefined,
    ownerPhone: "+919876543210",
  });
  for (const fields of [
    { title: " " },
    { city: "" },
    { locality: "" },
    { ownerPhone: "1234" },
    { availability: "unknown" },
  ]) {
    expect(propertyInputSchema.safeParse({ ...input, ...fields }).success).toBe(
      false,
    );
  }
});

test("enforces applicable BHK and positive measurements and clears irrelevant data", () => {
  expect(
    propertyInputSchema.safeParse({ ...input, bhk: undefined }).success,
  ).toBe(false);
  expect(
    propertyInputSchema.safeParse({ ...input, carpetAreaSqft: -1 }).success,
  ).toBe(false);
  expect(
    propertyInputSchema.parse({
      ...input,
      propertyType: "PLOT",
      furnishing: "FURNISHED",
      carpetAreaSqft: 800,
      landAreaSqft: 1500,
    }),
  ).toMatchObject({
    bhk: undefined,
    furnishing: undefined,
    carpetAreaSqft: undefined,
    landAreaSqft: 1500,
  });
});

test("accepts only safe positive whole INR values and formats Indian prices", () => {
  for (const priceInr of [
    0,
    -1,
    1.5,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
    NaN,
  ]) {
    expect(propertyInputSchema.safeParse({ ...input, priceInr }).success).toBe(
      false,
    );
    expect(formatPrice(priceInr, "SALE")).toBe("—");
  }
  expect(parseRupees("₹78,00,000")).toBe(7_800_000);
  expect(parseRupees("7,800,000")).toBe(7_800_000);
  expect(parseRupees("1e5")).toBeNaN();
  expect(formatPrice(25_000, "RENT")).toBe("₹25,000/month");
  expect(formatPrice(99_999, "SALE")).toBe("₹99,999");
  expect(formatPrice(100_000, "SALE")).toBe("₹1 Lakh");
  expect(formatPrice(7_500_000, "SALE")).toBe("₹75 Lakh");
  expect(formatPrice(10_000_000, "SALE")).toBe("₹1 Cr");
  expect(formatPrice(12_500_000, "SALE")).toBe("₹1.25 Cr");
  expect(exactRupees(12_500_001)).toBe("₹1,25,00,001");
});

test("combines inventory filters, normalises search and excludes owner fields", () => {
  const sample = seedProperties[1];
  const result = queryProperties(seedProperties, {
    search: "  ORCHID   TERRACES  ",
    city: "pune",
    locality: " BANER ",
    transactionType: sample.transactionType,
    propertyType: sample.propertyType,
    availability: sample.availability,
    bhk: sample.bhk,
    furnishing: sample.furnishing,
    minPrice: sample.priceInr,
    maxPrice: sample.priceInr,
  });
  expect(result.items.map(({ id }) => id)).toEqual([sample.id]);
  expect(
    queryProperties(seedProperties, { search: sample.ownerName }).total,
  ).toBe(0);
  expect(queryProperties(seedProperties, { scope: "archived" }).total).toBe(4);
});

test("sorts and paginates deterministically and reconciles out-of-range pages", () => {
  const result = queryProperties(seedProperties, {
    page: 50,
    pageSize: 10,
    sort: "oldest",
  });
  expect(result).toMatchObject({ total: 30, page: 3, pageCount: 3 });
  expect(result.items.at(-1)?.id).toBe(seedProperties[0].id);
  const sorted = queryProperties(seedProperties, {
    sort: "price-desc",
    transactionType: "SALE",
  }).items;
  expect(sorted.map(({ priceInr }) => priceInr)).toEqual(
    sorted.map(({ priceInr }) => priceInr).sort((a, b) => b - a),
  );
  const [a, b] = seedProperties;
  expect(
    queryProperties([{ ...b, createdAt: a.createdAt }, a]).items[0].id,
  ).toBe(a.id);
});

test("creates, updates, archives and restores persisted properties and statistics", async () => {
  const start = await propertyRepository.getStatistics();
  expect(start).toEqual({ total: 30, available: 22, sale: 20, rent: 10 });
  const property = await propertyRepository.create(input);
  expect(property.id).toMatch(/^[a-f\d-]{36}$/);
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).properties[0].id).toBe(
    property.id,
  );
  expect(await propertyRepository.getById(property.id)).toEqual(property);
  const updated = await propertyRepository.update(property.id, {
    ...input,
    availability: "CLOSED",
    priceInr: 8_000_000,
  });
  expect(updated).toMatchObject({
    id: property.id,
    agencyId: property.agencyId,
    createdAt: property.createdAt,
    priceInr: 8_000_000,
  });
  expect((await propertyRepository.getStatistics()).total).toBe(31);
  await propertyRepository.archive(property.id);
  expect(
    (await propertyRepository.getById(property.id))?.archivedAt,
  ).toBeTruthy();
  expect(await propertyRepository.getStatistics()).toEqual(start);
  expect((await propertyRepository.list({ scope: "archived" })).total).toBe(5);
  await expect(
    propertyRepository.update(property.id, input),
  ).rejects.toMatchObject({ code: "conflict" });
  expect(await propertyRepository.restore(property.id)).toMatchObject({
    archivedAt: null,
    availability: "CLOSED",
  });
  expect((await propertyRepository.getStatistics()).total).toBe(31);
});

test("preserves malformed or outdated data until explicit reset and reports storage failures", async () => {
  for (const invalid of [
    "{",
    '{"version":2,"properties":[]}',
    '{"version":1,"properties":[{}]}',
  ]) {
    localStorage.setItem(STORAGE_KEY, invalid);
    await expect(propertyRepository.list()).rejects.toMatchObject({
      code: "corrupt",
    });
    await expect(propertyRepository.create(input)).rejects.toMatchObject({
      code: "corrupt",
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(invalid);
  }
  await resetDemoInventory();
  expect((await propertyRepository.list()).total).toBe(0);
  const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("Denied", "SecurityError");
  });
  try {
    await expect(propertyRepository.list()).rejects.toMatchObject({
      code: "storage",
    });
  } finally {
    spy.mockRestore();
  }
});

test("the same listing cannot be added twice, whatever the spacing or case", async () => {
  const first = await propertyRepository.create(input);
  await expect(
    propertyRepository.create({
      ...input,
      title: "test   LISTING",
      locality: " baner ",
      priceInr: 9_000_000,
    }),
  ).rejects.toMatchObject({ code: "conflict" });
  // A different BHK or society is a different property.
  const other = await propertyRepository.create({ ...input, bhk: 3 });
  await propertyRepository.create({ ...input, societyName: "Cedar Court" });
  // Editing onto another listing is rejected; keeping your own identity is fine.
  await expect(
    propertyRepository.update(other.id, { ...input, bhk: 2 }),
  ).rejects.toMatchObject({ code: "conflict" });
  await propertyRepository.update(first.id, { ...input, priceInr: 8_000_000 });
  expect(propertyKey(first)).toBe(
    propertyKey({ ...first, title: "TEST listing" }),
  );
});
