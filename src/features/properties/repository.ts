import { duplicatePropertyMessage, propertyKey } from "./duplicates";
import {
  invokeWorkspace,
  subscribeWorkspace,
  isSupabaseWorkspace,
} from "@/features/workspace/client";
import { serializeDemoWrite, subscribeDemoStorage } from "@/lib/demo-storage";
import { z } from "zod";
import { DEMO_AGENCY_ID } from "./constants";
import {
  propertyInputSchema,
  propertySchema,
  type Property,
  type PropertyInput,
} from "./schema";
import {
  propertyStatistics,
  queryProperties,
  type PropertyQuery,
} from "./query";

export type PropertyListResult = ReturnType<typeof queryProperties>;
export type PropertyStatistics = ReturnType<typeof propertyStatistics>;
export interface PropertyRepository {
  list(query?: PropertyQuery): Promise<PropertyListResult>;
  getById(id: string): Promise<Property | null>;
  create(input: PropertyInput): Promise<Property>;
  update(id: string, input: PropertyInput): Promise<Property>;
  archive(id: string): Promise<void>;
  restore(id: string): Promise<Property>;
  getStatistics(): Promise<PropertyStatistics>;
}

export class PropertyError extends Error {
  constructor(
    public readonly code:
      "storage" | "corrupt" | "invalid" | "missing" | "conflict",
    message: string,
  ) {
    super(message);
    this.name = "PropertyError";
  }
}

export const STORAGE_KEY = "propvia:properties:v1";
const changeEvent = "propvia:inventory-change";
const storageSchema = z.object({
  version: z.literal(1),
  properties: z.array(propertySchema),
});

function storageOperation<T>(operation: () => T): T {
  try {
    return operation();
  } catch {
    throw new PropertyError(
      "storage",
      "Browser storage is unavailable or full. Check your browser settings and try again.",
    );
  }
}

function read(): Property[] {
  const raw = storageOperation(() => window.localStorage.getItem(STORAGE_KEY));
  if (raw === null) return [];
  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch {
    decoded = null;
  }
  const result = storageSchema.safeParse(decoded);
  if (result.success) {
    const properties = result.data.properties;
    const ids = new Set(properties.map(({ id }) => id));
    if (
      ids.size === properties.length &&
      properties.every(({ agencyId }) => agencyId === DEMO_AGENCY_ID)
    ) {
      const retained = properties.filter(
        ({ id }) =>
          !/^489b9d89-246a-4aef-b4f4-0000000000(?:0[1-9]|[12][0-9]|3[0-4])$/i.test(
            id,
          ),
      );
      if (retained.length !== properties.length) write(retained);
      return retained;
    }
  }
  throw new PropertyError(
    "corrupt",
    "The saved demo inventory is damaged or from an unsupported version.",
  );
}

function write(properties: Property[]) {
  storageOperation(() =>
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, properties }),
    ),
  );
  window.dispatchEvent(new Event(changeEvent));
}

function serialize<T>(operation: () => T): Promise<T> {
  return serializeDemoWrite(STORAGE_KEY, operation);
}

function validated(input: PropertyInput) {
  const result = propertyInputSchema.safeParse(input);
  if (!result.success)
    throw new PropertyError("invalid", result.error.issues[0].message);
  return result.data;
}

function change(id: string, edit: (property: Property) => Property) {
  return serialize(() => {
    const properties = read();
    const index = properties.findIndex((property) => property.id === id);
    if (index < 0)
      throw new PropertyError("missing", "This property no longer exists.");
    const updated = edit(properties[index]);
    if (updated !== properties[index])
      write(
        properties.map((property, position) =>
          position === index ? updated : property,
        ),
      );
    return updated;
  });
}

function setArchived(id: string, archived: boolean) {
  return change(id, (property) => {
    if (Boolean(property.archivedAt) === archived) return property;
    const now = new Date().toISOString();
    return { ...property, archivedAt: archived ? now : null, updatedAt: now };
  });
}

const demoPropertyRepository: PropertyRepository = {
  async list(query) {
    return serialize(() => queryProperties(read(), query));
  },
  async getById(id) {
    return serialize(
      () => read().find((property) => property.id === id) ?? null,
    );
  },
  async create(input) {
    return serialize(() => {
      const fields = validated(input);
      const key = propertyKey(fields);
      if (read().some((item) => propertyKey(item) === key))
        throw new PropertyError("conflict", duplicatePropertyMessage);
      const now = new Date().toISOString();
      const property: Property = {
        ...fields,
        id: crypto.randomUUID(),
        agencyId: DEMO_AGENCY_ID,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      };
      write([property, ...read()]);
      return property;
    });
  },
  async update(id, input) {
    const fields = validated(input);
    return change(id, (property) => {
      if (property.archivedAt)
        throw new PropertyError(
          "conflict",
          "Restore this property before editing it.",
        );
      const key = propertyKey(fields);
      if (read().some((item) => item.id !== id && propertyKey(item) === key))
        throw new PropertyError("conflict", duplicatePropertyMessage);
      return { ...property, ...fields, updatedAt: new Date().toISOString() };
    });
  },
  async archive(id) {
    await setArchived(id, true);
  },
  async restore(id) {
    return setArchived(id, false);
  },
  async getStatistics() {
    return serialize(() => propertyStatistics(read()));
  },
};

export function resetDemoInventory() {
  return serialize(() => {
    storageOperation(() => window.localStorage.removeItem(STORAGE_KEY));
    window.dispatchEvent(new Event(changeEvent));
  });
}

export function subscribeInventory(reload: () => void) {
  return isSupabaseWorkspace()
    ? subscribeWorkspace(reload, ["property"])
    : subscribeDemoStorage(STORAGE_KEY, changeEvent, reload);
}

const remoteProperties = async () =>
  z
    .array(propertySchema)
    .parse(await invokeWorkspace({ type: "property-list" }));
export const propertyRepository: PropertyRepository = {
  async list(query) {
    return isSupabaseWorkspace()
      ? queryProperties(await remoteProperties(), query)
      : demoPropertyRepository.list(query);
  },
  async getById(id) {
    return isSupabaseWorkspace()
      ? ((await remoteProperties()).find((p) => p.id === id) ?? null)
      : demoPropertyRepository.getById(id);
  },
  async create(input) {
    return isSupabaseWorkspace()
      ? propertySchema.parse(
          await invokeWorkspace({ type: "property-create", input }),
        )
      : demoPropertyRepository.create(input);
  },
  async update(id, input) {
    return isSupabaseWorkspace()
      ? propertySchema.parse(
          await invokeWorkspace({ type: "property-update", id, input }),
        )
      : demoPropertyRepository.update(id, input);
  },
  async archive(id) {
    if (isSupabaseWorkspace())
      await invokeWorkspace({ type: "property-archive", id });
    else await demoPropertyRepository.archive(id);
  },
  async restore(id) {
    return isSupabaseWorkspace()
      ? propertySchema.parse(
          await invokeWorkspace({ type: "property-restore", id }),
        )
      : demoPropertyRepository.restore(id);
  },
  async getStatistics() {
    return isSupabaseWorkspace()
      ? propertyStatistics(await remoteProperties())
      : demoPropertyRepository.getStatistics();
  },
};
