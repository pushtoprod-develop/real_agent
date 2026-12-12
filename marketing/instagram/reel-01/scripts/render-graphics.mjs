import { chromium } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Building2 } from "lucide-react";
import { readFile } from "node:fs/promises";

const assets = new URL("../assets/", import.meta.url);
const output = new URL("../output/", import.meta.url);
const image = (await readFile(new URL("matches.png", assets))).toString(
  "base64",
);
const logo = `<div class="brand"><i>${renderToStaticMarkup(createElement(Building2, { size: 32 }))}</i>Propvia</div>`;
const mockRows = [
  ["Cedar Court", "Available", "Sheet 01"],
  ["Orchid Grove", "Check owner", "Sheet 02"],
  ["Riverstone", "Updated?", "Sheet 03"],
  ["Parkside", "Reserved", "Sheet 02"],
  ["Maple View", "Check price", "Sheet 04"],
  ["Oak Residence", "Call back", "Sheet 03"],
];
const sheet = `<div class="sheet-title">Property inventory <small>FICTIONAL EXAMPLE</small></div>
  <table><thead><tr><th>Property</th><th>Status</th><th>Source</th></tr></thead><tbody>${mockRows.map(([name, status, source]) => `<tr><td>${name}</td><td>${status}</td><td>${source}</td></tr>`).join("")}</tbody></table>`;
const chat = `<div class="sheet-title">Property chats <small>FICTIONAL EXAMPLE</small></div>
  <div class="thread"><p>Is your last listing still available?</p><p>One sec, which spreadsheet was that?</p><p>I thought the price changed yesterday.</p><p>Let me check with the owner.</p></div>`;
const frame =
  '<div class="window"><div class="bar"><b></b><b></b><b></b><span>Propvia workspace</span></div></div>';
const photo = `<div class="photo"><img alt="Actual Propvia matching results" src="data:image/png;base64,${image}"></div>`;
const scenes = [
  [
    "hook-sheet",
    "THE EVERYDAY SEARCH",
    "Still searching through<br><em>Excel &amp; WhatsApp?</em>",
    '<div class="illustration">' + sheet + "</div>",
    "Listings. Updates. Callbacks.",
  ],
  [
    "hook-chat",
    "THE EVERYDAY SEARCH",
    "Still searching through<br><em>Excel &amp; WhatsApp?</em>",
    '<div class="illustration">' + chat + "</div>",
    "One enquiry. Too many places to look.",
  ],
  [
    "requirements",
    "THE BUYER BRIEF",
    "Capture every<br><em>buyer need.</em>",
    frame,
    '<div class="pills"><b>Preferences</b><b>Budget</b><b>Property type</b></div>',
  ],
  [
    "find",
    "MEET PROPVIA",
    "One brief.<br><em>Better options.</em>",
    frame,
    "Your property inventory and customer requirements, together.",
  ],
  [
    "results",
    "PROPERTY MATCHING",
    "Stop searching.<br><em>Start matching.</em>",
    frame,
    '<div class="pills"><b>✓ Location</b><b>✓ Budget</b><b>✓ Configuration</b></div>',
  ],
  [
    "share",
    "SHORTLIST &amp; SHARE",
    "Shortlist.<br><em>Share. Follow up.</em>",
    frame,
    "Review and copy a WhatsApp draft.",
  ],
  [
    "cta",
    "BUILT FOR REAL ESTATE AGENTS",
    "Manage.<br><em>Match. Close.</em>",
    photo,
    '<div class="cta">DM “DEMO” for a walkthrough</div>',
  ],
  [
    "cover",
    "SMART PROPERTY MATCHING",
    "Stop searching.<br><em>Start matching.</em>",
    photo,
    "Smart Property Matching for Real Estate Agents",
  ],
];
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1080, height: 1920 },
  });
  for (const [key, kicker, title, body, foot] of scenes) {
    if (process.env.REEL_COVER_ONLY && key !== "cover") continue;
    await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 85% 29%,#302d71,transparent 53%),linear-gradient(140deg,#191b3e,#0f172a 68%);color:#f8fafc;font:-apple-system-body;font-family:-apple-system,BlinkMacSystemFont,sans-serif}
    main{width:1080px;height:1920px;padding:218px 76px 0;position:relative;overflow:hidden}main:before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(145deg,transparent 0 88px,#ffffff08 89px 90px);pointer-events:none}
    .brand{position:relative;display:flex;align-items:center;gap:15px;font-size:43px;font-weight:780;letter-spacing:-1.25px}.brand i{width:57px;height:57px;background:#4f46e5;border-radius:16px;display:grid;place-items:center}
    .kicker{position:relative;color:#bdb8ff;font-size:23px;letter-spacing:3.5px;font-weight:750;margin-top:58px}h1{position:relative;font-size:91px;line-height:1;letter-spacing:-4.8px;margin:17px 0 0;font-weight:800}em{color:#bcb5ff;font-style:normal}
    .window,.illustration,.photo{position:absolute;left:76px;top:665px;width:928px;height:642px;border:2px solid #aa9fff80;border-radius:24px;background:#f8fafc;overflow:hidden;box-shadow:0 20px 80px #080d20a0}
    .bar,.sheet-title{height:53px;background:#282654;color:white;display:flex;align-items:center;gap:8px;padding:0 20px;font-weight:650;font-size:19px}.bar b{width:9px;height:9px;border-radius:50%;background:#958ce4}.bar span{margin-left:9px}
    .sheet-title{height:66px;font-size:24px;justify-content:space-between}.sheet-title small{letter-spacing:2px;font-size:16px;color:#c9c4fc}
    table{border-collapse:collapse;width:100%;color:#0f172a;font-size:29px}th,td{text-align:left;border:1px solid #e2e8f0;padding:20px}th{background:#e8e6ff}.thread{padding:18px 38px;color:#0f172a;font-size:34px}.thread p{background:#e8e6fc;padding:17px 23px;margin:10px 100px 16px 0;border-radius:20px}.thread p:nth-child(even){background:#dcfce7;margin-left:100px;margin-right:0}
    .photo{height:530px}.photo img{display:block;width:100%;height:100%;object-fit:cover;object-position:72% top}
    footer{position:absolute;left:76px;right:76px;top:1341px;font-size:29px;color:#dedbff;font-weight:600}.pills{display:flex;gap:13px;flex-wrap:wrap}.pills b,.cta{border-radius:14px;background:#4f46e5;color:white;display:inline-block;padding:13px 20px}.pills b{font-size:27px}.cta{margin-top:3px;font-size:36px;font-weight:790;padding:20px 24px}
    .cta-page footer{top:1230px}.cover{padding-top:350px}.cover .photo{top:795px;height:450px}.cover footer{top:1280px}
    </style><main class="${key === "cta" ? "cta-page" : key}">${logo}<div class="kicker">${kicker}</div><h1>${title}</h1>${body}<footer>${foot}</footer></main></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: new URL(
        key === "cover" ? "propvia-reel-01-cover.png" : `${key}.png`,
        key === "cover" ? output : assets,
      ).pathname,
    });
  }
} finally {
  await browser.close();
}
