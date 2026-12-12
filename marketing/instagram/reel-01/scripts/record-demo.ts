import { chromium, type Locator, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const base = new URL(process.env.REEL_URL || "http://127.0.0.1:3100");
if (!["localhost", "127.0.0.1"].includes(base.hostname))
  throw new Error("Use a local app server.");
for (const folder of ["recordings", "assets"])
  await mkdir(path.join(root, folder), { recursive: true });
const viewport = { width: 1280, height: 840 };
const agencyId = "749af96d-0fe6-468f-9a10-2e19654fc745";
const customerId = "d5022ac5-2a08-4d40-9eef-1f9d6e6bca01";
const stamp = "2026-12-01T09:00:00.000Z";
const listings = [
  ["Green Heights", "Wakad", 7800000, 900],
  ["Urban Residency", "Baner", 8200000, 850],
  ["West County", "Hinjawadi", 6500000, 900],
  ["Skyline Residency", "Baner", 9500000, 920],
] as const;
const properties = listings.map(
  ([title, locality, priceInr, carpetAreaSqft], index) => ({
    id: `9da799a5-94d5-47ab-8de6-12c13f4b0d0${index + 1}`,
    agencyId,
    title,
    locality,
    city: "Pune",
    transactionType: "SALE",
    propertyType: "FLAT",
    bhk: 2,
    availability: "AVAILABLE",
    priceInr,
    carpetAreaSqft,
    createdAt: stamp,
    updatedAt: stamp,
    archivedAt: null,
  }),
);
const customers = [
  {
    id: customerId,
    agencyId,
    name: "Rahul Sharma",
    phone: "+12025550194",
    status: "NEW",
    createdAt: stamp,
    updatedAt: stamp,
    archivedAt: null,
  },
];
const requirements = [
  {
    id: "1f4bbc26-aa20-4f07-8a10-84d35a131c34",
    customerId,
    agencyId,
    transactionType: "BUY",
    propertyType: "FLAT",
    city: "Pune",
    preferredLocalities: ["Wakad", "Baner"],
    preferredBhks: [2],
    maximumBudgetInr: 8500000,
    minimumCarpetAreaSqft: 850,
    isActive: true,
    createdAt: stamp,
    updatedAt: stamp,
  },
];
const fixture = {
  "propvia:properties:v1": JSON.stringify({ version: 1, properties }),
  "propvia:customers:v1": JSON.stringify({
    version: 1,
    customers,
    requirements,
  }),
};
const browser = await chromium.launch({ args: ["--disable-notifications"] });
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const url = (route: string) => new URL(route, base).href;
const matchRoute = `/matching?customerId=${customerId}`;
const customerRoute = `/customers/${customerId}`;
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, level: 1, exact: true });
const card = (page: Page, name: string) =>
  page.getByRole("article", { name, exact: true });
