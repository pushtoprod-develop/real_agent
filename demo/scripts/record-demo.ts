import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium, type Locator, type Page } from "@playwright/test";

const root = fileURLToPath(new URL("..", import.meta.url));
const base = new URL(process.env.DEMO_URL ?? "http://127.0.0.1:3200");
if (!["127.0.0.1", "localhost"].includes(base.hostname))
  throw new Error("Use a local Propvia server.");
const check = await fetch(new URL("/dashboard", base));
if (!check.ok)
  throw new Error("Start the local Propvia server before recording.");
for (const dir of ["recordings", "assets", "output"])
  await mkdir(path.join(root, dir), { recursive: true });
type Scene = {
  scene: number;
  title: string;
  length: number;
  beats: { start: number; seconds: number }[];
};
const timings: Scene[] = JSON.parse(
  await readFile(path.join(root, "audio/timing.json"), "utf8"),
);
const browser = await chromium.launch({ args: ["--disable-notifications"] });
const viewport = { width: 1920, height: 1080 };
const agencyId = "749af96d-0fe6-468f-9a10-2e19654fc745";
const stamp = "2026-12-01T09:00:00.000Z";
const rows = [
  ["Green Heights", "Wakad", "SALE", 7800000, 900, "AVAILABLE"],
  ["Urban Residency", "Baner", "SALE", 8200000, 850, "AVAILABLE"],
  ["West County", "Hinjawadi", "SALE", 6500000, 900, "AVAILABLE"],
  ["Skyline Residency", "Baner", "SALE", 9500000, 920, "AVAILABLE"],
  ["Parkside Court", "Balewadi", "RENT", 28000, 780, "AVAILABLE"],
  ["Cedar Grove", "Kharadi", "RENT", 32000, 825, "RESERVED"],
  ["Riverwalk Homes", "Wakad", "RENT", 26000, 760, "AVAILABLE"],
  ["Maple Avenue", "Hinjawadi", "SALE", 7200000, 810, "CLOSED"],
] as const;
const properties = rows.map(
  (
    [title, locality, transactionType, priceInr, carpetAreaSqft, availability],
    i,
  ) => ({
    id: `8bcc939e-d77a-4a38-97af-${String(i + 1).padStart(12, "0")}`,
    agencyId,
    title,
    locality,
    city: "Pune",
    propertyType: "FLAT",
    bhk: 2,
    transactionType,
    priceInr,
    carpetAreaSqft,
    availability,
    createdAt: stamp,
    updatedAt: stamp,
    archivedAt: null,
  }),
);
const inventory = JSON.stringify({ version: 1, properties });
const customerKey = "propvia:customers:v1";
let customers = "";
let customerId = "";
const speed = Number(process.env.DEMO_SPEED ?? 1);
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const matchPath = () => `/matching?customerId=${customerId}`;
const full = (route: string) => new URL(route, base).href;
const badgeText = [
  "",
  "Less searching. More selling.",
  "All your properties. One place.",
  "Understand every customer’s needs.",
  "Find suitable properties in seconds.",
  "Shortlist. Share. Follow up.",
  "",
  "",
];
const mark =
  '<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 15h2m3 6v-4"/></svg>';
