import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  membership: vi.fn(),
  revalidate: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/components/layout/settings-nav", () => ({
  SettingsNav: () => <nav aria-label="Settings" />,
}));
vi.mock("@/lib/supabase/config", () => ({ supabaseConfig: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getClaims: async () => ({
        data: { claims: { sub: "user" } },
        error: null,
      }),
    },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: mocks.membership }) }),
    }),
    rpc: mocks.rpc,
  }),
}));
import AccountPage from "@/app/(account)/account/page";
import { acceptInvitation, declineInvitation } from "@/app/(account)/actions";

const id = "11111111-1111-4111-8111-111111111111";
const answer = (value: string) => {
  const form = new FormData();
  form.set("invitation", value);
  return form;
};
const page = async () =>
  render(
    await AccountPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve({}),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.membership.mockResolvedValue({ data: null, error: null });
  mocks.rpc.mockResolvedValue({ data: null, error: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

test("an invited user is asked and never joined automatically", async () => {
  mocks.rpc.mockResolvedValue({
    data: [{ id, agencyName: "Agency A", invitedBy: "admin@example.test" }],
    error: null,
  });
  await page();
  expect(screen.getByRole("heading", { name: "Join Agency A?" })).toBeTruthy();
  expect(screen.getByText(/admin@example\.test/)).toBeTruthy();
  // Workspace links would preload a redirect that outlives joining.
  expect(screen.queryByRole("navigation", { name: "Settings" })).toBeNull();
  expect(mocks.rpc.mock.calls).toEqual([["list_my_invitations"]]);
  expect(mocks.redirect).not.toHaveBeenCalled();
});

test("invitations still show when agency sign-up is closed", async () => {
  vi.stubEnv("ALLOW_AGENCY_SIGNUP", "false");
  mocks.rpc.mockResolvedValue({
    data: [{ id, agencyName: "Agency A", invitedBy: "admin@example.test" }],
    error: null,
  });
  await page();
  expect(
    screen.getByRole("button", { name: "Accept invitation" }),
  ).toBeTruthy();
  expect(screen.queryByText(/invitation only/)).toBeNull();
});

test("accepting and declining act on the chosen invitation only", async () => {
  await expect(acceptInvitation(answer(id))).rejects.toThrow(
    "redirect:/dashboard",
  );
  expect(mocks.revalidate).toHaveBeenCalledWith("/", "layout");
  expect(mocks.rpc).toHaveBeenLastCalledWith("accept_agency_invitation", {
    target_invitation: id,
  });
  await expect(declineInvitation(answer(id))).rejects.toThrow(
    "redirect:/account",
  );
  expect(mocks.rpc).toHaveBeenLastCalledWith("decline_agency_invitation", {
    target_invitation: id,
  });
});

test("invalid or refused invitations report an error", async () => {
  await expect(acceptInvitation(answer("nope"))).rejects.toThrow(
    "redirect:/account?error=invitation",
  );
  expect(mocks.rpc).not.toHaveBeenCalled();
  mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0002" } });
  await expect(acceptInvitation(answer(id))).rejects.toThrow(
    "redirect:/account?error=invitation",
  );
});
