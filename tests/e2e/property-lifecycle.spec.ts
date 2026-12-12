import { testStorage } from "../fixtures/storage";
import { expect, test } from "@playwright/test";

// These browser-local fixture tests belonged to the removed public demo. Keep
// them as a documented follow-up until an authenticated staging fixture exists.
test.skip(true, "requires a controlled authenticated Supabase staging user");

test.use({ actionTimeout: 5000 });
test.beforeEach(async ({ page }) => {
  await page.addInitScript((fixtures) => {
    for (const [key, value] of Object.entries(fixtures)) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }
  }, testStorage);
});

test("creates, edits, persists, archives and restores a listing", async ({
  page,
  isMobile,
}) => {
  const title = "Playwright Cedar Test";
  await page.goto("/properties");
  await expect(
    page.getByRole("status").filter({ hasText: "30 properties found" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 3")).toBeVisible();
  await page.getByRole("combobox", { name: /Per page/ }).selectOption("25");
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  if (isMobile) {
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    const filters = page.getByRole("dialog", { name: "Property filters" });
    await filters.getByLabel("Transaction type").selectOption("RENT");
    await filters.getByLabel("Minimum monthly rent (₹)").fill("50000");
    await filters.getByLabel("Maximum monthly rent (₹)").fill("40000");
    await expect(filters.getByRole("alert")).toContainText("Minimum price");
    await filters.getByLabel("Minimum monthly rent (₹)").clear();
    await filters.getByLabel("Maximum monthly rent (₹)").clear();
    await filters.getByRole("button", { name: "Show results" }).click();
    await expect(page.getByText("10 properties found")).toBeVisible();
    await page.getByRole("button", { name: /Clear All Filters/ }).click();
  }
  await page.getByRole("link", { name: "Add Property" }).click();
  await expect(
    page.getByRole("heading", { name: "Add Property", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Property title", { exact: true }).fill(title);
  await page.getByLabel("Locality", { exact: true }).fill("Baner");
  await page.getByLabel("BHK configuration").fill("2");
  await page.getByLabel("Sale Price (₹)").fill("78,00,000");
  await page.getByRole("button", { name: "Save Property" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("₹78 Lakh", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Back to Inventory" }).click();
  await expect(
    page.getByRole("link", { name: title, exact: true }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill(title);
  await expect(page.getByText("1 property found")).toBeVisible();
  await page.getByRole("link", { name: title, exact: true }).click();
  await page.getByRole("link", { name: "Edit Property" }).click();
  await expect(page.getByLabel("Sale Price (₹)")).toHaveValue("7800000");
  await page.getByLabel("Sale Price (₹)").fill("12500000");
  await page.getByRole("button", { name: "Save Property" }).click();
  await expect(page.getByText("₹1.25 Cr", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("₹1.25 Cr", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Archive Property", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Archive property" })
    .click();
  await expect(
    page.getByRole("button", { name: "Restore Property", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to Inventory" }).click();
  await page.getByRole("searchbox").fill(title);
  await expect(page.getByText("No properties match your search")).toBeVisible();
  await page.getByRole("button", { name: "Archived", exact: true }).click();
  await page.getByRole("link", { name: title, exact: true }).click();
  await expect(
    page.getByRole("heading", { name: title, exact: true, level: 1 }),
  ).toBeVisible();
  const detailUrl = page.url();
  await page.goto("/dashboard");
  await expect(
    page.getByLabel("Inventory summary").getByText("30", { exact: true }),
  ).toBeVisible();
  await page.goto(detailUrl);
  await page
    .getByRole("button", { name: "Restore Property", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Restore property" })
    .click();
  await expect(
    page.getByRole("button", { name: "Archive Property", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to Inventory" }).click();
  await expect(
    page.getByRole("link", { name: title, exact: true }),
  ).toBeVisible();
  await page.goto("/dashboard");
  await expect(
    page.getByLabel("Inventory summary").getByText("31", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: title, exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
