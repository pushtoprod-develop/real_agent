import { expect, test } from "vitest";
import {
  propertyRepository,
  STORAGE_KEY,
} from "@/features/properties/repository";
import {
  customerRepository,
  CUSTOMER_KEY,
} from "@/features/customers/repository";
import { seedProperties } from "../fixtures/properties";
import { seedCustomers, seedRequirements } from "../fixtures/customers";

test("starts empty and removes only previously bundled demo IDs from saved data", async () => {
  localStorage.clear();
  expect(await propertyRepository.list()).toMatchObject({ total: 0 });
  expect(await customerRepository.list()).toEqual([]);
  const property = seedProperties[0];
  const customer = seedCustomers[0];
  const requirement = seedRequirements[0];
  const demoCustomerId = customer.id.replace("354aa61c", "254aa61c");
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      properties: [
        property,
        {
          ...property,
          id: property.id.replace("589b9d89", "489b9d89"),
          title: "Edited sample",
        },
      ],
    }),
  );
  localStorage.setItem(
    CUSTOMER_KEY,
    JSON.stringify({
      version: 1,
      customers: [customer, { ...customer, id: demoCustomerId }],
      requirements: [
        requirement,
        { ...requirement, id: crypto.randomUUID(), customerId: demoCustomerId },
      ],
    }),
  );
  expect(
    (await propertyRepository.list()).items.map((item) => item.id),
  ).toEqual([property.id]);
  expect((await customerRepository.list())[0]?.requirement?.id).toBe(
    requirement.id,
  );
  expect(
    JSON.parse(localStorage.getItem(STORAGE_KEY)!).properties,
  ).toHaveLength(1);
  expect(
    JSON.parse(localStorage.getItem(CUSTOMER_KEY)!).customers,
  ).toHaveLength(1);
  expect(
    JSON.parse(localStorage.getItem(CUSTOMER_KEY)!).requirements,
  ).toHaveLength(1);
});