const brand = `<div class="brand"><span>${mark}</span>Propvia</div>`;
function shell(content: string, extra = "") {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><style>
  *{box-sizing:border-box}body{margin:0;background:#101633;color:#fff;font:26px -apple-system,BlinkMacSystemFont,"Helvetica Neue",sans-serif;overflow:hidden}
  section{height:1080px;padding:100px 145px;background:radial-gradient(ellipse at 89% 22%,#33358b 0,transparent 57%),linear-gradient(131deg,#111631,#151b48);display:flex;flex-direction:column;justify-content:center}
  .brand{display:flex;align-items:center;gap:22px;font-size:44px;font-weight:750;letter-spacing:-1px}.brand span{display:grid;place-items:center;width:70px;height:70px;border-radius:20px;background:#5147ea}
  h1{font-size:104px;line-height:1.02;letter-spacing:-5px;margin:70px 0 25px}p{color:#ccd2ff;font-size:32px;line-height:1.4;margin:0 0 35px}
  .modules{display:flex;gap:18px;flex-wrap:wrap;margin:10px 0 35px}.modules b{color:#e7eaff;background:#ffffff13;border:1px solid #ffffff26;border-radius:12px;padding:14px 23px;font-size:24px}
  .cta{font-weight:650;color:#fff}.mark{height:6px;width:92px;background:#9b97ff;border-radius:8px;margin-bottom:26px}
  ${extra}</style>${content}</html>`;
}
async function go(page: Page, route: string, heading: string) {
  await page.goto(full(route));
  await page
    .getByRole("heading", { name: heading, level: 1, exact: true })
    .waitFor();
  await page.locator("main").evaluate((main) => {
    main.style.zoom = "1.15";
  });
}
async function point(page: Page, item: Locator) {
  await item.scrollIntoViewIfNeeded();
  const box = await item.boundingBox();
  if (box)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
      steps: 14,
    });
}
async function click(page: Page, item: Locator) {
  await point(page, item);
  await item.click();
}
async function type(page: Page, item: Locator, value: string) {
  await click(page, item);
  await item.fill("");
  await item.pressSequentially(value, { delay: 35 });
}
const link = (p: Page, name: string) =>
  p.getByRole("link", { name, exact: true }).first();
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first();
const label = (p: Page, name: string) => p.getByLabel(name, { exact: true });
const find = (p: Page, name: string) =>
  p.getByRole("article", { name, exact: true });
async function sectionTop(page: Page, item: Locator) {
  await item.evaluate((node) =>
    node.scrollIntoView({ block: "start", behavior: "smooth" }),
  );
  await pause(430);
}

const manifest = [];
try {
  for (const scene of process.env.DEMO_THUMBNAIL_ONLY ? [] : timings) {
    const key = String(scene.scene).padStart(2, "0");
    const context = await browser.newContext({
      viewport,
      recordVideo: { dir: path.join(root, "recordings"), size: viewport },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await context.route("**/*", (route) =>
      new URL(route.request().url()).origin === base.origin
        ? route.continue()
        : route.abort(),
    );
    await context.addInitScript(
      ({ origin, inventory, customers, key }) => {
        if (location.origin !== origin) return;
        if (!localStorage.getItem("propvia:properties:v1"))
          localStorage.setItem("propvia:properties:v1", inventory);
        if (customers && !localStorage.getItem(key))
          localStorage.setItem(key, customers);
        if (self !== top) return;
        document.addEventListener("DOMContentLoaded", () => {
          const cursor = document.createElement("div");
          cursor.style.cssText =
            "position:fixed;pointer-events:none;z-index:2147483640;width:23px;height:23px;border-radius:50%;border:2px solid #fff;background:#4f46e5ab;box-shadow:0 0 0 2px #4f46e566;transform:translate(-50%,-50%);opacity:0";
          document.body.append(cursor);
          addEventListener("mousemove", (event) => {
            cursor.style.left = `${event.clientX}px`;
            cursor.style.top = `${event.clientY}px`;
            cursor.style.opacity = "1";
          });
          addEventListener("pointerdown", () =>
            cursor.animate(
              [{ scale: ".75" }, { scale: "1.25" }, { scale: "1" }],
              { duration: 300 },
            ),
          );
        });
      },
      { origin: base.origin, inventory, customers, key: customerKey },
    );
    const page = await context.newPage();
    const video = page.video()!;
    let start = 0;
    let elapsed = 0;
    const beat = async (n: number, callback: () => Promise<unknown>) => {
      const time = scene.beats[n].start * 1000 * speed;
      await pause(Math.max(0, time - (performance.now() - start)));
      await callback();
    };
    async function caption() {
      const text = badgeText[scene.scene - 1];
      if (!text) return;
      await page.evaluate((value) => {
        const badge = document.createElement("div");
        badge.textContent = value;
        badge.style.cssText =
          "position:fixed;right:28px;bottom:25px;z-index:20;border-radius:12px;padding:12px 18px;background:#171d48;color:white;font-size:17px;font-weight:650;box-shadow:0 5px 18px #0f172a30;pointer-events:none";
        document.body.append(badge);
      }, text);
    }
    try {
      if (scene.scene === 1 || scene.scene === 8) {
        await page.setContent(
          shell(
            `<section>${brand}<h1>Manage. Match. Close.</h1><div class="mark"></div>${scene.scene === 1 ? "<p>One workspace for real estate agents</p>" : '<div class="modules"><b>Property inventory</b><b>Customer requirements</b><b>Property matching</b></div><p class="cta">Request a personal walkthrough.</p>'}</section>`,
          ),
        );
      } else if (scene.scene === 2) {
        await go(page, "/dashboard", "Dashboard");
        await page
          .getByRole("heading", { name: "Customer coverage" })
          .waitFor();
      } else if (scene.scene === 3) {
        await go(page, "/properties", "Property Inventory");
        await page.getByRole("searchbox").waitFor();
      } else if (scene.scene === 4) {
        await go(page, "/customers", "Customers");
      } else if (scene.scene === 7) {
        await page.goto(full("/dashboard"));
        await page.setContent(
          shell(
            `<section style="display:grid;grid-template-columns:1fr 460px;gap:95px;align-items:center"><div>${brand}<h1 style="font-size:77px">Your property business,<br> wherever you go.</h1><div class="mark"></div><p>Inventory, customers and matches on mobile</p></div><div style="background:#0d1331;border:2px solid #7974ce;border-radius:46px;padding:15px;box-shadow:0 28px 80px #07091b"><iframe title="Propvia mobile workspace" style="border:0;width:426px;height:820px;border-radius:32px;background:#f8fafc" src="${full("/properties")}"></iframe></div></section>`,
          ),
        );
        await page
          .frameLocator("iframe")
          .getByRole("heading", { name: "Property Inventory", level: 1 })
          .waitFor();
      } else {
        await go(page, matchPath(), "Property Matching");
        await find(page, "Green Heights").waitFor();
        if (scene.scene === 5) {
          await find(page, "Urban Residency")
            .getByText("Exact match")
            .waitFor();
          await find(page, "West County").getByText("Partial match").waitFor();
          if (await find(page, "Skyline Residency").count())
            throw new Error("Over-budget listing was unexpectedly eligible.");
          await go(page, `/customers/${customerId}`, "Rahul Sharma");
        }
      }
      await caption();
      start = performance.now();
      if (scene.scene === 1) {
        await beat(1, async () => {
          await go(page, "/dashboard", "Dashboard");
          await page
            .getByRole("heading", { name: "Customer coverage" })
            .waitFor();
        });
      } else if (scene.scene === 2) {
        await beat(0, () =>
          point(
            page,
            page
              .getByRole("navigation", { name: "Workspace" })
              .getByRole("link", { name: "Properties", exact: true }),
          ),
        );
        await beat(1, () =>
          point(
            page,
            page
              .getByRole("navigation", { name: "Workspace" })
              .getByRole("link", { name: "Customers", exact: true }),
          ),
        );
      } else if (scene.scene === 3) {
        await beat(1, async () => {
          await type(page, page.getByRole("searchbox"), "Wakad");
          await click(
            page,
            page.locator("summary").filter({ hasText: "Filters" }),
          );
          await page.getByRole("combobox", { name: /^BHK/ }).selectOption("2");
          await pause(1100);
          await click(
            page,
            page.locator("summary").filter({ hasText: "Filters" }),
          );
        });
        await beat(2, async () => {
          await click(page, link(page, "Green Heights"));
          await page
            .getByRole("heading", { name: "Green Heights", level: 1 })
            .waitFor();
          await pause(1300);
          await click(page, link(page, "Edit Property"));
          await label(page, "Society or project name").waitFor();
          await type(
            page,
            label(page, "Society or project name"),
            "Green Heights",
          );
          await click(page, button(page, "Save Property"));
          await page
            .getByRole("heading", { name: "Green Heights", level: 1 })
            .waitFor();
        });
      } else if (scene.scene === 4) {
        await beat(0, async () => {
          await click(page, link(page, "Add Customer"));
          await page
            .getByRole("heading", { name: "Add Customer", level: 1 })
            .waitFor();
          await type(page, label(page, "Customer name"), "Rahul Sharma");
          await type(page, label(page, "Mobile number"), "+12025550194");
          for (const name of ["Wakad", "Baner", "2 BHK"])
            await click(
              page,
              page.getByRole("checkbox", { name, exact: true }),
            );
        });
        await beat(1, async () => {
          await type(
            page,
            label(page, "Maximum purchase budget (₹)"),
            "8500000",
          );
          await type(page, label(page, "Minimum carpet area (sq ft)"), "850");
        });
        await beat(2, async () => {
          await click(page, button(page, "Save Customer"));
          await page
            .getByRole("heading", { name: "Rahul Sharma", level: 1 })
            .waitFor();
          customers = await page.evaluate(
            (key) => localStorage.getItem(key) ?? "",
            customerKey,
          );
          customerId = JSON.parse(customers).customers[0].id;
          await point(page, link(page, "Find Matches"));
        });
      } else if (scene.scene === 5) {
        await beat(0, async () => {
          await click(page, link(page, "Find Matches"));
          await sectionTop(
            page,
            page.getByRole("heading", { name: /^Matching properties/ }),
          );
        });
        await page.screenshot({ path: path.join(root, "assets/matching.png") });
        await beat(1, () =>
          click(page, find(page, "Green Heights").getByText("Score breakdown")),
        );
        await beat(2, async () => {
          await sectionTop(page, find(page, "West County"));
          await point(
            page,
            find(page, "West County").getByText("Partial match"),
          );
        });
      } else if (scene.scene === 6) {
        await beat(0, async () => {
          await sectionTop(
            page,
            page.getByRole("heading", { name: /^Matching properties/ }),
          );
          for (const title of ["Green Heights", "Urban Residency"]) {
            await click(page, find(page, title).getByRole("checkbox"));
            await pause(420);
          }
          await page.getByRole("heading", { name: /2 selected/ }).waitFor();
        });
        await beat(1, async () => {
          await click(page, button(page, "Prepare WhatsApp Message"));
          const dialog = page.getByRole("dialog", {
            name: "WhatsApp message preview",
          });
          await dialog.getByRole("textbox", { name: "Message" }).waitFor();
          const message = await dialog
            .getByRole("textbox", { name: "Message" })
            .inputValue();
          if (
            !message.includes("Green Heights") ||
            !message.includes("Urban Residency") ||
            message.includes("+1202")
          )
            throw new Error("Unexpected sharing content.");
          await pause(2500);
          await click(
            page,
            dialog.getByRole("button", { name: "Copy Message" }),
          );
          await dialog.getByText("Message copied.").waitFor();
        });
      } else if (scene.scene === 7) {
        const frame = page.frameLocator("iframe");
        await beat(0, async () => {
          await frame.getByRole("article").first().waitFor();
          await frame
            .getByRole("article")
            .first()
            .evaluate((node) => node.scrollIntoView({ behavior: "smooth" }));
        });
        await beat(1, async () => {
          await frame.getByRole("button", { name: "Open navigation" }).click();
          await frame
            .getByRole("navigation", { name: "Workspace" })
            .getByRole("link", { name: "Customers", exact: true })
            .click();
          await frame
            .getByRole("link", { name: "Rahul Sharma", exact: true })
            .click();
          await frame
            .getByRole("heading", { name: "Rahul Sharma", level: 1 })
            .waitFor();
          await pause(2300);
          await frame
            .getByRole("link", { name: "Find Matches", exact: true })
            .click();
          await frame.getByRole("article", { name: "Green Heights" }).waitFor();
          await frame
            .getByRole("article", { name: "Green Heights" })
            .evaluate((node) => node.scrollIntoView({ behavior: "smooth" }));
        });
      }
      await pause(
        Math.max(0, scene.length * 1000 * speed - (performance.now() - start)),
      );
      elapsed = (performance.now() - start) / 1000;
    } finally {
      await context.close();
    }
    await video.saveAs(path.join(root, "recordings", `scene-${key}.webm`));
    await video.delete();
    manifest.push({
      ...scene,
      raw: `scene-${key}.webm`,
      elapsed: Number(elapsed.toFixed(3)),
    });
    await writeFile(
      path.join(root, "recordings/scene-manifest.json"),
      JSON.stringify(manifest, null, 2),
    );
    console.log(`Captured scene ${key} (${elapsed.toFixed(2)}s)`);
  }
  const thumbnail = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const screenshot = (
    await readFile(path.join(root, "assets/matching.png"))
  ).toString("base64");
  await thumbnail.setContent(
    shell(
      `<section style="height:720px;padding:64px;display:grid;grid-template-columns:500px 625px;align-items:center;gap:26px"><div>${brand}<h1 style="font-size:66px;letter-spacing:-3px;margin-top:45px">Find the Right Property in Seconds</h1><div class="mark"></div><p style="font-size:23px">Property Management for Real Estate Agents</p></div><div style="border-radius:20px;border:4px solid #8179fc;overflow:hidden;background:#f8fafc;box-shadow:0 20px 60px #080d2b;aspect-ratio:1.25"><img alt="Propvia matching results" src="data:image/png;base64,${screenshot}" style="display:block;width:100%;height:100%;object-fit:cover;object-position:50% center"></div></section>`,
    ),
  );
  await thumbnail.screenshot({
    path: path.join(root, "output/propvia-thumbnail.png"),
  });
} finally {
  await browser.close();
}
