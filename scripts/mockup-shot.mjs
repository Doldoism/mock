import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = "http://127.0.0.1:5173/mockup.html";
const OUT = "C:\\Users\\Doldo\\AppData\\Local\\Temp\\opencode\\mockup-v4";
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
  await page.waitForTimeout(700);
  await snap(page, "01-desktop-home");

  await page.locator('[data-view="subjects"] .subject-row').first().click();
  await page.locator('[data-view="paper"].is-active').waitFor();
  await page.waitForTimeout(200);
  await snap(page, "02-desktop-paper");

  await page.locator('[data-view="paper"] .mode-btn').filter({ hasText: "顺序练习" }).click();
  await page.locator('[data-view="practice"].is-active').waitFor();
  await page.waitForTimeout(200);
  await snap(page, "03-desktop-practice");

  await page.locator('#practiceOptions .opt[data-opt="A"]').click();
  await page.locator("#practiceConfirm").click();
  await page.waitForTimeout(200);
  await snap(page, "04-desktop-practice-wrong");
  await page.locator("#openAnswerCard").click();
  await page.waitForTimeout(200);
  await snap(page, "05-desktop-answer-card");
  await page.locator("#dialogClose").click();

  await page.locator('[data-view="practice"] [data-back]').click();
  await page.locator('[data-view="paper"].is-active').waitFor();
  await page.locator('[data-view="paper"] .mode-btn').filter({ hasText: "翻卡速刷" }).click();
  await page.locator('[data-view="flip"].is-active').waitFor();
  await page.waitForTimeout(300);
  await snap(page, "06-desktop-flip-front");
  await page.locator("#flipShow").click();
  await page.waitForTimeout(650);
  await snap(page, "07-desktop-flip-back");
  await page.locator("#flipNo").click();
  await page.waitForTimeout(550);
  await snap(page, "08-desktop-flip-next");

  await page.locator("#musicLyricToggle").click();
  await page.locator("#musicPlay").click();
  await page.waitForTimeout(1600);
  await snap(page, "09-desktop-flip-lyrics");
  await page.locator("#musicPlay").click();

  await page.locator('.topnav .nav-item[data-nav="stats"]').click();
  await page.locator('[data-view="stats"].is-active').waitFor();
  await page.waitForTimeout(150);
  await snap(page, "10-desktop-stats");

  await page.locator('.topnav .nav-item[data-nav="wrongbook"]').click();
  await page.locator('[data-view="wrongbook"].is-active').waitFor();
  await page.waitForTimeout(150);
  await snap(page, "11-desktop-wrongbook");

  await page.locator('.topnav .nav-item[data-nav="settings"]').click();
  await page.locator('[data-view="settings"].is-active').waitFor();
  await page.waitForTimeout(150);
  await snap(page, "12-desktop-settings");

  // 手机
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await mctx.newPage();
  mp.on("pageerror", (e) => errors.push("mobile pageerror: " + e.message));
  mp.on("console", (m) => m.type() === "error" && errors.push("mobile console: " + m.text()));
  await mp.goto(BASE, { waitUntil: "networkidle" });
  await mp.waitForTimeout(700);
  await snap(mp, "21-mobile-home");
  const ov = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  if (ov.sw > ov.iw + 1) errors.push("mobile overflow " + JSON.stringify(ov));

  await mp.locator('[data-view="subjects"] .subject-row').first().click();
  await mp.locator('[data-view="paper"].is-active').waitFor();
  await mp.waitForTimeout(200);
  await snap(mp, "22-mobile-paper");

  await mp.locator('#skRight').click();
  await mp.locator('[data-view="practice"].is-active').waitFor();
  await mp.waitForTimeout(200);
  await snap(mp, "23-mobile-practice");
  await mp.locator('#practiceOptions .opt[data-opt="B"]').click();
  await mp.locator('#skRight').click();
  await mp.waitForTimeout(200);
  await snap(mp, "24-mobile-practice-result");

  await mp.locator('#skCenter').click();
  await mp.waitForTimeout(150);
  await snap(mp, "25-mobile-answer-card");
  await mp.locator('#dialogClose').click();

  await mp.locator('#skLeft').click();
  await mp.locator('[data-view="paper"].is-active').waitFor();
  await mp.locator('#skCenter').click();
  await mp.locator('[data-view="flip"].is-active').waitFor();
  await mp.waitForTimeout(300);
  await snap(mp, "26-mobile-flip-front");
  await mp.locator('#skCenter').click();
  await mp.waitForTimeout(650);
  await snap(mp, "27-mobile-flip-back");

  await mp.locator('#mobileMenuBtn').click();
  await mp.waitForTimeout(150);
  await snap(mp, "28-mobile-menu");
  await mp.locator('#mobileMenuClose').click();
  await mp.locator('#musicLyricToggle').click();
  await mp.locator('#musicPlay').click();
  await mp.waitForTimeout(1600);
  await snap(mp, "29-mobile-lyrics");
  await mp.locator('#musicPlay').click();
  await mp.locator('#musicLyricToggle').click();

  console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "OK");
  if (errors.length) process.exitCode = 1;
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
