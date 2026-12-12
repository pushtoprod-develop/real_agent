import { chromium } from "@playwright/test";
import { copyFile, mkdir } from "node:fs/promises";

const assets = new URL("../assets/", import.meta.url);
const output = new URL("../output/", import.meta.url);
await mkdir(assets, { recursive: true });
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  });
  const cards = [
    {
      name: "start",
      label: "FOR REAL ESTATE AGENTS",
      title: "Your buyer is on the line.",
      sub: "Could you build their shortlist before they hang up?",
    },
    {
      name: "end",
      label: "PROPERTY INVENTORY · MATCHING · SHORTLISTS",
      title: "Manage. Match. Close.",
      sub: "Request a personal Propvia demo.",
    },
  ];
  for (const card of cards) {
    await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><style>
      *{box-sizing:border-box}
      body{margin:0;background:radial-gradient(ellipse at 85% 20%,#33358b 0,transparent 60%),#141932;color:white;font:42px -apple-system,sans-serif}
      main{padding:145px 145px 90px;height:1080px;display:flex;flex-direction:column;justify-content:center}
      .logo{font-family:-apple-system,sans-serif;font-weight:800;letter-spacing:-2px;font-size:62px;margin-bottom:85px}
      .logo span{display:inline-block;width:16px;height:50px;border-radius:7px;background:#8278ff;margin-right:16px}
      h1{font-size:116px;line-height:1.2;margin:25px 0;max-width:1600px}
      p{color:#d2d8ff;margin:18px 0;font-weight:500}
      .label{font-size:38px;color:#c0bfff;margin:0}
    </style><main><div class="logo"><span></span>Propvia</div><p class="label">${card.label}</p><h1>${card.title}</h1><p>${card.sub}</p></main></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: new URL(`promo-${card.name}.png`, assets).pathname,
    });
  }
  await copyFile(
    new URL("promo-start.png", assets),
    new URL("propvia-promo-cover-en.png", output),
  );
} finally {
  await browser.close();
}
