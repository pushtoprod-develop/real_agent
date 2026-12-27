import { loadTestFixtures } from "../fixtures/storage";
import { seedProperties } from "../fixtures/properties";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CustomerActions } from "@/features/customers/components/customer-ui";
import { customerRepository } from "@/features/customers/repository";
import type { CustomerRecord } from "@/features/customers/schema";
import { getOverview } from "@/features/dashboard/overview";
import { WorkspaceContext } from "@/features/workspace/context";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
afterEach(cleanup);
beforeEach(() => {
  push.mockClear();
  localStorage.clear();
  loadTestFixtures();
});

async function first() {
  const [record] = await customerRepository.list();
  return record;
}
function actions(record: CustomerRecord, isAdmin = true) {
  return render(
    <WorkspaceContext.Provider
      value={{
        agencyName: "A",
        agentName: "B",
        live: true,
        userId: "user",
        isAdmin,
      }}
    >
      <CustomerActions customer={record.customer} hasRequirement />
    </WorkspaceContext.Provider>,
  );
}
const button = () =>
  screen.queryByRole("button", { name: "Delete permanently" });

test("offers permanent deletion only to admins on archived customers", async () => {
  const record = await first();
  actions(record);
  expect(button()).toBeNull();
  cleanup();
  await customerRepository.archive(record.customer.id);
  const archived = (await customerRepository.getById(record.customer.id))!;
  actions(archived, false);
  expect(button()).toBeNull();
  cleanup();
  actions(archived);
  expect(button()).toBeTruthy();
});

test("asks for confirmation, says it cannot be undone and removes the customer from every list and count", async () => {
  const user = userEvent.setup();
  const record = await first();
  const id = record.customer.id;
  await customerRepository.archive(id);
  const before = await customerRepository.list({ scope: "all" });
  localStorage.setItem(`propvia:draft:customer:${id}`, "{}");
  actions((await customerRepository.getById(id))!);
  await user.click(button()!);
  expect(screen.getByRole("dialog").textContent).toContain("cannot be undone");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(await customerRepository.getById(id)).not.toBeNull();

  await user.click(button()!);
  await user.click(
    screen.getAllByRole("button", { name: "Delete permanently" }).at(-1)!,
  );
  await waitFor(() => expect(push).toHaveBeenCalledWith("/customers"));
  const after = await customerRepository.list({ scope: "all" });
  expect(after).toHaveLength(before.length - 1);
  expect(after.some((item) => item.customer.id === id)).toBe(false);
  expect(localStorage.getItem(`propvia:draft:customer:${id}`)).toBeNull();
  expect(getOverview(seedProperties, after)).toEqual(
    getOverview(
      seedProperties,
      before.filter((item) => item.customer.id !== id),
    ),
  );
  // The same mobile number can be added again.
  await expect(
    customerRepository.create({
      customer: {
        name: "Returning Buyer",
        phone: record.customer.phone,
        status: "NEW",
      },
      requirement: record.requirement!,
    }),
  ).resolves.toBeTruthy();
});

test("refuses to delete a customer who is not archived", async () => {
  const record = await first();
  await expect(customerRepository.delete(record.customer.id)).rejects.toThrow(
    "Archive this customer before deleting.",
  );
  expect(await customerRepository.getById(record.customer.id)).not.toBeNull();
});
