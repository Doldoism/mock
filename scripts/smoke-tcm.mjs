import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { skipAnnouncements } from "./smoke-helpers.mjs";

const require = createRequire("E:/OpenCode Workspace/mock/package.json");
const { chromium } = require("playwright-core");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = "http://127.0.0.1:5173/";
const SHOTS = "C:\\Users\\Doldo\\AppData\\Local\\Temp\\opencode\\v6-smoke";
const catalog = JSON.parse(fs.readFileSync("src/generated/catalog.json", "utf8"));
const zy = catalog.subjects.find((s) => s.name === "中药商品学");
const allQ = zy.papers[0].chapters.flatMap((c) => c.questions);
const errors = [];
const check = (cond, msg) => {
  if (!cond) errors.push(msg);
  console.log((cond ? "✓ " : "✗ ") + msg);
};

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  await skipAnnouncements(ctx);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => m.type() === "error" && errors.push("console.error: " + m.text()));
  page.on("dialog", (d) => d.accept());
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".view-subjects").waitFor();
  await page.locator(".subject-card").nth(0).click();
  await page.locator(".view-subject").waitFor();
  const paperCards = page.locator(".view-subject .subject-card");
  check((await paperCards.count()) === 2, "中药商品学有两套试卷");
  const paperTitles = await paperCards.allInnerTexts();
  check(paperTitles[0].includes("期末重点") && paperTitles[1].includes("学习通选择题"), "试卷顺序：期末重点、学习通选择题");
  check(paperTitles[0].includes("期末重点"), "中药商品学试卷标题");
  await paperCards.nth(1).click();
  await page.locator(".view-paper").waitFor();
  const xuexitongPaper = await page.locator(".view-paper").innerText();
  check(xuexitongPaper.includes("学习通选择题") && xuexitongPaper.includes("58") && xuexitongPaper.includes("单选题"), "学习通选择题试卷页");
  await page.locator("#backBtn").click();
  await page.locator(".view-subject").waitFor();
  await page.locator(".view-subject .subject-card").first().click();
  await page.locator(".view-paper").waitFor();
  const paperText = await page.locator(".view-paper").innerText();
  check(paperText.includes("单选题") && paperText.includes("填空题") && paperText.includes("名词解释"), "题型 chips");
  await page.screenshot({ path: path.join(SHOTS, "tcm-01-paper.png") });

  // ---- 刷题：填空 ----
  await page.locator(".mode-card").filter({ hasText: "刷题" }).click();
  await page.locator(".view-setup").waitFor();
  await page.locator(".setting-link").click();
  await page.getByRole("dialog").waitFor();
  await page.locator(".picker-row").filter({ hasText: "填空题" }).click();
  await page.getByRole("button", { name: "确定", exact: true }).click();
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".view-practice").waitFor();
  check((await page.locator(".cloze-input").count()) === 1, "第 1 题填空有 1 个输入框");
  await page.locator(".cloze-input").fill("山西长治");
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".cloze-answer-list").waitFor();
  check((await page.locator(".question-block").innerText()).includes("回答正确"), "填空答对反馈");
  await page.screenshot({ path: path.join(SHOTS, "tcm-02-cloze-feedback.png") });
  await page.locator(".q-actions .btn-primary").click(); // 下一题：四大怀药
  await page.waitForTimeout(120);
  const inputs = page.locator(".cloze-input");
  check((await inputs.count()) === 4, "四大怀药有 4 个空");
  const fill4 = ["怀牛膝", "怀地黄", "怀菊花", "怀山药"];
  for (let i = 0; i < 4; i++) await inputs.nth(i).fill(fill4[i]);
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".cloze-answer-list").waitFor();
  const unorderedText = await page.locator(".question-block").innerText();
  check(unorderedText.includes("回答正确"), "无序多空顺序打乱也判对");
  await page.screenshot({ path: path.join(SHOTS, "tcm-03-cloze-unordered.png") });
  await page.locator("#backBtn").click();
  await page.locator(".view-paper").waitFor();

  // ---- 刷题：选词填空（选择知识点） ----
  await page.locator(".mode-card").filter({ hasText: "刷题" }).click();
  await page.locator(".view-setup").waitFor();
  await page.locator(".setting-link").click();
  await page.getByRole("dialog").waitFor();
  await page.locator(".picker-row").filter({ hasText: "全部章节" }).click();
  await page.locator(".picker-row").filter({ hasText: "选择知识点" }).click();
  await page.getByRole("button", { name: "确定", exact: true }).click();
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".view-practice").waitFor();
  await page.locator(".cloze-pool").waitFor();
  const choicesChapter = zy.papers[0].chapters.find((c) => c.chapter === "选择知识点");
  const choicesQ1 = choicesChapter.questions[0];
  const poolButtons = page.locator(".cloze-word");
  check((await poolButtons.count()) === choicesQ1.wordBank.length, "选词填空显示整题词池");
  const poolTexts = await poolButtons.allInnerTexts();
  check(choicesQ1.wordBank.every((w) => poolTexts.includes(w)), "词池包含全部 wordBank 项");
  await page.getByRole("button", { name: "冬麻", exact: true }).click();
  check((await page.locator(".cloze-word-slot:not(.is-empty)").count()) === 1, "点选词块填入空格");
  await page.locator(".cloze-word-slot:not(.is-empty)").click();
  check((await page.locator(".cloze-word-slot:not(.is-empty)").count()) === 0, "点击已填的空取消");
  await page.getByRole("button", { name: "冬麻", exact: true }).click();
  await page.getByRole("button", { name: "春麻", exact: true }).click();
  check((await page.locator(".cloze-word-slot:not(.is-empty)").count()) === 2, "连续点选填入多个空");
  await page.screenshot({ path: path.join(SHOTS, "tcm-11-wordbank.png") });
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".cloze-answer-list").waitFor();
  check((await page.locator(".question-block").innerText()).includes("回答正确"), "选词填空答对反馈");
  await page.locator("#backBtn").click();
  await page.locator(".view-paper").waitFor();

  // ---- 刷题：名词解释 + 提示 ----
  await page.locator(".mode-card").filter({ hasText: "刷题" }).click();
  await page.locator(".view-setup").waitFor();
  await page.locator(".setting-block .seg-control button").filter({ hasText: "随机" }).click();
  await page.locator(".setting-link").click();
  await page.getByRole("dialog").waitFor();
  await page.locator(".picker-row").filter({ hasText: "全部章节" }).click(); // unselect all
  await page.locator(".picker-row").filter({ hasText: "名词解释" }).click();
  await page.getByRole("button", { name: "确定", exact: true }).click();
  await page.locator(".seg-control").filter({ hasText: "全部" }).getByRole("button", { name: "全部", exact: true }).click();
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".view-practice").waitFor();
  await page.locator(".term-textarea").waitFor();
  const stemText = await page.locator(".q-stem").innerText();
  const termQ = allQ.find((q) => q.type === "term" && stemText.includes(q.stem));
  check(Boolean(termQ), "定位到名词解释题");
  await page.locator(".term-hint-btn").click();
  await page.locator(".term-hint-box").waitFor();
  check((await page.locator(".term-mask").count()) > 0, "第一次提示仍有遮罩词元");
  await page.screenshot({ path: path.join(SHOTS, "tcm-04-term-hint1.png") });
  await page.locator(".term-hint-btn").click();
  await page.waitForTimeout(80);
  await page.screenshot({ path: path.join(SHOTS, "tcm-05-term-hint2.png") });
  // 第 3 次提示后应直接判错并进入下一题反馈，不需要再手动提交
  await page.locator(".term-hint-btn").click();
  await page.locator(".term-answer-card").waitFor();
  const termFb = await page.locator(".question-block").innerText();
  check(termFb.includes("得分 0"), "三次提示后直接判错得 0 分");
  check(termFb.includes("回答错误"), "三次提示后直接进入反馈界面");
  await page.screenshot({ path: path.join(SHOTS, "tcm-06-term-feedback.png") });
  await page.locator("#backBtn").click();
  await page.locator(".view-paper").waitFor();

  // ---- 翻卡：名词解释 ----
  await page.locator(".mode-card").filter({ hasText: "翻卡速刷" }).click();
  await page.locator(".view-setup").waitFor();
  await page.locator(".setting-link").click();
  await page.getByRole("dialog").waitFor();
  await page.locator(".picker-row").filter({ hasText: "全部章节" }).click();
  await page.locator(".picker-row").filter({ hasText: "名词解释" }).click();
  await page.getByRole("button", { name: "确定", exact: true }).click();
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".flip-card").waitFor();
  await page.screenshot({ path: path.join(SHOTS, "tcm-07-flip-term-front.png") });
  await page.locator(".flip-under .btn-reveal").click();
  await page.locator(".flip-card.is-back").waitFor();
  check((await page.locator(".flip-card.is-back .flip-back-stem").innerText()).trim().length > 0, "翻卡背面保留正面题干");
  check((await page.locator(".flip-card.is-back .term-tokens .term-token").count()) > 0, "翻卡背面有标准答案词元");
  await page.screenshot({ path: path.join(SHOTS, "tcm-08-flip-term-back.png") });
  await page.locator(".softbar").count();
  await page.locator("#backBtn").click();
  await page.locator(".view-paper").waitFor();

  // ---- 模拟考：名词解释带提示交卷 ----
  await page.locator(".mode-card").filter({ hasText: "模拟考" }).click();
  await page.locator(".view-setup").waitFor();
  await page.locator(".setting-link").click();
  await page.getByRole("dialog").waitFor();
  await page.locator(".picker-row").filter({ hasText: "全部章节" }).click();
  await page.locator(".picker-row").filter({ hasText: "名词解释" }).click();
  await page.getByRole("button", { name: "确定", exact: true }).click();
  await page.locator(".q-actions .btn-primary").click();
  await page.locator(".view-exam").waitFor();
  await page.locator(".term-textarea").waitFor();
  await page.locator(".term-hint-btn").click();
  await page.locator(".term-hint-box").waitFor();
  const examStem = await page.locator(".q-stem").innerText();
  const examTerm = allQ.find((q) => q.type === "term" && examStem.includes(q.stem));
  await page.locator(".term-textarea").fill(examTerm.answer);
  await page.locator(".q-actions .btn-primary").click(); // 交卷
  await page.getByRole("dialog").waitFor();
  await page.getByRole("button", { name: "确认交卷", exact: true }).click();
  await page.locator(".view-result").waitFor();
  await page.screenshot({ path: path.join(SHOTS, "tcm-09-exam-result.png") });
  check((await page.locator(".view-result").innerText()).includes("模拟考已批改"), "名词解释模拟考交卷");

  // ---- 错题本 / 复盘弹窗（若存在） ----
  const wrongRow = page.locator(".compact-row").first();
  if ((await wrongRow.count()) > 0) {
    await wrongRow.click();
    await page.getByRole("dialog").waitFor();
    await page.screenshot({ path: path.join(SHOTS, "tcm-10-review-dialog.png") });
    await page.locator(".tile-close").click();
  }

  await ctx.close();
} finally {
  await browser.close();
  if (errors.length) {
    console.log("ERRORS:\n" + errors.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("TCM smoke passed");
  }
}
