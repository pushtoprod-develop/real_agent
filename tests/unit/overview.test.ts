import { loadTestFixtures } from "../fixtures/storage";
import { expect, test } from "vitest";
import { getOverview } from "@/features/dashboard/overview";
import { customerRepository } from "@/features/customers/repository";
import { seedProperties } from "../fixtures/properties";

test("aggregates live inventory and accounts for all active customers by match coverage", async () => {
  localStorage.clear();
  loadTestFixtures();
  const customers = await customerRepository.list({ scope: "all" });
  const result = getOverview(seedProperties, customers);
  expect(result).toMatchObject({
    total: 30,
    sale: 20,
    rent: 10,
    available: 22,
    active: 16,
  });
  expect(result.strong).toBeGreaterThan(0);
  expect(result.other).toBeGreaterThan(0);
  expect(result.none).toBeGreaterThan(0);
  expect(result.noRequirement).toBe(2);
  expect(
    result.strong + result.other + result.none + result.noRequirement,
  ).toBe(result.active);
  expect(getOverview([], customers)).toMatchObject({
    strong: 0,
    other: 0,
    none: 14,
    noRequirement: 2,
  });
});
