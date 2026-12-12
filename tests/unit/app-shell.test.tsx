import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { AppShell } from "@/components/layout/app-shell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/properties",
  useRouter: () => ({ replace: vi.fn() }),
}));
afterEach(cleanup);

test("renders content and marks the active workspace route", () => {
  render(
    <AppShell>
      <h1>Inventory</h1>
    </AppShell>,
  );
  expect(screen.getByRole("heading", { name: "Inventory" })).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Properties" })
      .getAttribute("aria-current"),
  ).toBe("page");
});

test("collapses the desktop sidebar and keeps navigation accessible", async () => {
  render(<AppShell>Workspace content</AppShell>);
  await userEvent.click(
    screen.getByRole("button", { name: "Collapse sidebar" }),
  );
  expect(
    screen
      .getByRole("button", { name: "Expand sidebar" })
      .getAttribute("aria-expanded"),
  ).toBe("false");
  expect(
    screen.getByRole("link", { name: "Dashboard" }).getAttribute("href"),
  ).toBe("/dashboard");
});
