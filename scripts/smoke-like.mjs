import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { skipAnnouncements } from "./smoke-helpers.mjs";

const require = createRequire("E:/OpenCode Workspace/mock/package.json");
const { chromium } = require("playwright-core");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = "http://127.0.0.1:5173/";
const SHOTS = "C:\\Users\\Doldo\\AppData\\Local\\Temp\\opencode\\v6-smoke";
const errors = [];
const check = (cond, msg) => {
  if (!cond) errors.push(msg);
  console.log((cond ? "✓ " : "✗ ") + msg);
};

const browser = await chromium.launch({ executablePath: EDGE, headless: true });

async function mockLikes(context, initial = 41) {
  const state = { count: initial, rows: new Map(), requests: [] };
  await context.route("**/api/likes", async (route) => {
    const req = route.request();
    if (req.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ count: state.count }),
      });
      return;
    }
    let body = {};
    try {
      body = JSON.parse(req.postData() || "{}");
    } catch {
      body = {};
    }
    state.requests.push(body);
    if (body.action === "like") {
      const id = `like-${state.rows.size + 1}`;
      const token = `token-${state.rows.size + 1}`;
      state.rows.set(id, { token, name: null });
      state.count += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ count: state.count, id, token }),
      });
      return;
    }
    if (body.action === "name") {
      const row = state.rows.get(body.id);
      if (!row || row.token !== body.token) {
        await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "not_found" }) });
        return;
      }
      row.name = body.name;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ count: state.count, name: body.name }),
      });
      return;
    }
    await route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "bad_request" }) });
  });
  return state;
}

