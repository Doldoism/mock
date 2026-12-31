import { createRequire } from "node:module";

const require = createRequire("E:/OpenCode Workspace/mock/package.json");
const { chromium } = require("playwright-core");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = "http://127.0.0.1:5173/";
const errors = [];
const check = (cond, msg) => {
  if (!cond) errors.push(msg);
  console.log((cond ? "✓ " : "✗ ") + msg);
};

function watchPage(page) {
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    if (text.includes("cloudflareinsights") || text.includes("ERR_FAILED")) return;
    errors.push("console.error: " + text);
  });
}

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
try {
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const page = await ctx.newPage();
    watchPage(page);
    await page.goto(BASE, { waitUntil: "domcontentloaded" });
    await page.locator(".ann-modal").waitFor();
    await page.waitForTimeout(800);
    const text = await page.locator(".ann-modal").innerText();
    check(text.includes("v6.5.2") && text.includes("更新公告") && text.includes("2026.12.31"), "公告以 v6.5.2 更新公告与日期为主题");
    check(!text.includes("新年更新") && !text.includes("！") && !text.includes("!"), "公告正文冷静，无新年更新字样与感叹号");
    check(text.includes("全卷预览") && text.includes("点赞按钮") && text.includes("添加曲目") && text.includes("Happy New Year"), "公告包含全卷预览、点赞按钮与添加曲目");
    check(text.includes("Doldo在这里祝你2027新年快乐"), "结尾使用指定祝语");
    check(text.includes("新年快乐"), "保留橙色新年快乐装饰符号");
    const info = await page.evaluate(() => {
      const modal = document.querySelector(".ann-modal");
      const card = modal.getBoundingClientRect();
      const paper = document.querySelector(".ann-paper");
      const list = document.querySelector(".ann-list");
      const li = list?.querySelector("li");
      const cloth = document.querySelector(".ann-cloth");
      const ticket = document.querySelector(".ann-ticket");
      const ticketHole = document.querySelector("#annTicketHole");
      const ticketRect = ticket?.querySelector("[mask]");
      const overlay = document.querySelector(".ann-overlay");
      const confetti = document.querySelector(".ann-confetti");
      const wishSpan = document.querySelector(".ann-wish span");
      const figure = document.querySelector(".ann-figure");
      return {
        landscape: card.width > card.height * 1.6,
        inView: card.left >= 0 && card.right <= innerWidth && card.top >= 0 && card.bottom <= innerHeight,
        noScroll: paper.scrollHeight <= paper.clientHeight + 1,
        tag: list?.tagName,
        strongCount: list ? list.querySelectorAll("li strong").length : 0,
        liBg: li ? getComputedStyle(li).backgroundColor : "",
        liRadius: li ? getComputedStyle(li).borderRadius : "",
        clothBg: getComputedStyle(cloth).backgroundImage,
        clothClip: getComputedStyle(cloth).clipPath,
        clothZ: getComputedStyle(cloth).zIndex,
        paperZ: getComputedStyle(paper).zIndex,
        paperClip: getComputedStyle(paper).clipPath,
        ticketHasMask: Boolean(ticketHole && ticketRect?.getAttribute("mask")?.includes("annTicketHole")),
        ticketText: ticket?.textContent || "",
        wishSize: wishSpan ? getComputedStyle(wishSpan).fontSize : "",
        overlayBg: getComputedStyle(overlay).backgroundImage,
        modalAnim: getComputedStyle(modal).animationName,
        clothAnim: getComputedStyle(cloth).animationName,
        ticketAnim: getComputedStyle(ticket).animationName,
        figureAnim: figure ? getComputedStyle(figure).animationName : "",
        sealAnim: getComputedStyle(document.querySelector(".ann-seal")).animationName,
        confettiAnim: confetti ? getComputedStyle(confetti).animationName : "",
        figureIsImg: figure?.tagName.toLowerCase(),
        figureSrc: figure?.getAttribute("src") || "",
        confettiTop: confetti ? confetti.getBoundingClientRect().top : 0,
      };
    });
    check(info.landscape, "桌面公告为横向宽版拼贴");
    check(info.inView && info.noScroll, "桌面公告完整显示且正文无需滚动");
    check(info.tag === "UL" && info.strongCount === 3, "更新内容为带加粗提示的无序列表");
    check(info.liBg === "rgba(0, 0, 0, 0)" && info.liRadius === "0px", "列表项没有圆角卡片包裹");
    check(info.clothBg.includes("radial-gradient") && info.clothClip.includes("polygon") && Number(info.clothZ) < Number(info.paperZ), "蓝白波点作为白纸后方的无框底布层");
    check(info.paperClip.includes("polygon"), "白纸主面为不规则纸边而非圆角矩形");
    check(info.ticketHasMask && info.ticketText.includes("2027") && info.ticketText.includes("更新公告"), "2027 留在 ticket 上并以镂空遮罩露出底布波点");
    check(info.wishSize === "16px", "2027新年快乐单独着重醒目");
    check(info.overlayBg.includes("radial-gradient"), "弹窗外蒙层保留装饰");
    check(
      info.modalAnim === "annPop" &&
        info.clothAnim === "annClothIn" &&
        info.ticketAnim === "annTicketIn" &&
        info.figureAnim === "annFigureIn" &&
        info.sealAnim === "annSealIn",
      "公告与贴纸分阶段入场",
    );
    check(info.confettiAnim.includes("annFall"), "蒙层彩纸使用下落动画");
    check(info.figureIsImg === "img" && info.figureSrc.includes("announce-mascot.png"), "公告使用处理后的生成贴纸");
    await page.waitForTimeout(600);
    const confettiMoved = await page.evaluate((before) => {
      const el = document.querySelector(".ann-confetti");
      return el ? el.getBoundingClientRect().top !== before : false;
    }, info.confettiTop);
    check(confettiMoved, "蒙层彩纸实际持续飘落");

    await page.locator(".ann-done").click();
    check((await page.locator(".ann-modal").count()) === 0, "点击关闭文字关闭公告");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator(".ann-modal").waitFor();
    check((await page.locator(".ann-modal").count()) === 1, "未勾选「不再弹出」时刷新仍会弹出");

    await page.locator(".ann-check").click();
    await page.locator(".ann-close").click();
    check((await page.locator(".ann-modal").count()) === 0, "勾选后点击关闭可关闭公告");
    check((await page.evaluate(() => localStorage.getItem("mock:announce:dismissed:v1"))) === "6.5.2", "勾选不再弹出后记录当前版本");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1200);
    check((await page.locator(".ann-modal").count()) === 0, "勾选后再次访问不再弹出该版本公告");
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    watchPage(page);
    await page.goto(BASE, { waitUntil: "domcontentloaded" });
    await page.locator(".ann-modal").waitFor();
    await page.waitForTimeout(800);
    const mobile = await page.evaluate(() => {
      const card = document.querySelector(".ann-modal").getBoundingClientRect();
      const paper = document.querySelector(".ann-paper");
      const ticket = document.querySelector(".ann-ticket").getBoundingClientRect();
      const title = document.querySelector(".ann-title").getBoundingClientRect();
      const figure = document.querySelector(".ann-figure").getBoundingClientRect();
      const date = document.querySelector(".ann-date").getBoundingClientRect();
      return {
        inView: card.left >= 0 && card.right <= innerWidth && card.top >= 0 && card.bottom <= innerHeight,
        noOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
        noScroll: paper.scrollHeight <= paper.clientHeight + 1,
        ticketAboveTitle: ticket.bottom <= title.top + 1,
        figureAboveDate: figure.bottom <= date.top + 1,
      };
    });
    check(mobile.inView && mobile.noOverflow, "手机公告完整落在视口内且无横向溢出");
    check(mobile.noScroll, "手机公告正文无需滚动");
    check(mobile.ticketAboveTitle && mobile.figureAboveDate, "手机 ticket 与贴纸不遮挡正文");
    await page.keyboard.press("Escape");
    check((await page.locator(".ann-modal").count()) === 0, "Esc 可关闭公告");
    await ctx.close();
  }

  console.log("ANNOUNCE smoke passed");
} finally {
  await browser.close();
  if (errors.length) {
    console.log("ERRORS:\n" + errors.join("\n"));
    process.exitCode = 1;
  }
}
