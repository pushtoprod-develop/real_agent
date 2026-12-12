import { expect, test } from "@playwright/test";

test("keeps the public entry point responsive and protects workspace routes", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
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
    "/admin/billing",
  ]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  }
});
