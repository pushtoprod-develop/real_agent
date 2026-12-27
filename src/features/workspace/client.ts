type Operation = Parameters<typeof import("./actions").workspaceAction>[0];

export class WorkspaceError extends Error {}

const eventName = "propvia:workspace-update";
/** What a change touched, so only the views that show it reload. */
export type Area =
  "property" | "customer" | "follow-up" | "visit" | "shortlist";
const areas: Area[] = [
  "property",
  "customer",
  "follow-up",
  "visit",
  "shortlist",
];
export function isSupabaseWorkspace() {
  return process.env.NEXT_PUBLIC_WORKSPACE_MODE !== "demo";
}

async function send(action: Operation) {
  const { workspaceAction } = await import("./actions");
  const result = await workspaceAction(action);
  if (!result.ok) throw new WorkspaceError(result.message);
  return result.data;
}

// Server actions run one after another, so several views asking for the same
// list at the same moment must share one request.
const reading = new Map<string, Promise<unknown>>();
const tab = Math.random().toString(36).slice(2);

export async function invokeWorkspace(action: Operation) {
  if (action.type.endsWith("-list")) {
    const key = JSON.stringify(action);
    const current = reading.get(key);
    if (current) return current;
    const request: Promise<unknown> = send(action).finally(() => {
      if (reading.get(key) === request) reading.delete(key);
    });
    reading.set(key, request);
    return request;
  }
  const data = await send(action);
  // A request started before this change may not include it.
  reading.clear();
  const area = areas.find((name) => action.type.startsWith(`${name}-`));
  // A save may answer with the new list; views reloading now can use it.
  const list = Array.isArray(data)
    ? JSON.stringify({ type: `${area}-list` })
    : undefined;
  if (list) reading.set(list, Promise.resolve(data));
  window.dispatchEvent(new CustomEvent(eventName, { detail: area }));
  if (list) reading.delete(list);
  try {
    const channel = new BroadcastChannel(eventName);
    channel.postMessage({ area, tab });
    channel.close();
  } catch {
    /* The current tab still receives updates when BroadcastChannel is unavailable. */
  }
  return data;
}

/** Calls `reload` after a change to any of `interests`, in this or another tab. */
export function subscribeWorkspace(reload: () => void, interests: Area[]) {
  const onChange = (area: Area | undefined) => {
    if (!area || interests.includes(area)) reload();
  };
  const local = (event: Event) => onChange((event as CustomEvent).detail);
  window.addEventListener(eventName, local);
  let channel: BroadcastChannel | undefined;
  try {
    channel = new BroadcastChannel(eventName);
    channel.addEventListener("message", (event) => {
      // This tab has already handled its own change.
      if (event.data?.tab === tab) return;
      reading.clear();
      onChange(event.data?.area);
    });
  } catch {
    /* Optional cross-tab refresh. */
  }
  return () => {
    window.removeEventListener(eventName, local);
    channel?.close();
  };
}
