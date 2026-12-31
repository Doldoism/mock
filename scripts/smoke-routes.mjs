import { createRequire } from "node:module";
import { skipAnnouncements } from "./smoke-helpers.mjs";

const require = createRequire("E:/OpenCode Workspace/mock/package.json");
const { chromium } = require("playwright-core");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = "http://127.0.0.1:5173/";
const errors = [];
const check = (cond, msg) => {
  if (!cond) errors.push(msg);
  console.log((cond ? "✓ " : "✗ ") + msg);
};

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
try {
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    await skipAnnouncements(ctx);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => m.type() === "error" && errors.push("console.error: " + m.text()));

    // 深链接：直接打开学科页 / 试卷页
    await page.goto(BASE + "subject/zhongyao-shangpin", { waitUntil: "networkidle" });
    await page.locator(".view-subject").waitFor();
    check((await page.locator(".view-subject .title").innerText()).includes("中药商品学"), "深链接直达中药商品学学科页");
    check(new URL(page.url()).pathname === "/subject/zhongyao-shangpin", "学科页地址栏路径正确");
    check((await page.locator(".view-subject").innerText()).includes("期末重点"), "学科页列出期末重点");
    await page.reload({ waitUntil: "networkidle" });
    await page.locator(".view-subject").waitFor();
    check(new URL(page.url()).pathname === "/subject/zhongyao-shangpin", "刷新学科深链接保持页面");

    await page.goto(BASE + "paper/zhongyao-shangpin-final", { waitUntil: "networkidle" });
    await page.locator(".view-paper").waitFor();
    const paperText = await page.locator(".view-paper").innerText();
    check(paperText.includes("期末重点") && paperText.includes("73"), "深链接直达《期末重点》练习台");
    check(new URL(page.url()).pathname === "/paper/zhongyao-shangpin-final", "试卷页地址栏路径正确");
    await page.reload({ waitUntil: "networkidle" });
    await page.locator(".view-paper").waitFor();
    check((await page.locator(".view-paper").innerText()).includes("期末重点"), "刷新试卷深链接保持页面");

    await page.goto(BASE + "paper/zhongyao-shangpin-xuexitong", { waitUntil: "networkidle" });
    await page.locator(".view-paper").waitFor();
    check((await page.locator(".view-paper").innerText()).includes("学习通选择题"), "深链接直达《学习通选择题》");

    // 深链接进入后页面返回键回到上级
    await page.locator("#backBtn").click();
    await page.locator(".view-subject").waitFor();
    check(new URL(page.url()).pathname === "/subject/zhongyao-shangpin", "深链接试卷页返回键回到学科页");

    // 未知路径回退首页
    await page.goto(BASE + "not/a/route", { waitUntil: "networkidle" });
    await page.locator(".view-subjects").waitFor();
    check(new URL(page.url()).pathname === "/", "未知路径回退首页并清理地址栏");

    // 浏览器前进后退 + 站内跳转不刷新文档
    await page.evaluate(() => {
      window.__mockRouteMarker = "alive";
    });
    await page.locator(".view-subjects .subject-card").first().click();
    await page.locator(".view-subject").waitFor();
    check(new URL(page.url()).pathname === "/subject/zhongyao-shangpin", "站内进入学科更新地址栏");
    await page.locator(".view-subject .subject-card").first().click();
    await page.locator(".view-paper").waitFor();
    check(new URL(page.url()).pathname === "/paper/zhongyao-shangpin-final", "站内进入试卷更新地址栏");
    check((await page.evaluate(() => window.__mockRouteMarker)) === "alive", "SPA 路由切换不刷新文档（音乐播放器不中断）");
    await page.goBack();
    await page.locator(".view-subject").waitFor();
    check(new URL(page.url()).pathname === "/subject/zhongyao-shangpin", "浏览器后退回到学科页");
    await page.goForward();
    await page.locator(".view-paper").waitFor();
    check(new URL(page.url()).pathname === "/paper/zhongyao-shangpin-final", "浏览器前进回到试卷页");

    // 首页不再自动进入做题；未完成的一轮从「继续上次」进入
    await page.locator(".mode-card").filter({ hasText: "刷题" }).click();
    await page.locator(".view-setup").waitFor();
    await page.locator(".q-actions .btn-primary").click();
    await page.locator(".view-practice").waitFor();
    check(new URL(page.url()).pathname === "/practice", "开始做题后地址栏为 /practice");
    await page.waitForTimeout(120);
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.locator(".view-subjects").waitFor();
    check((await page.locator(".view-practice").count()) === 0, "重新打开首页不会自动进入做题");
    check((await page.locator(".resume-card").count()) === 1, "首页保留「继续上次」入口");
    await page.locator(".resume-card").click();
    await page.locator(".view-practice").waitFor();
    check(new URL(page.url()).pathname === "/practice", "从「继续上次」进入做题并更新地址栏");
    await ctx.close();
  }

  // 没有未完成会话时直接打开 /practice 回首页
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await skipAnnouncements(ctx);
    const page = await ctx.newPage();
    await page.goto(BASE + "practice", { waitUntil: "networkidle" });
    await page.locator(".view-subjects").waitFor();
    check(new URL(page.url()).pathname === "/", "无进行中会话时 /practice 回退首页");
    await page.goto(BASE + "subject/zhongyao-shangpin", { waitUntil: "networkidle" });
    await page.locator(".view-subject").waitFor();
    check((await page.locator(".view-subject .title").innerText()).includes("中药商品学"), "手机尺寸深链接直接进学科页");
    await ctx.close();
  }

  console.log("ROUTES smoke passed");
} finally {
  await browser.close();
  if (errors.length) {
    console.log("ERRORS:\n" + errors.join("\n"));
    process.exitCode = 1;
  }
}
