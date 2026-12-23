import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = "http://127.0.0.1:5173/mockup.html";
const OUT = "C:\\Users\\Doldo\\AppData\\Local\\Temp\\opencode\\mockup-v6";
fs.mkdirSync(OUT, { recursive: true });
const errors = [];

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
async function snap(page, name) {
  const file = path.join(OUT, name + ".png");
  await page.screenshot({ path: file });
  console.log("shot", file);
}

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text()));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  await snap(page, "01-desktop-home");

  await page.locator('.subject-card[data-act="paper"]').first().click();
  await page.locator(".view-paper").waitFor();
  await page.waitForTimeout(350);
  await snap(page, "02-desktop-paper");

  await page.locator('.mode-card[data-mode="order"]').click();
  await page.locator(".view-practice").waitFor();
  await page.waitForTimeout(350);
  await snap(page, "03-desktop-practice");

  await page.locator('.opt[data-oid="o1"]').click();
  await page.waitForTimeout(200);
  await snap(page, "04-desktop-practice-selected");

  await page.locator('.q-actions [data-act="confirm"]').click();
  await page.waitForTimeout(350);
  await snap(page, "05-desktop-practice-answered");

  await page.locator('.q-actions [data-act="grid"]').click();
  await page.waitForTimeout(300);
  await snap(page, "06-desktop-grid");
  await page.locator("#modalClose").click();
  await page.waitForTimeout(150);

  await page.locator("#backBtn").click();
  await page.locator(".view-paper").waitFor();
  await page.waitForTimeout(250);
  await page.locator('.mode-card[data-mode="flip"]').click();
  await page.locator(".view-flip").waitFor();
  await page.waitForTimeout(350);
  await snap(page, "07-desktop-flip-front");

  await page.locator('.flip-under [data-act="flip-show"]').click();
  await page.waitForTimeout(350);
  await snap(page, "08-desktop-flip-back");

  await page.locator('.flip-rate [data-rate="right"]').click();
  await page.waitForTimeout(700);
  await snap(page, "09-desktop-flip-next");

  await page.locator("#musicPlay").click();
  await page.waitForTimeout(1600);
  await snap(page, "10-desktop-music-playing");
  await page.locator("#musicPlay").click();

  await page.locator('.nav-item[data-nav="stats"]').click();
  await page.locator(".view-stub").waitFor();
  await page.waitForTimeout(300);
  await snap(page, "11-desktop-stub");

  // ---------- 手机 ----------
  const mctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mp = await mctx.newPage();
  mp.on("pageerror", (e) => errors.push("mobile pageerror: " + e.message));
  mp.on("console", (m) => m.type() === "error" && errors.push("mobile console: " + m.text()));
  await mp.goto(BASE, { waitUntil: "networkidle" });
  await mp.waitForTimeout(900);
  await snap(mp, "21-mobile-home");
  const ov = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  if (ov.sw > ov.iw + 1) errors.push("mobile overflow " + JSON.stringify(ov));

  await mp.locator('.subject-card[data-act="paper"]').first().click();
  await mp.locator(".view-paper").waitFor();
  await mp.waitForTimeout(350);
  await snap(mp, "22-mobile-paper");

  await mp.locator('.mode-card[data-mode="order"]').click();
  await mp.locator(".view-practice").waitFor();
  await mp.waitForTimeout(350);
  await snap(mp, "23-mobile-practice");

  await mp.locator('.opt[data-oid="o2"]').click();
  await mp.waitForTimeout(200);
  await snap(mp, "24-mobile-practice-selected");

  await mp.locator('#softbar [data-act="confirm"]').click();
  await mp.waitForTimeout(350);
  await snap(mp, "25-mobile-practice-answered");

  await mp.locator('#softbar [data-act="grid"]').click();
  await mp.waitForTimeout(300);
  await snap(mp, "26-mobile-grid");
  await mp.locator("#modalClose").click();
  await mp.waitForTimeout(150);

  await mp.locator('#softbar [data-act="back"]').click();
  await mp.locator(".view-paper").waitFor();
  await mp.waitForTimeout(250);
  await mp.locator('#softbar [data-act="mode"][data-mode="flip"]').click();
  await mp.locator(".view-flip").waitFor();
  await mp.waitForTimeout(350);
  await snap(mp, "27-mobile-flip-front");

  await mp.locator('#softbar [data-act="flip-show"]').click();
  await mp.waitForTimeout(350);
  await snap(mp, "28-mobile-flip-back");

  await mp.locator('#softbar [data-rate="left"]').click();
  await mp.waitForTimeout(700);
  await snap(mp, "29-mobile-flip-next");

  await mp.locator("#musicLyricToggle").click();
  await mp.waitForTimeout(200);
  await snap(mp, "30-mobile-lyrics-off");
  await mp.locator("#musicLyricToggle").click();
  await mp.waitForTimeout(200);
  await snap(mp, "31-mobile-lyrics-on");

  const ov2 = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  if (ov2.sw > ov2.iw + 1) errors.push("mobile overflow (end) " + JSON.stringify(ov2));

  console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "OK");
  if (errors.length) process.exitCode = 1;
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
