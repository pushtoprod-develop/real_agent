type Operation = Parameters<typeof import("./actions").workspaceAction>[0];

export class WorkspaceError extends Error {}

const eventName = "propvia:workspace-update";
export function isSupabaseWorkspace() {
  return Boolean(
    process.env.NEXT_PUBLIC_WORKSPACE_MODE === "supabase" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
export async function invokeWorkspace(action: Operation) {
  const { workspaceAction } = await import("./actions");
  const result = await workspaceAction(action);
  if (!result.ok) throw new WorkspaceError(result.message);
  if (!action.type.endsWith("-list")) {
    window.dispatchEvent(new Event(eventName));
    try {
      const channel = new BroadcastChannel(eventName);
      channel.postMessage("updated");
      channel.close();
    } catch {
      /* The current tab still receives updates when BroadcastChannel is unavailable. */
    }
  }
  return result.data;
}
export function subscribeWorkspace(reload: () => void) {
  window.addEventListener(eventName, reload);
  let channel: BroadcastChannel | undefined;
  try {
    channel = new BroadcastChannel(eventName);
    channel.addEventListener("message", reload);
  } catch {
    /* Optional cross-tab refresh. */
  }
  return () => {
    window.removeEventListener(eventName, reload);
    channel?.close();
  };
}
