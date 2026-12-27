import {
  invokeWorkspace,
  subscribeWorkspace,
  isSupabaseWorkspace,
} from "@/features/workspace/client";
import { z } from "zod";
import { serializeDemoWrite, subscribeDemoStorage } from "@/lib/demo-storage";
import { normalise } from "@/lib/normalise";
import { DEMO_AGENCY_ID } from "@/features/properties/constants";
import {
  customerSchema,
  requirementSchema,
  customerInput,
  requirementInput,
  type CustomerInput,
  type CustomerRecord,
  type Customer,
  type Requirement,
} from "./schema";

import { duplicateCustomerMessage } from "./duplicates";
import { removeDemoFollowUps } from "@/features/follow-ups/demo-store";
import { removeDemoVisits } from "@/features/visits/demo-store";
export const CUSTOMER_KEY = "propvia:customers:v1";
const changeEvent = "propvia:customer-change";
const stored = z.object({
  version: z.literal(1),
  customers: z.array(customerSchema),
  requirements: z.array(requirementSchema),
});
type Data = z.output<typeof stored>;
export type CustomerQuery = {
  scope?: "active" | "archived" | "all";
  search?: string;
  status?: Customer["status"];
  leadSource?: Customer["leadSource"];
  transactionType?: Requirement["transactionType"];
  propertyType?: Requirement["propertyType"];
  locality?: string;
  sort?: "newest" | "updated" | "oldest" | "name";
};
export type CustomerStatistics = ReturnType<typeof customerStatistics>;
export interface CustomerRepository {
  list(query?: CustomerQuery): Promise<CustomerRecord[]>;
  getById(id: string): Promise<CustomerRecord | null>;
  create(input: CustomerInput): Promise<CustomerRecord>;
  update(id: string, input: CustomerInput): Promise<CustomerRecord>;
  archive(id: string): Promise<void>;
  restore(id: string): Promise<CustomerRecord>;
  /** Permanent. Only an archived customer can be deleted. */
  delete(id: string): Promise<void>;
  getActiveRequirement(id: string): Promise<Requirement | null>;
  updateRequirement(
    id: string,
    input: CustomerInput["requirement"],
  ): Promise<Requirement>;
  getStatistics(): Promise<CustomerStatistics>;
}
export class CustomerError extends Error {
  constructor(
    public readonly code:
      "storage" | "corrupt" | "invalid" | "missing" | "conflict",
    message: string,
  ) {
    super(message);
    this.name = "CustomerError";
  }
}
function storage<T>(operation: () => T) {
  try {
    return operation();
  } catch {
    throw new CustomerError(
      "storage",
      "Browser storage is unavailable or full. Check browser settings and retry.",
    );
  }
}
function read(): Data {
  const raw = storage(() => localStorage.getItem(CUSTOMER_KEY));
  if (raw === null)
    return {
      version: 1,
      customers: [],
      requirements: [],
    };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    json = null;
  }
  const result = stored.safeParse(json);
  if (result.success) {
    const { customers, requirements } = result.data;
    const agencyIds = new Map(
      customers.map((customer) => [customer.id, customer.agencyId]),
    );
    const requirementIds = new Set(
      requirements.map((requirement) => requirement.id),
    );
    const active = requirements.filter((requirement) => requirement.isActive);
    if (
      agencyIds.size === customers.length &&
      customers.every((customer) => customer.agencyId === DEMO_AGENCY_ID) &&
      requirementIds.size === requirements.length &&
      active.length ===
        new Set(active.map((requirement) => requirement.customerId)).size &&
      requirements.every(
        (requirement) =>
          agencyIds.get(requirement.customerId) === requirement.agencyId,
      )
    ) {
      const removed = new Set(
        customers
          .filter(({ id }) =>
            /^254aa61c-de22-4c74-a8e1-0000000000(?:0[1-9]|1[0-8])$/i.test(id),
          )
          .map(({ id }) => id),
      );
      if (!removed.size) return result.data;
      const retained: Data = {
        version: 1,
        customers: customers.filter(({ id }) => !removed.has(id)),
        requirements: requirements.filter(
          ({ customerId }) => !removed.has(customerId),
        ),
      };
      write(retained);
      return retained;
    }
  }
  throw new CustomerError(
    "corrupt",
    "Saved demo customers are damaged or from an unsupported version.",
  );
}
function write(data: Data) {
  storage(() => localStorage.setItem(CUSTOMER_KEY, JSON.stringify(data)));
  window.dispatchEvent(new Event(changeEvent));
}
function records({ customers, requirements }: Data): CustomerRecord[] {
  const active = new Map(
    requirements
      .filter((item) => item.isActive)
      .map((item) => [item.customerId, item]),
  );
  return customers.map((customer) => ({
    customer,
    requirement: active.get(customer.id) ?? null,
  }));
}
function record(data: Data, id: string) {
  return records(data).find((item) => item.customer.id === id) ?? null;
}
function get(data: Data, id: string) {
  const result = record(data, id);
  if (!result)
    throw new CustomerError("missing", "This customer no longer exists.");
  return result;
}
export function customerStatistics(records: CustomerRecord[]) {
  const active = records.filter(({ customer }) => !customer.archivedAt);
  return {
    active: active.length,
    newEnquiries: active.filter((x) => x.customer.status === "NEW").length,
    interested: active.filter((x) => x.customer.status === "INTERESTED").length,
  };
}
export function queryCustomers(
  items: readonly CustomerRecord[],
  query: CustomerQuery = {},
) {
  const search = normalise(query.search ?? "");
  const digits = /^[\d\s()+-]+$/.test(search) ? search.replace(/\D/g, "") : "";
  return items
    .filter(
      ({ customer, requirement }) =>
        (query.scope === "all" ||
          Boolean(customer.archivedAt) === (query.scope === "archived")) &&
        (!search ||
          normalise(customer.name).includes(search) ||
          customer.email?.toLowerCase().includes(search) ||
          (digits && customer.phone.replace(/\D/g, "").includes(digits))) &&
        (!query.status || customer.status === query.status) &&
        (!query.leadSource || customer.leadSource === query.leadSource) &&
        (!query.transactionType ||
          requirement?.transactionType === query.transactionType) &&
        (!query.propertyType ||
          requirement?.propertyType === query.propertyType) &&
        (!query.locality ||
          requirement?.preferredLocalities.some(
            (locality) => normalise(locality) === normalise(query.locality!),
          )),
    )
    .sort(({ customer: a }, { customer: b }) => {
      const order =
        query.sort === "name"
          ? a.name.localeCompare(b.name, "en-IN")
          : query.sort === "oldest"
            ? a.createdAt.localeCompare(b.createdAt)
            : query.sort === "updated"
              ? b.updatedAt.localeCompare(a.updatedAt)
              : b.createdAt.localeCompare(a.createdAt);
      return order || a.id.localeCompare(b.id);
    });
}
function validate<T>(result: z.ZodSafeParseResult<T>): T {
  if (!result.success)
    throw new CustomerError("invalid", result.error.issues[0].message);
  return result.data;
}
function save(
  id: string | undefined,
  fields:
    | z.output<typeof customerInput>
    | { requirement: z.output<typeof requirementInput> },
) {
  return serializeDemoWrite(CUSTOMER_KEY, () => {
    const data = read();
    const existing = id ? get(data, id) : null;
    if (existing?.customer.archivedAt)
      throw new CustomerError(
        "conflict",
        "Restore this customer before editing.",
      );
    if (
      "customer" in fields &&
      data.customers.some(
        (item) =>
          item.id !== existing?.customer.id &&
          item.phone === fields.customer.phone,
      )
    )
      throw new CustomerError("conflict", duplicateCustomerMessage);
    const now = new Date().toISOString();
    const customer: Customer = {
      ...("customer" in fields ? fields.customer : existing!.customer),
      id: existing?.customer.id ?? crypto.randomUUID(),
      agencyId: DEMO_AGENCY_ID,
      createdAt: existing?.customer.createdAt ?? now,
      updatedAt: now,
      archivedAt: null,
    };
    const requirement: Requirement = {
      ...fields.requirement,
      id: existing?.requirement?.id ?? crypto.randomUUID(),
      customerId: customer.id,
      agencyId: customer.agencyId,
      createdAt: existing?.requirement?.createdAt ?? now,
      updatedAt: now,
      isActive: true,
    };
    write({
      version: 1,
      customers: [
        ...data.customers.filter((item) => item.id !== customer.id),
        customer,
      ],
      requirements: [
        ...data.requirements.filter((item) => item.id !== requirement.id),
        requirement,
      ],
    });
    return { customer, requirement };
  });
}
function archive(id: string, archived: boolean) {
  return serializeDemoWrite(CUSTOMER_KEY, () => {
    const data = read();
    const existing = get(data, id);
    if (Boolean(existing.customer.archivedAt) === archived) return existing;
    const now = new Date().toISOString();
    const customer = {
      ...existing.customer,
      archivedAt: archived ? now : null,
      updatedAt: now,
    };
    write({
      ...data,
      customers: data.customers.map((item) =>
        item.id === id ? customer : item,
      ),
    });
    return { ...existing, customer };
  });
}
function remove(id: string) {
  return serializeDemoWrite(CUSTOMER_KEY, () => {
    const data = read();
    if (!get(data, id).customer.archivedAt)
      throw new CustomerError(
        "conflict",
        "Archive this customer before deleting.",
      );
    write({
      version: 1,
      customers: data.customers.filter((item) => item.id !== id),
      requirements: data.requirements.filter((item) => item.customerId !== id),
    });
    removeDemoFollowUps(id);
    removeDemoVisits(id);
  });
}
const demoCustomerRepository: CustomerRepository = {
  async list(query) {
    return serializeDemoWrite(CUSTOMER_KEY, () =>
      queryCustomers(records(read()), query),
    );
  },
  async getById(id) {
    return serializeDemoWrite(CUSTOMER_KEY, () => record(read(), id));
  },
  async create(input) {
    return save(undefined, validate(customerInput.safeParse(input)));
  },
  async update(id, input) {
    return save(id, validate(customerInput.safeParse(input)));
  },
  async updateRequirement(id, input) {
    return (
      await save(id, {
        requirement: validate(requirementInput.safeParse(input)),
      })
    ).requirement;
  },
  async archive(id) {
    await archive(id, true);
  },
  async restore(id) {
    return archive(id, false);
  },
  async delete(id) {
    await remove(id);
  },
  async getActiveRequirement(id) {
    return serializeDemoWrite(CUSTOMER_KEY, () => {
      const item = record(read(), id);
      return item && !item.customer.archivedAt ? item.requirement : null;
    });
  },
  async getStatistics() {
    return serializeDemoWrite(CUSTOMER_KEY, () =>
      customerStatistics(records(read())),
    );
  },
};
export const subscribeCustomers = (reload: () => void) =>
  isSupabaseWorkspace()
    ? subscribeWorkspace(reload, ["customer"])
    : subscribeDemoStorage(CUSTOMER_KEY, changeEvent, reload);
