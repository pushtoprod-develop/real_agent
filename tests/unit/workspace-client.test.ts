import { beforeEach, expect, test, vi } from "vitest";

const { action } = vi.hoisted(() => ({ action: vi.fn() }));
vi.mock("@/features/workspace/actions", () => ({ workspaceAction: action }));
import {
  invokeWorkspace,
  subscribeWorkspace,
} from "@/features/workspace/client";

const list = { type: "follow-up-list" } as const;
const save = {
  type: "follow-up-save",
  customerId: "11111111-1111-4111-8111-111111111111",
  input: {
    dueDate: "2030-01-01",
    dueTime: null,
    note: "",
    assigneeId: null,
  },
} as const;

beforeEach(() => {
  action.mockReset();
  action.mockResolvedValue({ ok: true, data: [] });
});

test("views asking for the same list at once share one request", async () => {
  await Promise.all([1, 2, 3].map(() => invokeWorkspace(list)));
  expect(action).toHaveBeenCalledTimes(1);
  await invokeWorkspace(list);
  expect(action).toHaveBeenCalledTimes(2);
});

test("a change does not reuse a request that started before it", async () => {
  let finish!: (value: unknown) => void;
  action.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  const stale = invokeWorkspace(list);
  await invokeWorkspace(save);
  await invokeWorkspace(list);
  expect(action).toHaveBeenCalledTimes(3);
  finish({ ok: true, data: [] });
  await stale;
});

test("a change reloads only the views that show it", async () => {
  const followUps = vi.fn();
  const properties = vi.fn();
  const stop = [
    subscribeWorkspace(followUps, ["follow-up", "customer"]),
    subscribeWorkspace(properties, ["property"]),
  ];
  await invokeWorkspace(save);
  // Cross-tab messages arrive later; this tab must not react to its own.
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(followUps).toHaveBeenCalledTimes(1);
  expect(properties).not.toHaveBeenCalled();
  stop.forEach((unsubscribe) => unsubscribe());
});

test("a save that answers with the new list needs no second request", async () => {
  const rows = [{ id: "saved" }];
  action.mockResolvedValue({ ok: true, data: rows });
  let shown: Promise<unknown> | undefined;
  const stop = subscribeWorkspace(() => {
    shown = invokeWorkspace(list);
  }, ["follow-up"]);
  await invokeWorkspace(save);
  await expect(shown).resolves.toBe(rows);
  expect(action).toHaveBeenCalledTimes(1);
  // Later loads ask the server again.
  await invokeWorkspace(list);
  expect(action).toHaveBeenCalledTimes(2);
  stop();
});
