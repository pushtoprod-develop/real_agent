import { beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  rpc: vi.fn(),
  invite: vi.fn(),
  access: vi.fn(),
  record: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/supabase/config", () => ({
  supabaseConfig: () => ({ url: "https://example.test", key: "public" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getClaims: mocks.claims },
    rpc: mocks.rpc,
  }),
}));
vi.mock("@/features/import/access", () => ({ adminContext: mocks.access }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc: mocks.record,
    auth: { admin: { inviteUserByEmail: mocks.invite } },
  }),
}));
import { inviteAgent, removeAgent } from "@/features/team/actions";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
};
const invitation = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  process.env.SUPABASE_SECRET_KEY = "test-secret";
  mocks.claims.mockResolvedValue({
    data: { claims: { sub: "user" } },
    error: null,
  });
  mocks.rpc.mockResolvedValue({ data: invitation, error: null });
  mocks.invite.mockResolvedValue({ error: null });
  mocks.access.mockResolvedValue({ ok: true, actor: "user", agency: "agency" });
  mocks.record.mockResolvedValue({ data: null, error: null });
});

test("invalid addresses never reach the database or email service", async () => {
  await expect(inviteAgent(form({ email: "nope" }))).rejects.toThrow(
    "redirect:/settings/team?error=email",
  );
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.invite).not.toHaveBeenCalled();
});

test("admins record the invitation before the email is sent", async () => {
  await expect(
    inviteAgent(form({ email: " Agent@Example.test " })),
  ).rejects.toThrow("redirect:/settings/team?invited=1");
  expect(mocks.rpc).toHaveBeenCalledWith("invite_agent", {
    invitee_email: "agent@example.test",
  });
  expect(mocks.invite).toHaveBeenCalledWith("agent@example.test");
});

test("agents are refused before any email is sent", async () => {
  mocks.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Admin access required" },
  });
  await expect(
    inviteAgent(form({ email: "agent@example.test" })),
  ).rejects.toThrow("redirect:/settings/team?error=forbidden");
  expect(mocks.invite).not.toHaveBeenCalled();
});

test("existing accounts keep the invitation without an email", async () => {
  mocks.invite.mockResolvedValue({ error: { code: "email_exists" } });
  await expect(
    inviteAgent(form({ email: "agent@example.test" })),
  ).rejects.toThrow("redirect:/settings/team?invited=existing");
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
});

test("a failed email cancels the recorded invitation", async () => {
  mocks.invite.mockResolvedValue({ error: { code: "unexpected_failure" } });
  await expect(
    inviteAgent(form({ email: "agent@example.test" })),
  ).rejects.toThrow("redirect:/settings/team?error=send");
  expect(mocks.rpc).toHaveBeenLastCalledWith("revoke_agent_invitation", {
    target_invitation: invitation,
  });
});

test("agent removal validates the target and reports failures", async () => {
  await expect(removeAgent(form({ user: "x" }))).rejects.toThrow(
    "redirect:/settings/team?error=remove",
  );
  mocks.rpc.mockResolvedValue({ error: { code: "P0002" } });
  await expect(removeAgent(form({ user: invitation }))).rejects.toThrow(
    "redirect:/settings/team?error=remove",
  );
});

test("non-admins are refused before anything is logged", async () => {
  mocks.access.mockResolvedValue({ ok: false, status: 403 });
  await expect(
    inviteAgent(form({ email: "agent@example.test" })),
  ).rejects.toThrow("redirect:/settings/team?error=forbidden");
  expect(mocks.record).not.toHaveBeenCalled();
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test.each([
  ["PT429", "limit"],
  ["XX000", "invite"],
])(
  "no invitation or email is created when logging fails with %s",
  async (code, error) => {
    mocks.record.mockResolvedValue({ data: null, error: { code } });
    await expect(
      inviteAgent(form({ email: "agent@example.test" })),
    ).rejects.toThrow(`redirect:/settings/team?error=${error}`);
    expect(mocks.record).toHaveBeenCalledWith("record_security_event", {
      actor: "user",
      agency: "agency",
      event_action: "INVITE",
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.invite).not.toHaveBeenCalled();
  },
);
