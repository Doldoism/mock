// 追加边界测试：随机刷题 vs 模拟考、随机刷题“下一轮”、微信导出引导。v6.0 正式界面。
import { chromium } from "playwright-core";
import { skipAnnouncements } from "./smoke-helpers.mjs";
import fs from "node:fs";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = process.env.MOCK_URL || "http://127.0.0.1:5173/";
const catalog = JSON.parse(fs.readFileSync("src/generated/catalog.json", "utf8"));
const byStem = new Map();
for (const s of catalog.subjects) for (const p of s.papers) for (const c of p.chapters) for (const q of c.questions) byStem.set(q.stem, q);
const norm = (s) => s.replace(/\s+/g, "");
const errors = [];
const check = (cond, msg) => !cond && errors.push(msg);

async function currentQuestion(page) {
  const stem = await page.locator(".q-stem").first().evaluate((el) => {
    const copy = el.cloneNode(true);
    copy.querySelectorAll(".stem-type").forEach((n) => n.remove());
    return (copy.textContent || "").trim();
  });
  const q = byStem.get(stem);
  if (!q) throw new Error("找不到题干: " + stem.slice(0, 30));
  return q;
}
async function answerPractice(page, correct = true) {
  const q = await currentQuestion(page);
  const buttons = page.locator(".options .opt");
  const texts = await buttons.allInnerTexts();
  const wrong = q.options.find((o) => !q.answer.includes(o.id));
  const ids = correct ? q.answer : q.type === "multiple" && q.answer.length > 1 ? [q.answer[0]] : [wrong?.id ?? q.answer[0]];
  for (const id of ids) {
    const idx = texts.findIndex((t) => norm(t).includes(norm(q.options.find((o) => o.id === id).text)));
    await buttons.nth(idx).click();
  }
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".explain").waitFor();
}

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
try {
  // ---- 随机刷题：复测 + 下一轮 ----
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  await skipAnnouncements(ctx);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => m.type() === "error" && errors.push("console.error: " + m.text()));
  page.on("dialog", (d) => d.accept());
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".view-subjects").waitFor();
  await page.locator(".subject-card").nth(2).click();
  await page.locator(".view-subject").waitFor();
  await page.locator(".subject-card").first().click();
  await page.locator(".view-paper").waitFor();
  await page.locator(".mode-card").filter({ hasText: "刷题" }).click();
  await page.locator(".view-setup").waitFor();
  await page.locator(".setting-block .seg-control button").filter({ hasText: "随机" }).click();
  // 选“全部”题量（6 题）
  await page.locator(".seg-control").filter({ hasText: "全部" }).getByRole("button", { name: "全部", exact: true }).click();
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".view-practice").waitFor();
  check((await page.locator(".crumb").innerText()).includes("随机刷题"), "随机刷题面包屑不对");

  // 第 1 题故意答错，确认已安排复测；之后全答对
  await answerPractice(page, false);
  const fb = await page.locator(".question-block").innerText();
  check(fb.includes("已安排复测") || fb.includes("不安排复测"), "答错后反馈缺少复测说明");
  await page.locator(".q-actions .btn-primary").click();
  let guard = 0;
  let retried = false;
  while ((await page.locator(".view-result").count()) === 0 && guard++ < 40) {
    if (await page.locator(".explain").count()) {
      await page.locator(".q-actions .btn-primary").click();
      await page.waitForTimeout(100);
      continue;
    }
    if ((await page.locator(".q-stem").count()) === 0) break;
    if ((await page.locator(".q-tags .chip-coral").allInnerTexts()).some((t) => t.trim() === "复测")) retried = true;
    await answerPractice(page, true);
  }
  await page.locator(".view-result").waitFor();
  check(retried, "随机刷题 6 题全做时第 1 题答错后没有出现复测");
  const resultText = await page.locator(".view-result").innerText();
  check(resultText.includes("下一轮（未做 + 错题优先）"), "随机刷题结算页缺少下一轮入口");
  await page.locator(".result-action").filter({ hasText: "下一轮" }).click();
  await page.locator(".view-practice").waitFor();
  check((await page.locator(".q-stem").count()) === 1, "点击下一轮后没有进入新的一轮");
  console.log("• 随机刷题、复测、下一轮正常");
  await ctx.close();

  // ---- 微信内置浏览器导出引导 ----
  const wx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.50 NetType/WIFI Language/zh_CN",
  });
  await skipAnnouncements(wx);
  const wp = await wx.newPage();
  wp.on("pageerror", (e) => errors.push("wx pageerror: " + e.message));
  wp.on("console", (m) => m.type() === "error" && errors.push("wx console.error: " + m.text()));
  await wp.goto(BASE, { waitUntil: "networkidle" });
  await wp.locator(".view-subjects").waitFor();
  await wp.locator(".softbar .soft-key.is-left").click();
  await wp.locator(".modal .menu-sheet").waitFor();
  await wp.locator(".menu-sheet .s60-item").filter({ hasText: "设置" }).click();
  await wp.locator(".view-settings").waitFor();
  await wp.getByRole("button", { name: "导出备份", exact: true }).click();
  await wp.getByRole("dialog").waitFor();
  const dialog = await wp.getByRole("dialog").innerText();
  check(dialog.includes("在浏览器打开"), "微信导出引导文案缺失");
  await wp.getByRole("button", { name: "知道了", exact: true }).click();
  console.log("• 微信内置浏览器导出引导正常");
  await wx.close();

  if (errors.length) {
    console.log("\n发现问题：");
    for (const e of errors) console.log("  - " + e);
    process.exitCode = 1;
  } else console.log("\n追加边界测试全部通过。");
} catch (e) {
  console.error("追加测试中断：", e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