try {
  // ---- 桌面端：暗→亮动效 → 动效后弹锚定气泡 → 留称呼 → 刷新保持 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    await skipAnnouncements(ctx);
    const state = await mockLikes(ctx, 41);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => m.type() === "error" && errors.push("console.error: " + m.text()));
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.locator(".view-subjects").waitFor();
    const btn = page.locator(".like-btn-rail");
    await btn.waitFor();
    await page.locator(".like-btn-rail .like-count").waitFor();
    check((await page.locator(".like-btn-rail .like-count").innerText()).trim() === "41", "桌面左栏显示初始点赞数");
    check((await page.locator(".like-btn-rail .like-label").innerText()).trim() === "赞一下", "未点赞时为暗态「赞一下」");
    await page.screenshot({ path: path.join(SHOTS, "like-01-desktop-idle.png") });

    await btn.click();
    await page.waitForTimeout(140);
    check((await page.locator(".like-heart.is-burst").count()) === 1, "点击后播放点亮/爆开动效");
    check((await page.locator(".like-pop").count()) === 0, "动效播放期间气泡不提前弹出");
    await page.screenshot({ path: path.join(SHOTS, "like-02-desktop-burst.png") });

    await page.locator(".like-pop").waitFor({ timeout: 2000 });
    check((await page.locator(".like-pop-title").innerText()).includes("你愿意留下你的称呼吗？"), "动效结束后弹出称呼气泡");
    const popText = await page.locator(".like-pop").innerText();
    const inputPlaceholder = await page.locator(".like-pop-input").getAttribute("placeholder");
    check(inputPlaceholder === "你的称呼" && !popText.includes("选填") && !popText.includes("不填也可以") && !popText.includes("赞已经记下来了"), "气泡以引导留名为主，不含选填/不填也可以字样");
    check((await page.locator(".like-pop-btn.secondary").innerText()).trim() === "不了", "弱化按钮文案为「不了」");
    check((await page.locator(".like-pop-layer").count()) === 1, "气泡外有阴影蒙层");
    const popBox = await page.locator(".like-pop").boundingBox();
    const btnBox = await page.locator(".like-btn-rail").boundingBox();
    check(Boolean(popBox && btnBox && popBox.width <= 320 && popBox.height < 300), "称呼气泡是小浮窗而非全屏弹窗");
    check(Boolean(popBox && btnBox && popBox.y + popBox.height <= btnBox.y + 4), "气泡锚定在点赞按钮上方");
    await page.waitForTimeout(260);
    await page.screenshot({ path: path.join(SHOTS, "like-03-desktop-pop.png") });

    const input = page.locator(".like-pop-input");
    check((await page.locator(".like-pop-btn.primary").isDisabled()), "未填称呼时主按钮禁用");
    await input.fill("小明");
    await page.locator(".like-pop-btn.primary").click();
    await page.locator(".like-pop").waitFor({ state: "hidden" });
    check((await page.locator(".like-btn-rail .like-count").innerText()).trim() === "42", "点赞后计数加一并同步服务端总数");
    check((await page.locator(".like-btn-rail").getAttribute("aria-pressed")) === "true", "点赞后按钮为已赞状态");
    check((await page.locator(".like-btn-rail .like-label").innerText()).trim() === "已赞", "点赞后文案变为已赞");
    check(state.rows.size === 1 && [...state.rows.values()][0].name === "小明", "称呼已提交到后端接口");
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("mock:like:v1") || "{}"));
    check(stored.name === "小明" && Boolean(stored.id) && Boolean(stored.token), "本机保存点赞身份与称呼");
    await page.screenshot({ path: path.join(SHOTS, "like-04-desktop-liked.png") });

    await page.reload({ waitUntil: "networkidle" });
    await page.locator(".like-btn-rail").waitFor();
    await page.locator(".like-btn-rail .like-count").waitFor();
    check((await page.locator(".like-btn-rail .like-count").innerText()).trim() === "42", "刷新后仍显示已赞与计数");
    check((await page.locator(".like-btn-rail").getAttribute("aria-pressed")) === "true", "刷新后已赞状态保留");

    await page.locator(".like-btn-rail").click();
    await page.locator(".like-pop").waitFor();
    check((await page.locator(".like-pop-title").innerText()).includes("小明"), "再次点击显示已留称呼");
    check((await page.locator(".like-pop-input").inputValue()) === "小明", "再次打开预填已保存称呼");
    await page.locator(".like-pop-layer").click({ position: { x: 6, y: 6 } });
    await page.locator(".like-pop").waitFor({ state: "hidden" });
    check((await page.locator(".like-pop").count()) === 0, "点击蒙层关闭气泡");

    await ctx.close();
  }

  // ---- 手机端：菜单底栏点赞 + 跳过留称呼 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await skipAnnouncements(ctx);
    const state = await mockLikes(ctx, 42);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => m.type() === "error" && errors.push("console.error: " + m.text()));
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.locator(".view-subjects").waitFor();
    check((await page.locator(".like-btn-rail").isVisible()) === false, "手机端隐藏左栏点赞按钮");
    await page.locator(".softbar .soft-key.is-left").click();
    await page.getByRole("dialog").waitFor();
    const menuLike = page.locator(".like-btn-menu");
    await menuLike.waitFor();
    await page.locator(".like-btn-menu .like-count").waitFor();
    check((await page.locator(".like-btn-menu .like-count").innerText()).trim() === "42", "手机菜单底栏显示点赞数");
    await page.waitForTimeout(260);
    await page.screenshot({ path: path.join(SHOTS, "like-05-mobile-menu.png") });

    await menuLike.click();
    await page.locator(".like-pop").waitFor({ timeout: 2000 });
    await page.waitForTimeout(260);
    const mPop = await page.locator(".like-pop").boundingBox();
    const mBtn = await menuLike.boundingBox();
    check(Boolean(mPop && mPop.x >= 0 && mPop.x + mPop.width <= 390.5), "手机气泡完整落在屏幕内");
    check(Boolean(mPop && mBtn && mPop.y + mPop.height <= mBtn.y + 4), "手机气泡锚定在菜单点赞按钮上方");
    const mLayer = await page.locator(".like-pop-layer").boundingBox();
    check(Boolean(mLayer && mLayer.x <= 0.5 && mLayer.y <= 0.5 && mLayer.width >= 389 && mLayer.height >= 843), "手机气泡蒙层覆盖整个视口");
    const mArrow = await page.locator(".like-pop").evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--arrow-left")));
    check(Boolean(mPop && mBtn && Math.abs(mPop.x + mArrow - (mBtn.x + mBtn.width / 2)) < 2), "手机气泡箭头对准点赞按钮中心");
    await page.screenshot({ path: path.join(SHOTS, "like-06-mobile-pop.png") });

    await page.getByRole("button", { name: "不了", exact: true }).click();
    await page.locator(".like-pop").waitFor({ state: "hidden" });
    check((await page.locator(".like-btn-menu .like-count").innerText()).trim() === "43", "手机点赞计数加一");
    check(state.rows.size === 1 && [...state.rows.values()][0].name === null, "拒绝留称呼时不提交称呼且点赞仍记录");
    await ctx.close();
  }

  // ---- 后端未接通时的降级 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    await skipAnnouncements(ctx);
    await ctx.route("**/api/likes", (route) =>
      route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "not_configured" }) }),
    );
    const page = await ctx.newPage();
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.locator(".like-btn-rail").waitFor();
    await page.locator(".like-btn-rail").click();
    await page.locator(".toast").waitFor({ timeout: 2500 });
    check((await page.locator(".toast").innerText()).includes("点赞服务还没接通"), "后端未接通时给出柔和提示");
    check((await page.locator(".like-btn-rail").getAttribute("aria-pressed")) === "false", "后端失败时回退为未赞状态");
    await ctx.close();
  }

  // ---- 桌面左栏/手机菜单截图后清理 ----
  console.log("LIKE smoke passed");
} finally {
  await browser.close();
  if (errors.length) {
    console.log("ERRORS:\n" + errors.join("\n"));
    process.exitCode = 1;
  }
}
