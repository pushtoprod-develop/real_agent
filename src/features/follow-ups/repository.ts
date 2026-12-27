import { z } from "zod";
import {
  invokeWorkspace,
  isSupabaseWorkspace,
  subscribeWorkspace,
} from "@/features/workspace/client";
import { customerRepository } from "@/features/customers/repository";
import { serializeDemoWrite, subscribeDemoStorage } from "@/lib/demo-storage";
import {
  FOLLOW_UP_KEY,
  followUpEvent,
  readDemoFollowUps,
  writeDemoFollowUps,
} from "./demo-store";
import {
  followUpInput,
  followUpResult,
  followUpSchema,
  type FollowUp,
  type FollowUpInput,
} from "./schema";

async function requireActiveCustomer(customerId: string) {
  const record = await customerRepository.getById(customerId);
  if (!record) throw new Error("This customer no longer exists.");
  if (record.customer.archivedAt)
    throw new Error("Restore this customer first.");
}
const open = (input: FollowUpInput, customerId: string): FollowUp => ({
  ...followUpInput.parse(input),
  id: crypto.randomUUID(),
  customerId,
  completedAt: null,
  completedBy: null,
  result: null,
});

const demo = {
  list: () => serializeDemoWrite(FOLLOW_UP_KEY, readDemoFollowUps),
  async save(customerId: string, input: FollowUpInput, existing?: string) {
    await requireActiveCustomer(customerId);
    return serializeDemoWrite(FOLLOW_UP_KEY, () => {
      const items = readDemoFollowUps();
      const current = items.find(
        (item) => item.customerId === customerId && !item.completedAt,
      );
      if (current && current.id !== existing)
        throw new Error("This customer already has a follow-up.");
      if (existing && !current)
        throw new Error("This follow-up no longer exists.");
      writeDemoFollowUps([
        ...items.filter((item) => item.id !== current?.id),
        { ...open(input, customerId), ...(current && { id: current.id }) },
      ]);
    });
  },
  async complete(
    id: string,
    result: string,
    next: FollowUpInput | null,
    actor: string,
  ) {
    const found = (await demo.list()).find((item) => item.id === id);
    if (!found || found.completedAt)
      throw new Error("This follow-up is already completed.");
    await requireActiveCustomer(found.customerId);
    return serializeDemoWrite(FOLLOW_UP_KEY, () => {
      // Build the next one first, so invalid input changes nothing.
      const following = next ? open(next, found.customerId) : null;
      const done: FollowUp = {
        ...found,
        result: followUpResult.parse(result),
        completedAt: new Date().toISOString(),
        completedBy: actor,
      };
      writeDemoFollowUps([
        ...readDemoFollowUps().filter((item) => item.id !== id),
        done,
        ...(following ? [following] : []),
      ]);
    });
  },
};

export const followUpRepository = {
  async list(): Promise<FollowUp[]> {
    return isSupabaseWorkspace()
      ? z
          .array(followUpSchema)
          .parse(await invokeWorkspace({ type: "follow-up-list" }))
      : demo.list();
  },
  /** Adds the next follow-up, or moves the open one named by `existing`. */
  async save(customerId: string, input: FollowUpInput, existing?: string) {
    if (isSupabaseWorkspace())
      await invokeWorkspace({
        type: "follow-up-save",
        customerId,
        input,
        existing,
      });
    else await demo.save(customerId, input, existing);
  },
  /** Records the result and optionally sets the next one, in one step. */
  async complete(
    id: string,
    result: string,
    next: FollowUpInput | null,
    actor: string,
  ) {
    if (isSupabaseWorkspace())
      await invokeWorkspace({ type: "follow-up-complete", id, result, next });
    else await demo.complete(id, result, next, actor);
  },
};
export const subscribeFollowUps = (reload: () => void) =>
  isSupabaseWorkspace()
    ? subscribeWorkspace(reload, ["follow-up", "customer"])
    : subscribeDemoStorage(FOLLOW_UP_KEY, followUpEvent, reload);