const manifest: Record<string, { lead: number; elapsed: number }> = {};
async function move(page: Page, locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const bounds = await locator.boundingBox();
  if (bounds)
    await page.mouse.move(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2,
      { steps: 17 },
    );
}
async function click(page: Page, locator: Locator) {
  await move(page, locator);
  await locator.click();
}
async function go(page: Page, route: string, title: string) {
  await page.goto(url(route));
  await heading(page, title).waitFor();
}
async function capture(
  name: string,
  prepare: (page: Page) => Promise<void>,
  action: (page: Page) => Promise<void>,
  seconds: number,
) {
  const context = await browser.newContext({
    viewport,
    recordVideo: { dir: path.join(root, "recordings"), size: viewport },
  });
  await context.route("**/*", (route) =>
    new URL(route.request().url()).origin === base.origin
      ? route.continue()
      : route.abort(),
  );
  await context.addInitScript(
    ({ origin, fixture }) => {
      if (location.origin !== origin) return;
      for (const [key, value] of Object.entries(fixture))
        if (!localStorage.getItem(key)) localStorage.setItem(key, value);
      document.addEventListener("DOMContentLoaded", () => {
        const dot = document.createElement("span");
        dot.style.cssText =
          "position:fixed;z-index:2147483640;pointer-events:none;opacity:0;width:26px;height:26px;border-radius:50%;border:2px solid white;background:#4f46e5b0;box-shadow:0 0 0 3px #4f46e556;transform:translate(-50%,-50%)";
        document.body.append(dot);
        addEventListener("mousemove", (event) => {
          dot.style.opacity = "1";
          dot.style.left = `${event.clientX}px`;
          dot.style.top = `${event.clientY}px`;
        });
        addEventListener("pointerdown", () =>
          dot.animate([{ scale: ".72" }, { scale: "1.32" }, { scale: "1" }], {
            duration: 320,
          }),
        );
      });
    },
    { origin: base.origin, fixture },
  );
  const page = await context.newPage();
  const video = page.video()!;
  let start = 0,
    elapsed = 0;
  try {
    await prepare(page);
    start = performance.now();
    await action(page);
    await pause(Math.max(0, seconds * 1000 - (performance.now() - start)));
    elapsed = (performance.now() - start) / 1000;
  } finally {
    await context.close();
  }
  await video.saveAs(path.join(root, "recordings", `${name}.webm`));
  await video.delete();
  manifest[name] = { lead: 0, elapsed: Number(elapsed.toFixed(3)) };
  console.log(`Captured ${name}`);
}
async function matches(page: Page) {
  await go(page, matchRoute, "Property Matching");
  for (const title of ["Green Heights", "Urban Residency"])
    await card(page, title).getByText("Exact match", { exact: true }).waitFor();
  if (await card(page, "Skyline Residency").count())
    throw new Error("An over-budget listing appeared.");
  await page
    .getByRole("heading", { name: /^Matching properties/ })
    .evaluate((node) => node.scrollIntoView({ block: "start" }));
}
try {
  await capture(
    "requirements",
    async (page) => {
      await go(page, "/properties", "Property Inventory");
      await page
        .getByRole("link", { name: "Green Heights", exact: true })
        .waitFor();
      await go(page, `${customerRoute}/edit`, "Edit Customer");
      await page
        .getByRole("checkbox", { name: "Wakad", exact: true })
        .waitFor();
      await page
        .getByText("Property requirements", { exact: true })
        .evaluate((node) => node.scrollIntoView({ block: "start" }));
      await page.getByLabel("Maximum purchase budget (₹)").waitFor({
        state: "visible",
      });
      await pause(500);
    },
    async (page) => {
      await move(
        page,
        page.getByRole("checkbox", { name: "Wakad", exact: true }),
      );
      await pause(700);
      await move(
        page,
        page.getByRole("checkbox", { name: "Baner", exact: true }),
      );
      await pause(550);
      await move(
        page,
        page.getByRole("checkbox", { name: "2 BHK", exact: true }),
      );
      await pause(700);
      await move(page, page.getByLabel("Maximum purchase budget (₹)"));
    },
    5,
  );
  await capture(
    "find",
    async (page) => {
      await go(page, customerRoute, "Rahul Sharma");
      await page
        .getByRole("link", { name: "Find Matches", exact: true })
        .waitFor({ state: "visible" });
      await pause(500);
    },
    async (page) => {
      const find = page.getByRole("link", {
        name: "Find Matches",
        exact: true,
      });
      await move(page, find);
      await pause(2500);
      await click(page, find);
      await card(page, "Green Heights").getByText("Exact match").waitFor();
    },
    5,
  );
  await capture(
    "results",
    matches,
    async (page) => {
      await page.screenshot({ path: path.join(root, "assets", "matches.png") });
      await move(page, card(page, "Green Heights").getByText("100%"));
      await pause(900);
      await move(page, card(page, "Urban Residency").getByText("100%"));
      await pause(900);
      await click(
        page,
        card(page, "Green Heights").getByText("Score breakdown"),
      );
    },
    7,
  );
  await capture(
    "share",
    matches,
    async (page) => {
      await click(page, card(page, "Green Heights").getByRole("checkbox"));
      await pause(330);
      await click(page, card(page, "Urban Residency").getByRole("checkbox"));
      await click(
        page,
        page.getByRole("button", { name: "Prepare WhatsApp Message" }),
      );
      const preview = page.getByRole("dialog", {
        name: "WhatsApp message preview",
      });
      const message = await preview
        .getByRole("textbox", { name: "Message" })
        .inputValue();
      if (
        !message.includes("Green Heights") ||
        !message.includes("Urban Residency") ||
        message.includes("+1202")
      )
        throw new Error("Unexpected share draft.");
    },
    4,
  );
  await writeFile(
    path.join(root, "recordings", "manifest.json"),
    JSON.stringify(manifest, null, 2),
  );
} finally {
  await browser.close();
}
