import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { contrastRatio, parseBrand } from "@/lib/brand";

vi.mock("next/navigation", () => ({
  usePathname: () => "/properties",
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("@/lib/supabase/config", () => ({
  supabaseConfig: () => ({ origin: "http://127.0.0.1:3000" }),
}));
vi.mock("@/app/(account)/actions", () => ({ continueWithGoogle: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.resetModules();
});

test("defaults keep the Realty Workspace brand with readable primary text", () => {
  const brand = parseBrand({});
  expect(brand.name).toBe("Realty Workspace");
  expect(contrastRatio(brand.primary, brand.primaryForeground)).toBeGreaterThan(
    4.5,
  );
});

test("rejects non-hex colours and low-contrast pairs", () => {
  expect(() => parseBrand({ primary: "teal" })).toThrow();
  expect(() =>
    parseBrand({ primary: "#777777", primaryForeground: "#888888" }),
  ).toThrow(/contrast/);
  expect(() => parseBrand({ assetDir: "/etc/passwd" })).toThrow();
});

test("a test brand replaces every visible Realty Workspace string", async () => {
  vi.stubEnv("NEXT_PUBLIC_BRAND_NAME", "Test Realty CRM");
  vi.stubEnv("NEXT_PUBLIC_BRAND_PRIMARY", "#0f766e");
  vi.stubEnv("NEXT_PUBLIC_BRAND_PRIMARY_FOREGROUND", "#ffffff");
  const { AppShell } = await import("@/components/layout/app-shell");
  const { AuthForm } = await import("@/app/(account)/auth-form");
  const { NetworkStatus } = await import("@/components/ui/state");
  const { container } = render(
    <>
      <AppShell>content</AppShell>
      <AuthForm mode="register" error="account_exists" />
      <NetworkStatus live />
    </>,
  );
  expect(container.textContent).toContain("Test Realty CRM");
  expect(container.textContent).not.toMatch(/propvia|realty workspace/i);
});
