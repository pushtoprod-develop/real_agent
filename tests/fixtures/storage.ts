import { seedProperties } from "./properties";
import { seedCustomers, seedRequirements } from "./customers";

export const testStorage = {
  "propvia:properties:v1": JSON.stringify({
    version: 1,
    properties: seedProperties,
  }),
  "propvia:customers:v1": JSON.stringify({
    version: 1,
    customers: seedCustomers,
    requirements: seedRequirements,
  }),
};

export function loadTestFixtures() {
  for (const [key, value] of Object.entries(testStorage))
    localStorage.setItem(key, value);
}
