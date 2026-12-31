// v6.0 正式界面真实浏览器冒烟测试（桌面 1440 + 手机 390）。
// 前置：npm run dev 在 5173 端口运行。
import { chromium } from "playwright-core";
import { skipAnnouncements } from "./smoke-helpers.mjs";
import fs from "node:fs";
import path from "node:path";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = process.env.MOCK_URL || "http://127.0.0.1:5173/";
const SHOTS = "C:\\Users\\Doldo\\AppData\\Local\\Temp\\opencode\\v6-smoke";
fs.mkdirSync(SHOTS, { recursive: true });

const catalog = JSON.parse(fs.readFileSync("src/generated/catalog.json", "utf8"));
const byStem = new Map();
for (const subject of catalog.subjects)
  for (const paper of subject.papers)
    for (const ch of paper.chapters) for (const q of ch.questions) byStem.set(q.stem, q);

const errors = [];
const warnings = [];
function check(cond, msg) {
  if (!cond) errors.push(msg);
}
function log(msg) {
  console.log("• " + msg);
}
async function shot(page, name) {
  await page.waitForTimeout(240);
  const file = path.join(SHOTS, name + ".png");
  await page.screenshot({ path: file });
  console.log("  shot: " + file);
}
async function noOverflow(page, label) {
  const m = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
    bodyOverflow: document.body.scrollWidth > window.innerWidth + 1,
  }));
  if (m.sw > m.iw + 1 || m.bodyOverflow) errors.push(`${label}: 横向溢出 ${JSON.stringify(m)}`);
}

async function currentQuestion(page) {
  const stem = await page.locator(".q-stem").first().evaluate((el) => {
    const copy = el.cloneNode(true);
    copy.querySelectorAll(".stem-type").forEach((n) => n.remove());
    return (copy.textContent || "").trim();
  });
  const q = byStem.get(stem);
  if (!q) throw new Error("找不到题干对应题目: " + stem.slice(0, 40));
  return q;
}
const norm = (s) => s.replace(/\s+/g, "");

async function pickOptions(page, ids, q) {
  const buttons = page.locator(".options .opt");
  const texts = await buttons.allInnerTexts();
  for (const id of ids) {
    const text = q.options.find((o) => o.id === id).text;
    const idx = texts.findIndex((t) => norm(t).includes(norm(text)));
    if (idx < 0) throw new Error(`选项找不到: ${text}`);
    await buttons.nth(idx).click();
  }
}

/** 桌面刷题：选择并确认；默认答对。返回后停在反馈状态。 */
async function answerPractice(page, correct = true, partial = false) {
  const q = await currentQuestion(page);
  const opts = q.options;
  const wrong = opts.find((o) => !q.answer.includes(o.id));
  let ids;
  if (correct) ids = q.answer.slice();
  else if (partial && q.answer.length > 1) ids = [q.answer[0]];
  else if (wrong) ids = [wrong.id];
  else ids = [q.answer[0]];
  await pickOptions(page, ids, q);
  const premature = await page.locator(".explain").count();
  if (premature) errors.push(`题目 ${q.id}: 点选后未确认就出现了判分解析`);
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".explain").waitFor();
  return q;
}

async function nextAfterFeedback(page) {
  await page.locator(".q-actions .btn-primary").click();
}

async function openPaperDesktop(page, subjectIndex, paperIndex) {
  await page.locator(".rail-item").filter({ hasText: "学科" }).click();
  await page.locator(".view-subjects").waitFor();
  await page.locator(".subject-card").nth(subjectIndex).click();
  await page.locator(".view-subject").waitFor();
  await page.locator(".subject-card").nth(paperIndex).click();
  await page.locator(".view-paper").waitFor();
}

