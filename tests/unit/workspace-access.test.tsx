import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";

const { config, claims, membership, subscription, redirect } = vi.hoisted(
  () => ({
    config: vi.fn(),
    claims: vi.fn(),
    membership: vi.fn(),
    subscription: vi.fn(),
    redirect: vi.fn((url: string): never => {
      throw new Error(`redirect:${url}`);
    }),
  }),
);
vi.mock("@/lib/supabase/config", () => ({ supabaseConfig: config }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getClaims: claims },
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: membership }) }),
      ...(table === "subscriptions"
        ? { select: () => ({ eq: () => ({ maybeSingle: subscription }) }) }
        : {}),
    }),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect,
  usePathname: () => "/properties",
}));
vi.mock("@/components/layout/app-shell", () => ({
  AppShell: ({
    children,
    agencyName,
  }: {
    children: React.ReactNode;
    agencyName?: string;
  }) => (
    <div>
      <span>{agencyName}</span>
      {children}
    </div>
  ),
}));
vi.mock("@/features/properties/components/property-ui", () => ({
  InventoryNotice: () => null,
}));

import DashboardLayout from "@/app/(dashboard)/layout";

beforeEach(() => {
  vi.clearAllMocks();
  config.mockReturnValue({ url: "https://example.test", key: "test" });
});

test("configured workspace rejects anonymous access before rendering demo data", async () => {
  claims.mockResolvedValue({ data: null, error: null });
  await expect(
    DashboardLayout({
      params: Promise.resolve({}),
      children: <p>Private content</p>,
    }),
  ).rejects.toThrow("redirect:/login");
  expect(membership).not.toHaveBeenCalled();
});

test("configured workspace requires agency membership", async () => {
  claims.mockResolvedValue({ data: { claims: { sub: "user" } }, error: null });
  membership.mockResolvedValue({ data: null, error: null });
  await expect(
    DashboardLayout({
      params: Promise.resolve({}),
      children: <p>Private content</p>,
    }),
  ).rejects.toThrow("redirect:/account");
});

test("configured workspace renders the protected screens for verified members", async () => {
  claims.mockResolvedValue({ data: { claims: { sub: "user" } }, error: null });
  membership.mockResolvedValue({
    data: { agency_id: "agency", agencies: { name: "Example Agency" } },
    error: null,
  });
  subscription.mockResolvedValue({
    data: {
      status: "TRIALING",
      trial_ends_at: "2099-01-02T00:00:00Z",
      grace_period_ends_at: "2099-01-08T00:00:00Z",
    },
    error: null,
  });
  const html = renderToStaticMarkup(
    await DashboardLayout({
      params: Promise.resolve({}),
      children: <p>Private content</p>,
    }),
  );
  expect(html).toContain("Private content");
  expect(html).toContain("Example Agency");
});

test("configured workspace redirects after the grace period", async () => {
  claims.mockResolvedValue({ data: { claims: { sub: "user" } }, error: null });
  membership.mockResolvedValue({
    data: { agency_id: "agency", agencies: { name: "Example Agency" } },
    error: null,
  });
  subscription.mockResolvedValue({
    data: {
      status: "TRIALING",
      trial_ends_at: "2026-01-01T00:00:00Z",
      grace_period_ends_at: "2026-01-01T00:00:00Z",
    },
    error: null,
  });
  await expect(
    DashboardLayout({
      params: Promise.resolve({}),
      children: <p>Private content</p>,
    }),
  ).rejects.toThrow("redirect:/account/billing?access=expired");
});