export function resetDemoCustomers() {
  return serializeDemoWrite(CUSTOMER_KEY, () => {
    storage(() => localStorage.removeItem(CUSTOMER_KEY));
    window.dispatchEvent(new Event(changeEvent));
  });
}

const customerRecordSchema = z.object({
  customer: customerSchema,
  requirement: requirementSchema.nullable(),
});
const remoteCustomers = async () =>
  z
    .array(customerRecordSchema)
    .parse(await invokeWorkspace({ type: "customer-list" }));
export const customerRepository: CustomerRepository = {
  async list(query) {
    return isSupabaseWorkspace()
      ? queryCustomers(await remoteCustomers(), query)
      : demoCustomerRepository.list(query);
  },
  async getById(id) {
    return isSupabaseWorkspace()
      ? ((await remoteCustomers()).find((r) => r.customer.id === id) ?? null)
      : demoCustomerRepository.getById(id);
  },
  async create(input) {
    return isSupabaseWorkspace()
      ? customerRecordSchema.parse(
          await invokeWorkspace({ type: "customer-create", input }),
        )
      : demoCustomerRepository.create(input);
  },
  async update(id, input) {
    return isSupabaseWorkspace()
      ? customerRecordSchema.parse(
          await invokeWorkspace({ type: "customer-update", id, input }),
        )
      : demoCustomerRepository.update(id, input);
  },
  async updateRequirement(id, input) {
    if (!isSupabaseWorkspace())
      return demoCustomerRepository.updateRequirement(id, input);
    const record = customerRecordSchema.parse(
      await invokeWorkspace({ type: "customer-requirement", id, input }),
    );
    if (!record.requirement) throw new Error("Requirement could not be saved.");
    return record.requirement;
  },
  async archive(id) {
    if (isSupabaseWorkspace())
      await invokeWorkspace({ type: "customer-archive", id });
    else await demoCustomerRepository.archive(id);
  },
  async restore(id) {
    return isSupabaseWorkspace()
      ? customerRecordSchema.parse(
          await invokeWorkspace({ type: "customer-restore", id }),
        )
      : demoCustomerRepository.restore(id);
  },
  async delete(id) {
    if (isSupabaseWorkspace())
      await invokeWorkspace({ type: "customer-delete", id });
    else await demoCustomerRepository.delete(id);
  },
  async getActiveRequirement(id) {
    if (!isSupabaseWorkspace())
      return demoCustomerRepository.getActiveRequirement(id);
    const record = await customerRepository.getById(id);
    return record && !record.customer.archivedAt ? record.requirement : null;
  },
  async getStatistics() {
    return isSupabaseWorkspace()
      ? customerStatistics(await remoteCustomers())
      : demoCustomerRepository.getStatistics();
  },
};
