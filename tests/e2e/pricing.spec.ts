import { expect, test } from "@playwright/test";

test("shows published pricing and routes workspace signup to registration", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Pricing", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Simple pricing for your real estate business.",
    }),
  ).toBeVisible();

  const professional = page.getByRole("region", { name: "Professional" });
  await expect(professional.getByText("₹599", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Annual", exact: true }).click();
  await expect(professional.getByText("₹5,999", { exact: true })).toBeVisible();
  await expect(
    professional.getByText(/Save ₹1,189 compared with ₹7,188/),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("link", { name: "Annual", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  await expect(
    page
      .getByRole("region", { name: "Founding Customer" })
      .getByText("Invitation only"),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Agency" }).getByText("Coming soon"),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  await professional.getByRole("link", { name: "Free trial details" }).click();
  await expect(
    page.getByRole("region", { name: "7-day free trial" }),
  ).toContainText("When registration opens");
  await professional
    .getByRole("link", { name: "Start your workspace" })
    .click();
  await expect(page).toHaveURL(/\/register$/);
});
