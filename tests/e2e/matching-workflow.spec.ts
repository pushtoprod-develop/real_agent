import { testStorage } from "../fixtures/storage";
import { expect, test, type Page } from "@playwright/test";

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

async function addFlat(
  page: Page,
  transaction: "SALE" | "RENT",
  title: string,
  price: string,
) {
  await page.goto("/properties");
  await page.getByRole("link", { name: "Add Property" }).click();
  await expect(
    page.getByRole("heading", { name: "Add Property", level: 1 }),
  ).toBeVisible();
  await page.getByLabel("Property title", { exact: true }).fill(title);
  if (transaction === "RENT")
    await page
      .getByRole("combobox", { name: "Transaction type", exact: true })
      .selectOption("RENT");
  await page.getByLabel("Locality", { exact: true }).fill("Wakad");
  await page.getByLabel("BHK configuration").fill("2");
  await page.getByLabel("Carpet area (sq ft)").fill("850");
  await page
    .getByLabel(transaction === "SALE" ? "Sale Price (₹)" : "Monthly Rent (₹)")
    .fill(price);
  await page
    .getByLabel("Address", { exact: true })
    .fill("Private demo address");
  await page
    .getByLabel("Owner name", { exact: true })
    .fill("Private demo owner");
  await page
    .getByLabel("Owner phone number", { exact: true })
    .fill("+12025550193");
  await page
    .getByLabel("Internal notes", { exact: true })
    .fill("Private brokerage note");
  await page.getByRole("button", { name: "Save Property" }).click();
  await expect(
    page.getByRole("heading", { name: title, level: 1 }),
  ).toBeVisible();
  return page.url();
}

async function addCustomer(
  page: Page,
  transaction: "BUY" | "RENT",
  name: string,
  maximum: string,
) {
  await page.goto("/customers");
  await page
    .getByRole("link", { name: "Add Customer", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Add Customer", level: 1 }),
  ).toBeVisible();
  await page.getByLabel("Customer name", { exact: true }).fill(name);
  await page.getByLabel("Mobile number", { exact: true }).fill("+12025550194");
  if (transaction === "RENT")
    await page
      .getByRole("combobox", { name: "Transaction type", exact: true })
      .selectOption("RENT");
  await page.getByRole("checkbox", { name: "Wakad", exact: true }).check();
  await page.getByRole("checkbox", { name: "Baner", exact: true }).check();
  await page.getByRole("checkbox", { name: "2 BHK", exact: true }).check();
  await page
    .getByLabel(
      transaction === "BUY"
        ? "Maximum purchase budget (₹)"
        : "Maximum monthly rent (₹)",
    )
    .fill(maximum);
  await page.getByLabel("Minimum carpet area (sq ft)").fill("850");
  await page.getByLabel("Private customer notes").fill("Private customer note");
  await page.getByRole("button", { name: "Save & Find Matches" }).click();
  await expect(page).toHaveURL(/\/matching\?customerId=[a-f\d-]{36}$/);
  return page.url();
}

test("creates a buyer, ranks a new listing, shares a safe draft and recalculates after changes", async ({
  page,
  context,
}) => {
  const title = "Workflow 2 BHK Flat";
  const profile = "Workflow Buyer";
  const propertyUrl = await addFlat(page, "SALE", title, "7800000");
  const matchUrl = await addCustomer(page, "BUY", profile, "8500000");
  const result = page.getByRole("article", { name: title, exact: true });
  await expect(result.getByText("Exact match", { exact: true })).toBeVisible();
  await expect(result.getByText("100%", { exact: true })).toBeVisible();
  await expect(result.getByText("Preferred locality matched.")).toBeVisible();
  await result.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Prepare WhatsApp Message" }).click();
  const dialog = page.getByRole("dialog", { name: "WhatsApp message preview" });
  const preview = dialog.getByRole("textbox", { name: "Message", exact: true });
  await expect(preview).toHaveValue(
    /Workflow 2 BHK Flat[\s\S]*Wakad, Pune[\s\S]*2 BHK[\s\S]*850 sq ft[\s\S]*₹78 Lakh/,
  );
  expect(await preview.inputValue()).not.toMatch(
    /Private demo owner|Private demo address|Private brokerage note|Private customer note|12025550193/,
  );
  const open = dialog.getByRole("link", { name: "Open WhatsApp" });
  await expect(open).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);
  let interceptions = 0;
  await context.route("https://wa.me/**", async (route) => {
    interceptions++;
    await route.fulfill({
      body: "WhatsApp intercepted",
      contentType: "text/plain",
    });
  });
  expect(interceptions).toBe(0);
  const popupPromise = context.waitForEvent("page");
  await open.click();
  const popup = await popupPromise;
  await expect(popup.getByText("WhatsApp intercepted")).toBeVisible();
  expect(interceptions).toBe(1);
  await popup.close();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.reload();
  await expect(result.getByText("Exact match", { exact: true })).toBeVisible();
  await expect(result.getByRole("checkbox")).not.toBeChecked();

  await page
    .getByRole("link", { name: "Edit Requirements", exact: true })
    .click();
  const maximum = page.getByLabel("Maximum purchase budget (₹)");
  await expect(maximum).toHaveValue("8500000");
  await maximum.fill("7000000");
  await page.getByRole("button", { name: "Save & Find Matches" }).click();
  await expect(
    page.getByRole("heading", { name: "No eligible properties" }),
  ).toBeVisible();
  await expect(result).toHaveCount(0);
  await page
    .getByRole("link", { name: "Edit Requirements", exact: true })
    .first()
    .click();
  await expect(maximum).toHaveValue("7000000");
  await maximum.fill("8500000");
  await page.getByRole("button", { name: "Save & Find Matches" }).click();
  await expect(result.getByText("Exact match", { exact: true })).toBeVisible();

  await page.goto(propertyUrl);
  await page.getByRole("link", { name: "Edit Property", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Availability", exact: true })
    .selectOption("RESERVED");
  await page.getByRole("button", { name: "Save Property" }).click();
  await expect(
    page.getByRole("heading", { name: title, level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("Reserved", { exact: true })).toBeVisible();
  await page.goto(matchUrl);
  await expect(
    page.getByRole("heading", { name: profile, exact: true }),
  ).toBeVisible();
  await expect(result).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("matches monthly rent only and excludes an archived customer until restored", async ({
  page,
}) => {
  const title = "Workflow Rental Flat";
  await addFlat(page, "RENT", title, "25000");
  const matchUrl = await addCustomer(page, "RENT", "Workflow Renter", "25000");
  const result = page.getByRole("article", { name: title });
  await expect(result.getByText("Exact match", { exact: true })).toBeVisible();
  await expect(
    result.getByText("₹25,000/month", { exact: true }),
  ).toBeVisible();
  const customerId = new URL(matchUrl).searchParams.get("customerId");
  await page.goto(`/customers/${customerId}`);
  await page
    .getByRole("button", { name: "Archive Customer", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Archive customer" })
    .click();
  await expect(
    page.getByRole("button", { name: "Restore Customer", exact: true }),
  ).toBeVisible();
  await page.goto(matchUrl);
  await expect(
    page.getByText(/This customer is invalid, archived/),
  ).toBeVisible();
  await expect(result).toHaveCount(0);
  await page.goto("/customers");
  await page.getByRole("button", { name: "Archived", exact: true }).click();
  await page
    .getByRole("link", { name: "Workflow Renter", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Restore Customer", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Restore customer" })
    .click();
  await page.getByRole("link", { name: "Find Matches", exact: true }).click();
  await expect(result.getByText("Exact match", { exact: true })).toBeVisible();
});
