import { z } from "zod";
import {
  invokeWorkspace,
  isSupabaseWorkspace,
  subscribeWorkspace,
} from "@/features/workspace/client";
import { customerRepository } from "@/features/customers/repository";
import { propertyRepository } from "@/features/properties/repository";
import { serializeDemoWrite, subscribeDemoStorage } from "@/lib/demo-storage";
import {
  readDemoVisits,
  VISIT_KEY,
  visitEvent,
  writeDemoVisits,
} from "./demo-store";
import {
  bookingInput,
  outcomeInput,
  visitSchema,
  type BookingInput,
  type OutcomeInput,
  type Visit,
} from "./schema";

async function requireActiveCustomer(customerId: string) {
  const record = await customerRepository.getById(customerId);
  if (!record) throw new Error("This customer no longer exists.");
  if (record.customer.archivedAt)
    throw new Error("Restore this customer first.");
}
const scheduled = (input: z.output<typeof bookingInput>): Visit => ({
  ...input,
  id: crypto.randomUUID(),
  outcome: null,
  outcomeNote: "",
});

const demo = {
  list: () => serializeDemoWrite(VISIT_KEY, readDemoVisits),
  async book(input: BookingInput) {
    const booking = bookingInput.parse(input);
    await requireActiveCustomer(booking.customerId);
    const property = await propertyRepository.getById(booking.propertyId);
    if (!property || property.archivedAt)
      throw new Error("This property is not available.");
    await serializeDemoWrite(VISIT_KEY, () =>
      writeDemoVisits([...readDemoVisits(), scheduled(booking)]),
    );
  },
  async record(id: string, input: OutcomeInput) {
    const { outcome, note, next } = outcomeInput.parse(input);
    const found = (await demo.list()).find((item) => item.id === id);
    if (!found || found.outcome)
      throw new Error("This visit is already recorded.");
    await requireActiveCustomer(found.customerId);
    await serializeDemoWrite(VISIT_KEY, () => {
      writeDemoVisits([
        ...readDemoVisits().filter((item) => item.id !== id),
        { ...found, outcome, outcomeNote: note },
        ...(outcome === "RESCHEDULED" && next
          ? [scheduled({ ...found, ...next })]
          : []),
      ]);
    });
  },
};

export const visitRepository = {
  async list(): Promise<Visit[]> {
    return isSupabaseWorkspace()
      ? z
          .array(visitSchema)
          .parse(await invokeWorkspace({ type: "visit-list" }))
      : demo.list();
  },
  async book(input: BookingInput) {
    if (isSupabaseWorkspace())
      await invokeWorkspace({ type: "visit-book", input });
    else await demo.book(input);
  },
  /** Records an outcome. "Rescheduled" also books the new slot. */
  async record(id: string, input: OutcomeInput) {
    if (isSupabaseWorkspace())
      await invokeWorkspace({ type: "visit-record", id, input });
    else await demo.record(id, input);
  },
};
export const subscribeVisits = (reload: () => void) =>
  isSupabaseWorkspace()
    ? subscribeWorkspace(reload, ["visit", "customer"])
    : subscribeDemoStorage(VISIT_KEY, visitEvent, reload);
