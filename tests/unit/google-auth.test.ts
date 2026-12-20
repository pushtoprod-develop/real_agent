import { beforeEach, expect, test, vi } from "vitest";

const {
  signInWithOAuth,
  exchangeCodeForSession,
  maybeSingle,
  set,
  remove,
  redirect,
} = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  maybeSingle: vi.fn(),
  set: vi.fn(),
  remove: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(url);
  }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ set, delete: remove }),
}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/supabase/config", () => ({
  supabaseConfig: () => ({ origin: "https://app.example.test" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { signInWithOAuth, exchangeCodeForSession },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  }),
}));

import { NextRequest } from "next/server";
import { GET } from "@/app/auth/callback/route";
import { oauthRegistrationCookie } from "@/lib/supabase/oauth-intent";
import { continueWithGoogle } from "@/app/(account)/actions";

beforeEach(() => vi.resetAllMocks());

test.each(["login", "register"])(
  "%s starts Google OAuth using the deployment callback",
  async (mode) => {
    const form = new FormData();
    form.set("mode", mode);
    form.set("redirectTo", "https://untrusted.example.test");
    const url =
      "https://supabase.example.test/auth/v1/authorize?provider=google";
    signInWithOAuth.mockResolvedValue({ data: { url }, error: null });

    await expect(continueWithGoogle(form)).rejects.toThrow(url);
    if (mode === "register") {
      expect(set).toHaveBeenCalledWith(
        oauthRegistrationCookie,
        "1",
        expect.objectContaining({ httpOnly: true, secure: true }),
      );
    } else {
      expect(remove).toHaveBeenCalledWith(oauthRegistrationCookie);
    }
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: "https://app.example.test/auth/callback",
        ...(mode === "register" && {
          queryParams: { prompt: "select_account" },
        }),
      },
    });
  },
);

test("an unavailable Google provider returns to the entry page", async () => {
  const form = new FormData();
  form.set("mode", "register");
  signInWithOAuth.mockResolvedValue({
    error: { message: "Provider disabled" },
  });
  await expect(continueWithGoogle(form)).rejects.toThrow(
    "/register?error=google",
  );
});

test.each([
  {
    registering: true,
    membership: { agency_id: "agency" },
    path: "/register?error=account_exists",
  },
  { registering: true, membership: null, path: "/account" },
  { registering: false, membership: { agency_id: "agency" }, path: "/account" },
])(
  "callback resolves $path for registration intent $registering and membership $membership",
  async ({ registering, membership, path }) => {
    exchangeCodeForSession.mockResolvedValue({
      data: { user: { id: "user" } },
      error: null,
    });
    maybeSingle.mockResolvedValue({ data: membership, error: null });
    const request = new NextRequest(
      "https://app.example.test/auth/callback?code=oauth-code",
      {
        headers: registering ? { cookie: `${oauthRegistrationCookie}=1` } : {},
      },
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toBe(
      `https://app.example.test${path}`,
    );
    expect(response.headers.get("set-cookie")).toContain(
      `${oauthRegistrationCookie}=`,
    );
    expect(maybeSingle).toHaveBeenCalledTimes(registering ? 1 : 0);
  },
);
