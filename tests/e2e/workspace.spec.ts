import { expect, test } from "@playwright/test";

test("keeps the public entry point responsive and protects workspace routes", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText(/fictional/i)).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  for (const route of [
    "/dashboard",
    "/properties",
    "/customers",
    "/matching",
    "/settings",
    "/settings/team",
    "/settings/import",
  ]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  }
});

test("login and registration offer Google sign-in", async ({ page }) => {
  for (const route of ["/login", "/register"]) {
    await page.goto(route);
    await expect(
      page.getByRole("button", { name: "Continue with Google" }),
    ).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
  }
});

test("registration shows an existing workspace message", async ({ page }) => {
  await page.goto("/register?error=account_exists");
  await expect(
    page.getByRole("alert").filter({
      hasText: "This Google account already has a Realty Workspace workspace.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open your workspace" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Sign in", exact: true }),
  ).toHaveAttribute("href", "/login");
});