async function runDesktop(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
  await skipAnnouncements(ctx);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("desktop pageerror: " + e.message));
  page.on("console", (m) => m.type() === "error" && errors.push("desktop console.error: " + m.text()));
  page.on("dialog", (d) => d.accept());

  // ---- 首页 / 学科 / 试卷 ----
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".view-subjects").waitFor();
  await shot(page, "01-home");
  check((await page.locator(".subject-card").count()) === 3, "首页应显示 3 个学科");
  const bodyText = await page.locator("body").innerText();
  check(bodyText.replace(/\s+/g, "").includes("Doldomocks"), "页面页头未显示 Doldo mocks");
  check((await page.title()) === "Doldo科诨", "站点 title 应为 Doldo科诨，实际 " + (await page.title()));
  const navOrder = await page.locator(".rail-item .nav-label").allInnerTexts();
  check(navOrder.join("|") === "学科|错题本|统计|练习记录|反馈|设置", "左栏导航顺序应为 学科|错题本|统计|练习记录|反馈|设置，实际 " + navOrder.join("|"));
  await noOverflow(page, "home");

  // 字标 mocks 词典气泡（桌面悬停）
  await page.locator(".rail .mocks-word").hover();
  await page.locator(".dict-pop").waitFor();
  check((await page.locator(".dict-pop").innerText()).includes("模拟"), "词典气泡缺少 mock 释义");
  await page.mouse.move(700, 500);
  await page.waitForTimeout(150);

  await page.locator(".subject-card").nth(1).click();
  await page.locator(".view-subject").waitFor();
  await shot(page, "02-subject");
  check((await page.locator(".subject-card").first().innerText()).includes("习思想练习题"), "学科页应显示习思想练习题");
  await page.locator(".subject-card").first().click();
  await page.locator(".view-paper").waitFor();
  await shot(page, "03-paper");
  const modeOrder = await page.locator(".mode-card .mode-title").allInnerTexts();
  check(modeOrder.join("|") === "刷题|翻卡速刷|模拟考", "三模式顺序应为 刷题|翻卡速刷|模拟考，实际 " + modeOrder.join("|"));

  // ---- 顺序刷题（导论习题）：单选确认、复测、刷新续做 ----
  log("顺序刷题：单选确认 + 复测 + 刷新续做");
  await page.locator(".mode-card").filter({ hasText: "刷题" }).click();
  await page.locator(".view-setup").waitFor();
  await page.locator(".setting-link").click();
  await page.getByRole("dialog").waitFor();
  await page.locator(".picker-row").filter({ hasText: "导论习题" }).click();
  await page.getByRole("button", { name: "确定", exact: true }).click();
  await shot(page, "04-setup");
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".view-practice").waitFor();
  await shot(page, "05-practice");

  // 第 1 题答错
  const q1 = await answerPractice(page, false);
  const fb1 = await page.locator(".question-block").innerText();
  check(fb1.includes("回答错误"), "第 1 题答错反馈不对");
  check(fb1.includes("正确答案"), "答错反馈缺少正确答案");
  check(fb1.includes("已安排复测"), "答错反馈里没有复测安排");
  await shot(page, "06-feedback-wrong");
  await nextAfterFeedback(page);

  // 第 2~4 题答对
  for (let i = 0; i < 3; i++) {
    await answerPractice(page, true);
    await nextAfterFeedback(page);
  }
  // 应出现复测
  await page.locator(".notice-line").waitFor();
  const retryText = await page.locator(".question-block").innerText();
  check(retryText.includes("复测") && retryText.includes("重新打乱"), "复测题没有正确提示: " + retryText.slice(0, 80));
  await shot(page, "07-retry");
  const qRetry = await currentQuestion(page);
  check(qRetry.stem === q1.stem, "复测题不是第 1 题");
  await answerPractice(page, true);
  const fbRetry = await page.locator(".question-block").innerText();
  check(fbRetry.includes("复测答对 · 已纠正"), "复测答对后的状态不对");
  await nextAfterFeedback(page);

  // 刷新恢复
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".view-practice").waitFor();
  const afterReload = await page.locator(".question-block").count();
  check(afterReload === 1, "刷新后没有恢复到做题界面");
  log("刷新后恢复到当前做题界面");

  // 做完剩余题
  let guard = 0;
  while ((await page.locator(".view-result").count()) === 0 && guard++ < 40) {
    if (await page.locator(".explain").count()) {
      await nextAfterFeedback(page);
      await page.waitForTimeout(100);
      continue;
    }
    if ((await page.locator(".q-stem").count()) === 0) break;
    await answerPractice(page, true);
  }
  await page.locator(".view-result").waitFor();
  await shot(page, "08-result-practice");
  const resultText = await page.locator(".view-result").innerText();
  check(resultText.includes("首答正确率") && resultText.includes("复测纠正"), "刷题结算页缺少必要信息");
  check(resultText.includes("下一章：第一章"), "顺序刷题结算页缺少下一章入口");

  // ---- 统计 / 练习记录 ----
  log("统计与练习记录");
  await page.locator(".rail-item").filter({ hasText: "统计" }).click();
  await page.locator(".view-stats").waitFor();
  await shot(page, "09-stats");
  const statsText = await page.locator(".view-stats").innerText();
  check(statsText.includes("刷题首答正确率") && statsText.includes("已会"), "统计页缺少核心口径");
  check(!statsText.includes("模拟考累计") && !statsText.includes("翻卡自评会率"), "统计页仍残留被砍掉的统计口径");
  await page.locator(".rail-item").filter({ hasText: "练习记录" }).click();
  await page.locator(".view-history").waitFor();
  await shot(page, "10-history");
  check((await page.locator(".history-row").count()) >= 1, "练习记录为空");
  await page.locator("#backBtn").click(); // 返回学科首页
  await page.locator(".view-subjects").waitFor();

  // ---- 错题本：学科→试卷→章节→详情 ----
  log("错题本层级");
  await page.locator(".rail-item").filter({ hasText: "错题本" }).click();
  await page.locator(".view-wrongbook").waitFor();
  await page.locator(".menu-row").first().click();
  await page.locator(".view-wrongpaper").waitFor();
  await page.locator(".wrong-group-head").first().click();
  await page.locator(".compact-row").first().click();
  await page.getByRole("dialog").waitFor();
  await shot(page, "11-wrongbook-dialog");
  await page.locator(".tile-close").click();

  // ---- 测试学科：多卷 + 模拟考 ----
  log("测试学科：模拟考 6 题");
  await openPaperDesktop(page, 2, 0);
  await shot(page, "12-test-paper");
  await page.locator(".mode-card").filter({ hasText: "模拟考" }).click();
  await page.locator(".view-setup").waitFor();
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".view-exam").waitFor();
  await shot(page, "13-exam");
  // 答 2 题
  for (let i = 0; i < 2; i++) {
    const q = await currentQuestion(page);
    let ids = q.answer.slice(0, 1);
    if (q.type === "single") ids = q.answer.slice();
    await pickOptions(page, ids, q);
    if (i === 0) await page.locator(".exam-pager .btn").last().click();
  }
  // 打开答题卡并跳回第 1 题
  await page.locator(".q-actions .btn-ghost").click();
  await page.getByRole("dialog").waitFor();
  await shot(page, "14-exam-grid");
  await page.locator(".grid-cell").first().click();
  await page.locator(".q-actions .btn-primary").click(); // 交卷
  await page.getByRole("dialog").waitFor();
  await page.getByRole("button", { name: "确认交卷", exact: true }).click();
  await page.locator(".view-result").waitFor();
  await shot(page, "15-result-exam");
  const examResult = await page.locator(".view-result").innerText();
  check(examResult.includes("模拟考已批改") && examResult.includes("未作答"), "模拟考结算页缺少必要信息");

  // ---- 测试学科卷二：翻卡 ----
  log("翻卡速刷 6 张（沉浸卡片 + 左右滑出）");
  await openPaperDesktop(page, 2, 1);
  await page.locator(".mode-card").filter({ hasText: "翻卡速刷" }).click();
  await page.locator(".view-setup").waitFor();
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".flip-card").waitFor();
  await page.waitForTimeout(260);
  await shot(page, "16-flip-front");
  check((await page.locator(".flip-card").innerText()).includes("显示答案") === false, "翻卡正面不应包含按钮文本");
  await page.locator(".flip-under .btn-reveal").click();
  await page.locator(".flip-card.is-back").waitFor();
  await page.waitForTimeout(260);
  await shot(page, "17-flip-back");
  check((await page.locator(".explain.in-card").count()) === 1, "翻卡背面没有解析");
  let flipGuard = 0;
  let firstCard = true;
  while ((await page.locator(".view-result").count()) === 0 && flipGuard++ < 60) {
    if (await page.locator(".flip-card.is-front").count()) {
      await page.locator(".flip-under .btn-reveal").click();
      await page.locator(".flip-card.is-back").waitFor();
    }
    const btn = firstCard ? page.locator(".flip-under .btn-no") : page.locator(".flip-under .btn-yes");
    firstCard = false;
    await btn.click();
    await page.waitForTimeout(540);
  }
  await page.locator(".view-result").waitFor();
  await shot(page, "18-result-flip");
  const flipResult = await page.locator(".view-result").innerText();
  check(flipResult.includes("本轮翻完") && flipResult.includes("首次自评不会"), "翻卡结算页信息不对");
  check(flipResult.includes("不会 6 张") === false || flipResult.includes("6"), "翻卡结算页数字异常");

  // ---- 设置：导出 / 重置 / 清空 / 导入 ----
  log("设置：导出 / 清空 / 导入 / 重置试卷");
  await page.locator(".rail-item").filter({ hasText: "设置" }).click();
  await page.locator(".view-settings").waitFor();
  await shot(page, "19-settings");
  const dlPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出备份", exact: true }).click();
  const dl = await dlPromise;
  const backupPath = path.join(SHOTS, "backup-v6.json");
  await dl.saveAs(backupPath);
  const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
  check(backup.schemaVersion === 1 && Object.keys(backup.progress).length > 0, "导出备份内容异常");
  log(`备份导出成功：${Object.keys(backup.progress).length} 题进度 / ${backup.history.length} 轮历史`);

  await page.getByRole("button", { name: "重置某套试卷", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  await page.locator(".check-row input").check();
  await page.getByRole("button", { name: "确认重置", exact: true }).click();
  await page.getByText(/已重置「/).waitFor();

  await page.getByRole("button", { name: "清空全部记录", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  const confirmClear = page.getByRole("button", { name: "确认清空", exact: true });
  check(!(await confirmClear.isEnabled()), "未勾选时清空按钮应禁用");
  await page.locator(".check-row input").check();
  await confirmClear.click();
  await page.locator(".view-subjects").waitFor(); // 回到学科页
  const clearedHome = await page.locator("body").innerText();
  check(clearedHome.includes("学科") && !clearedHome.includes("继续上次"), "清空后应回到干净的学科页");

  await page.locator(".rail-item").filter({ hasText: "设置" }).click();
  await page.locator(".view-settings").waitFor();
  await page.locator(".file-btn input[type=file]").setInputFiles(backupPath);
  await page.getByText("备份已导入，记录已恢复。").first().waitFor();
  await page.locator(".rail-item").filter({ hasText: "统计" }).click();
  await page.locator(".view-stats").waitFor();
  const restored = await page.locator(".view-stats").innerText();
  check(restored.includes("已会"), "导入后统计页异常");
  await shot(page, "20-stats-restored");

  await ctx.close();
}

async function runMobile(browser) {
  log("手机 390×844 适配");
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await skipAnnouncements(ctx);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("mobile pageerror: " + e.message));
  page.on("console", (m) => m.type() === "error" && errors.push("mobile console.error: " + m.text()));
  page.on("dialog", (d) => d.accept());
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".view-subjects").waitFor();
  await shot(page, "21-mobile-home");
  await noOverflow(page, "mobile-home");

  // 手机播放器手动收起/展开（收起态嵌入品牌行右侧）
  await page.locator(".mm-toggle").click();
  check((await page.locator(".mm-collapsed").count()) === 1, "手机播放器未收起");
  check(await page.locator(".music-mobile").isHidden(), "展开态播放条未隐藏");
  const collapseGap = await page.evaluate(() => {
    const brand = document.querySelector(".m-brand").getBoundingClientRect();
    const card = document.querySelector(".mm-collapsed").getBoundingClientRect();
    return card.left - brand.right;
  });
  check(collapseGap >= 1, `手机收起态播放卡与品牌行至少留 1px 间隙（实际 ${collapseGap.toFixed(1)}px）`);
  await page.setViewportSize({ width: 280, height: 844 });
  await page.waitForTimeout(500);
  const marquee = await page.evaluate(() => {
    const box = document.querySelector(".mmc-title");
    const text = document.querySelector(".mmc-title-text");
    if (!box || !text) return { overflow: 0, name: "" };
    return {
      overflow: text.scrollWidth - box.clientWidth,
      name: getComputedStyle(text).animationName,
    };
  });
  check(marquee.overflow > 6 && marquee.name === "mmcMarquee", "窄屏歌名截断时启用缓慢来回滚动");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const marqueeOff = await page.evaluate(() => {
    const text = document.querySelector(".mmc-title-text");
    return text ? !text.classList.contains("is-scrolling") : true;
  });
  check(marqueeOff, "宽度恢复后歌名滚动关闭");
  await page.locator(".mm-collapsed .mm-toggle").click();
  await page.waitForTimeout(120);
  check((await page.locator(".mm-collapsed").count()) === 0, "手机播放器未展开");

  // 菜单弹窗
  await page.locator(".softbar .soft-key.is-left").click();
  await page.locator(".modal .menu-sheet").waitFor();
  await shot(page, "22-mobile-menu");
  const menuOrder = await page.locator(".modal .menu-sheet .menu-label").allInnerTexts();
  check(menuOrder.join("|") === "学科|错题本|统计|练习记录|反馈|设置", "手机菜单顺序应为 学科|错题本|统计|练习记录|反馈|设置，实际 " + menuOrder.join("|"));
  await page.locator(".tile-close").click();

  // 测试学科 → 测试卷一 → 顺序刷题
  await page.locator(".subject-card").nth(2).click();
  await page.locator(".view-subject").waitFor();
  await shot(page, "23-mobile-subject");
  await noOverflow(page, "mobile-subject");
  await page.locator(".subject-card").first().click();
  await page.locator(".view-paper").waitFor();
  await shot(page, "24-mobile-paper");
  await noOverflow(page, "mobile-paper");

  await page.locator(".mode-card").filter({ hasText: "刷题" }).click();
  await page.locator(".view-setup").waitFor();
  await shot(page, "25-mobile-setup");
  await noOverflow(page, "mobile-setup");
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".view-practice").waitFor();
  await shot(page, "26-mobile-practice");
  await noOverflow(page, "mobile-practice");

  // 答一题：确认机制（提交前软键为菜单/退出；提交后软键临时只留中间橙键「下一题」）
  const practiceKeys = (await page.locator(".softbar .soft-key").allInnerTexts()).map((t) => t.trim());
  check(practiceKeys.join("|") === "菜单|退出", "手机刷题作答前软键应为 菜单|退出，实际 " + practiceKeys.join("|"));
  const q = await currentQuestion(page);
  await pickOptions(page, q.answer.slice(), q);
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".explain").waitFor();
  await shot(page, "27-mobile-feedback");
  await noOverflow(page, "mobile-feedback");
  const feedbackKeys = (await page.locator(".softbar .soft-key").allInnerTexts()).map((t) => t.trim());
  check(feedbackKeys.join("|") === "下一题", "手机刷题提交后软键应只显示 下一题，实际 " + feedbackKeys.join("|"));
  check((await page.locator(".softbar .soft-key.is-center.is-accent").count()) === 1, "手机刷题下一题应在软键中间橙键");
  check(await page.locator(".view-practice .q-actions .btn.is-next").isHidden(), "手机刷题反馈态内容区不应重复显示下一题按钮");

  // 答题卡弹窗
  await page.locator(".q-actions .btn-ghost").click();
  await page.getByRole("dialog").waitFor();
  await shot(page, "28-mobile-grid");
  await page.locator(".tile-close").click();
  await page.locator(".softbar .soft-key.is-center").click(); // 下一题（中间橙键）
  await page.waitForTimeout(150);
  const restoredKeys = (await page.locator(".softbar .soft-key").allInnerTexts()).map((t) => t.trim());
  check(restoredKeys.join("|") === "菜单|退出", "手机刷题进入下一题后软键应恢复 菜单|退出，实际 " + restoredKeys.join("|"));
  await page.locator(".softbar .soft-key.is-right").click(); // 退出
  await page.locator(".view-paper").waitFor();

  // 翻卡移动端
  await page.locator(".mode-card").filter({ hasText: "翻卡速刷" }).click();
  await page.locator(".view-setup").waitFor();
  await shot(page, "29-mobile-flip-setup");
  await noOverflow(page, "mobile-flip-setup");
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".flip-card").waitFor();
  await page.waitForTimeout(260);
  await shot(page, "30-mobile-flip-front");
  await noOverflow(page, "mobile-flip-front");
  await page.locator(".softbar .soft-key.is-center").click(); // 显示答案（软键中间橙键）
  await page.locator(".flip-card.is-back").waitFor();
  await page.waitForTimeout(260);
  await shot(page, "31-mobile-flip-back");
  await noOverflow(page, "mobile-flip-back");
  const backKeys = (await page.locator(".softbar .soft-key").allInnerTexts()).map((t) => t.trim());
  check(backKeys.join("|") === "不会|会", "翻卡翻面后软键应为 不会|会，实际 " + backKeys.join("|"));
  await page.locator(".softbar .soft-key.is-right").click(); // 会
  await page.waitForTimeout(620);
  const askKeys = (await page.locator(".softbar .soft-key").allInnerTexts()).map((t) => t.trim());
  check(askKeys.join("|") === "菜单|显示答案|退出", "翻卡下一张后软键应恢复 菜单|显示答案|退出，实际 " + askKeys.join("|"));

  await ctx.close();
}

let browser;
try {
  browser = await chromium.launch({ executablePath: EDGE, headless: true });
  await runDesktop(browser);
  await runMobile(browser);
  if (errors.length) {
    console.log("\n发现问题：");
    for (const e of errors) console.log("  - " + e);
    process.exitCode = 1;
  } else {
    console.log("\n全部冒烟检查通过。");
  }
} catch (e) {
  console.error("冒烟测试中断：", e);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
