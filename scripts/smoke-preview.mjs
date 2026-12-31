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

function watchPage(page) {
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    // 本地开发页也会加载线上 Web Analytics，跨域报错与本功能无关
    if (text.includes("cloudflareinsights") || text.includes("ERR_FAILED")) return;
    errors.push("console.error: " + text);
  });
}

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
try {
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    await skipAnnouncements(ctx);
    const page = await ctx.newPage();
    watchPage(page);

    await page.goto(BASE + "paper/zhongyao-shangpin-final", { waitUntil: "networkidle" });
    await page.locator(".view-paper").waitFor();
    check((await page.locator(".preview-entry").count()) === 1, "练习台 paper-head 出现全卷预览入口");
    const entryBox = await page.locator(".preview-entry").boundingBox();
    check(Boolean(entryBox && entryBox.width > 100 && entryBox.height >= 44), "全卷预览入口尺寸可见可点");

    await page.locator(".preview-entry").click();
    await page.locator(".view-preview").waitFor();
    check(
      new URL(page.url()).pathname === "/paper/zhongyao-shangpin-final/preview",
      "点击入口进入全卷预览并更新地址栏",
    );
    check((await page.locator(".pv-toc-item").count()) === 3, "章节导航列出本卷 3 章");
    check((await page.locator(".pv-q").count()) === 73, "长卷渲染全部 73 题");
    check((await page.locator(".pv-sheet .term-token.lvl-2").count()) > 0, "名词解释答案复用三级分词样式");
    check((await page.locator(".pv-sheet .cloze-given").count()) > 0, "填空题干直接显示标准答案");
    check((await page.locator(".pv-sheet .chip").count()) === 0, "预览卷面不再显示题型 chip");
    check((await page.locator(".pv-opt.is-correct").count()) > 0, "选择题标出正确答案");
    check((await page.locator(".pv-explain").count()) === 3, "有解析的题目展示解析");
    check(
      (await page.locator(".pv-sheet .cloze-given").first().evaluate((el) => getComputedStyle(el).backgroundColor)) ===
        "rgb(242, 245, 250)",
      "填空小框使用新的 --blue-soft 浅蓝底",
    );
    check((await page.locator(".pv-toolbar").count()) === 0, "桌面删掉独立工具栏，把空间让给卷面");
    check((await page.locator(".pv-zoom-desk .pv-range").count()) === 1, "桌面字号滑条收进目录栏底部");

    const layout = await page.evaluate(() => {
      const stage = document.querySelector(".stage");
      const frame = document.querySelector(".pv-frame");
      const scroll = document.querySelector(".pv-scroll");
      const softbar = document.querySelector(".softbar");
      return {
        stageClient: stage.clientHeight,
        stageScroll: stage.scrollHeight,
        stageOverflow: getComputedStyle(stage).overflowY,
        frameBox: frame.getBoundingClientRect().toJSON(),
        scrollClient: scroll.clientHeight,
        scrollHeight: scroll.scrollHeight,
        viewportH: window.innerHeight,
        softbarVisible: Boolean(softbar && getComputedStyle(softbar).display !== "none"),
      };
    });
    check(layout.stageOverflow === "hidden" && layout.stageScroll <= layout.stageClient + 1, "网页外壳不被长卷撑长");
    check(layout.scrollHeight > layout.scrollClient + 100, "长卷在预览框内部滚动");
    check(layout.frameBox.bottom <= layout.viewportH + 1, "预览框完整落在视口内");
    check(layout.frameBox.top < 130, "卷面从内容顶部开始，视野更大");
    check(!layout.softbarVisible, "桌面不显示软键栏");

    const beforeZoom = await page.evaluate(() => {
      const sheet = document.querySelector(".pv-sheet");
      const frame = document.querySelector(".pv-frame");
      return {
        fontSize: getComputedStyle(sheet).fontSize,
        frameH: frame.getBoundingClientRect().height,
      };
    });
    check(beforeZoom.fontSize === "15px", "默认卷面字号 15px（100%）");
    check((await page.locator(".pv-zoom-desk .pv-range").getAttribute("max")) === "130", "字号滑条上限为 130%");
    await page.evaluate(() => {
      window.__pvSheet = document.querySelector(".pv-sheet");
    });

    const range = page.locator(".pv-zoom-desk .pv-range");
    await range.focus();
    await page.keyboard.press("ArrowUp");
    const afterRange = await page.evaluate(() => {
      const sheet = document.querySelector(".pv-sheet");
      const frame = document.querySelector(".pv-frame");
      const stage = document.querySelector(".stage");
      return {
        fontSize: getComputedStyle(sheet).fontSize,
        frameH: frame.getBoundingClientRect().height,
        label: document.querySelector(".pv-zoom-desk .pv-zoom-val").textContent,
        rangeValue: document.querySelector(".pv-zoom-desk .pv-range").value,
        stageScroll: stage.scrollHeight,
        stageClient: stage.clientHeight,
        saved: localStorage.getItem("mock:preview:scale"),
        sameSheetNode: document.querySelector(".pv-sheet") === window.__pvSheet,
      };
    });
    check(afterRange.label === "110%" && afterRange.rangeValue === "110", "离散滑条按 10% 一档调大字号");
    check(afterRange.fontSize === "16.5px", "放大后卷内文字字号变大");
    check(Math.abs(afterRange.frameH - beforeZoom.frameH) <= 1, "放大只改卷内元素，不改预览框大小");
    check(afterRange.stageScroll <= afterRange.stageClient + 1, "放大后网页外壳仍不被撑长");
    check(afterRange.saved === "110", "缩放比例写入本机存储");
    check(afterRange.sameSheetNode, "缩放不重建整卷 DOM，只更新字号样式");
    await page.keyboard.press("ArrowDown");
    check(
      (await page.locator(".pv-zoom-desk .pv-zoom-val").textContent()) === "100%",
      "滑条按档位回调到 100%",
    );
    await page.locator(".pv-zoom-step").nth(1).click();
    check((await page.locator(".pv-zoom-desk .pv-zoom-val").textContent()) === "110%", "＋ 按钮仍可逐档放大");
    await page.locator(".pv-zoom-desk .pv-zoom-val").click();
    check((await page.locator(".pv-zoom-desk .pv-zoom-val").textContent()) === "100%", "点击百分比恢复 100%");

    await page.locator(".pv-toc-item").nth(1).click();
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          let last = -1;
          let stable = 0;
          const tick = () => {
            const scroller = document.querySelector(".pv-scroll");
            const y = scroller ? scroller.scrollTop : 0;
            if (Math.abs(y - last) < 0.5) stable += 1;
            else stable = 0;
            last = y;
            if (stable >= 8) resolve();
            else window.requestAnimationFrame(tick);
          };
          window.requestAnimationFrame(tick);
        }),
    );
    const jumped = await page.evaluate(() => {
      const scroll = document.querySelector(".pv-scroll");
      const active = document.querySelector(".pv-toc-item.is-active");
      const items = [...document.querySelectorAll(".pv-toc-item")];
      return { scrollTop: scroll.scrollTop, activeIndex: items.indexOf(active) };
    });
    check(jumped.scrollTop > 100, "点击章节导航跳到长卷对应位置");
    check(jumped.activeIndex === 1, "当前章节高亮跟随跳转");

    const beforeAnchorZoom = await page.evaluate(() => {
      const scroll = document.querySelector(".pv-scroll");
      const box = scroll.getBoundingClientRect();
      const visible = [...document.querySelectorAll(".pv-q")].find((n) => n.getBoundingClientRect().bottom > box.top + 4);
      return { key: visible?.dataset.qKey ?? "", delta: visible ? visible.getBoundingClientRect().top - box.top : 0 };
    });
    await page.locator(".pv-zoom-step").nth(1).click();
    const afterAnchorZoom = await page.evaluate((key) => {
      const scroll = document.querySelector(".pv-scroll");
      const box = scroll.getBoundingClientRect();
      const target = [...document.querySelectorAll(".pv-q")].find((n) => n.dataset.qKey === key);
      return {
        delta: target ? target.getBoundingClientRect().top - box.top : NaN,
        activeIndex: [...document.querySelectorAll(".pv-toc-item")].indexOf(document.querySelector(".pv-toc-item.is-active")),
      };
    }, beforeAnchorZoom.key);
    check(Math.abs(afterAnchorZoom.delta - beforeAnchorZoom.delta) <= 2, "缩放时保持当前阅读位置不跳动");
    check(afterAnchorZoom.activeIndex === 1, "缩放后章节高亮仍与卷面一致");
    await page.locator(".pv-zoom-desk .pv-zoom-val").click();

    await page.locator("#backBtn").click();
    await page.locator(".view-paper").waitFor();
    check(new URL(page.url()).pathname === "/paper/zhongyao-shangpin-final", "预览返回练习台");

    // 宽屏选择题两列排版
    await page.goto(BASE + "paper/xixi-sixiang-exercises/preview", { waitUntil: "networkidle" });
    await page.locator(".view-preview").waitFor();
    const grid100 = await page.evaluate(() => {
      const list = document.querySelector(".pv-options.is-two-col");
      const opts = list ? [...list.querySelectorAll(".pv-opt")] : [];
      const mark = list?.querySelector(".pv-opt.is-correct .pv-opt-mark");
      return {
        count: document.querySelectorAll(".pv-options.is-two-col").length,
        display: list ? getComputedStyle(list).display : "",
        sameRowAB: opts[0] && opts[1] ? Math.abs(opts[0].getBoundingClientRect().top - opts[1].getBoundingClientRect().top) < 2 : false,
        newRowC: opts[2] ? opts[2].getBoundingClientRect().top > opts[0].getBoundingClientRect().bottom - 1 : false,
        markInside: Boolean(mark && mark.closest(".pv-opt").getBoundingClientRect().right >= mark.getBoundingClientRect().right),
      };
    });
    check(grid100.count > 0 && grid100.display === "grid", "宽屏短选项选择题排成两列");
    check(grid100.sameRowAB && grid100.newRowC, "两列按 A/B 一行、C/D 一行排列");
    check(grid100.markInside, "正确勾号留在自己的选项格内");
    await page.locator(".pv-zoom-step").nth(1).click();
    await page.locator(".pv-zoom-step").nth(1).click();
    const grid120 = await page.evaluate(() => {
      const list = document.querySelector(".pv-options.is-two-col");
      return { fontSize: getComputedStyle(document.querySelector(".pv-sheet")).fontSize, display: list ? getComputedStyle(list).display : "" };
    });
    check(grid120.fontSize === "18px" && grid120.display === "flex", "放大到 120% 自动回落到单列");
    await page.locator(".pv-zoom-desk .pv-zoom-val").click();
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await skipAnnouncements(ctx);
    const page = await ctx.newPage();
    watchPage(page);
    await page.goto(BASE + "paper/zhongyao-shangpin-final/preview", { waitUntil: "networkidle" });
    await page.locator(".view-preview").waitFor();

    const mobile = await page.evaluate(() => {
      const stage = document.querySelector(".stage");
      const frame = document.querySelector(".pv-frame");
      const softbar = document.querySelector(".softbar");
      const scroll = document.querySelector(".pv-scroll");
      const toc = document.querySelector(".pv-toc");
      const side = document.querySelector(".pv-side");
      const trigger = document.querySelector(".pv-zoom-trigger");
      return {
        docOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        stageFit: stage.scrollHeight <= stage.clientHeight + 1,
        frameBottom: frame.getBoundingClientRect().bottom,
        softbarTop: softbar ? softbar.getBoundingClientRect().top : window.innerHeight,
        scrollable: scroll.scrollHeight > scroll.clientHeight + 100,
        tocHorizontal: getComputedStyle(toc).flexDirection === "row" && toc.scrollWidth >= toc.clientWidth,
        sideHeight: side.getBoundingClientRect().height,
        triggerText: trigger?.textContent ?? "",
        deskZoomHidden: getComputedStyle(document.querySelector(".pv-zoom-desk")).display === "none",
      };
    });
    check(!mobile.docOverflow, "手机预览无横向溢出");
    check(mobile.stageFit, "手机网页外壳不被长卷撑长");
    check(mobile.frameBottom <= mobile.softbarTop + 1, "手机预览框位于软键栏上方");
    check(mobile.scrollable, "手机长卷在框内滚动");
    check(mobile.tocHorizontal, "手机保留横向可滑动章节条");
    check(mobile.sideHeight <= 40, "手机章节条与字号按钮合成一条更矮的窄栏");
    check(mobile.triggerText.includes("Aa") && mobile.triggerText.includes("字号"), "字号按钮带 Aa 与文字标识");
    check(mobile.deskZoomHidden, "手机不显示桌面字号面板");
    const mobileFontSizes = await page.evaluate(() => ({
      toc: getComputedStyle(document.querySelector(".pv-toc-item")).fontSize,
      trigger: getComputedStyle(document.querySelector(".pv-zoom-trigger")).fontSize,
    }));
    check(mobileFontSizes.toc === "12.5px" && mobileFontSizes.trigger === "12px", "缩矮后章节条与按钮文字大小保持不变");

    const frameBefore = await page.locator(".pv-frame").boundingBox();
    await page.locator(".pv-zoom-trigger").click();
    await page.locator(".pv-zoom-pop").waitFor();
    const pop = await page.evaluate(() => {
      const popEl = document.querySelector(".pv-zoom-pop");
      const rangeEl = document.querySelector(".pv-vrange");
      const box = popEl.getBoundingClientRect();
      const rb = rangeEl.getBoundingClientRect();
      const ticks = [...document.querySelectorAll(".pv-vrange-ticks i")];
      return {
        rangeVertical: rb.height > rb.width,
        centerFromRight: window.innerWidth - (rb.left + rb.width / 2),
        popInView: box.left >= 0 && box.right <= window.innerWidth,
        max: rangeEl.getAttribute("max"),
        transform: getComputedStyle(rangeEl).transform,
        minAtTop: ticks.length > 1 && ticks[0].getBoundingClientRect().top < ticks[ticks.length - 1].getBoundingClientRect().top,
      };
    });
    check(pop.rangeVertical, "手机字号滑条为竖向");
    check(pop.centerFromRight >= 40, "滑条离屏幕右缘留出手指空间");
    check(pop.popInView, "竖向滑条面板完整落在屏幕内");
    check(pop.max === "130", "手机字号滑条上限同为 130%");
    check(pop.transform.startsWith("matrix(0, 1, -1") && pop.minAtTop, "手机竖向滑条改成从上往下数值变大");

    const vrange = page.locator(".pv-vrange");
    await vrange.focus();
    await page.keyboard.press("ArrowUp");
    const afterKey = await page.evaluate(() => {
      const sheet = document.querySelector(".pv-sheet");
      const frame = document.querySelector(".pv-frame");
      return {
        label: document.querySelector(".pv-zoom-pop .pv-zoom-val").textContent,
        fontSize: getComputedStyle(sheet).fontSize,
        frameH: frame.getBoundingClientRect().height,
        toast: document.querySelector(".pv-zoom-toast span")?.textContent ?? null,
        triggerChanged: document.querySelector(".pv-zoom-trigger").classList.contains("is-changed"),
        stageFit: document.querySelector(".stage").scrollHeight <= document.querySelector(".stage").clientHeight + 1,
      };
    });
    check(afterKey.label === "110%" && afterKey.fontSize === "16.5px", "手机滑条按档位调大卷内字号");
    check(Math.abs(afterKey.frameH - frameBefore.height) <= 1, "手机缩放不改变预览框高度");
    check(afterKey.stageFit, "手机放大后网页外壳仍不被撑长");
    check(afterKey.toast === "110%", "调整字号时屏幕中间短暂显示百分比");
    check(afterKey.triggerChanged, "非 100% 时字号按钮有状态提示");
    await page.waitForTimeout(1100);
    check((await page.locator(".pv-zoom-toast").count()) === 0, "百分比悬浮提示自动消失");
    await page.keyboard.press("Escape");
    check((await page.locator(".pv-zoom-pop").count()) === 0, "Esc 关闭字号面板");
    await page.locator(".pv-zoom-trigger").click();
    await page.locator(".pv-zoom-pop").waitFor();
    await page.locator(".pv-toc-item").first().click();
    check((await page.locator(".pv-zoom-pop").count()) === 0, "点面板外区域自动关闭字号面板");

    await page.locator(".soft-key.is-right").click();
    await page.locator(".view-paper").waitFor();
    check(new URL(page.url()).pathname === "/paper/zhongyao-shangpin-final", "手机软键返回练习台");

    // 手机横向章节条：点击章节后该章滚到最左，末尾章节能拉多少拉多少
    await page.goto(BASE + "paper/xixi-sixiang-exercises/preview", { waitUntil: "networkidle" });
    await page.locator(".view-preview").waitFor();
    await page.evaluate(() => {
      document.querySelectorAll(".pv-toc-item")[6].click();
    });
    await page.waitForTimeout(100);
    const midScroll = await page.evaluate(() => {
      const list = document.querySelector(".pv-toc-list");
      const item = document.querySelectorAll(".pv-toc-item")[6];
      const lr = list.getBoundingClientRect();
      const ir = item.getBoundingClientRect();
      return {
        scrollLeft: list.scrollLeft,
        gapLeft: ir.left - lr.left,
        active: [...document.querySelectorAll(".pv-toc-item")].indexOf(document.querySelector(".pv-toc-item.is-active")),
      };
    });
    check(midScroll.scrollLeft > 0, "手机点击章节后横向章节条自动滚动");
    check(midScroll.gapLeft >= -1 && midScroll.gapLeft <= 4, "被点章节滚到章节条最左边缘");
    check(midScroll.active === 6, "手机横向章节条高亮与所点章节一致");

    await page.evaluate(() => {
      const list = document.querySelector(".pv-toc-list");
      list.scrollLeft = 0;
      document.querySelectorAll(".pv-toc-item")[17].click();
    });
    await page.waitForTimeout(100);
    const endScroll = await page.evaluate(() => {
      const list = document.querySelector(".pv-toc-list");
      const item = document.querySelectorAll(".pv-toc-item")[17];
      const lr = list.getBoundingClientRect();
      const ir = item.getBoundingClientRect();
      return {
        max: list.scrollWidth - list.clientWidth,
        scrollLeft: list.scrollLeft,
        itemVisible: ir.right <= lr.right + 1 && ir.left >= lr.left - 1,
        active: [...document.querySelectorAll(".pv-toc-item")].indexOf(document.querySelector(".pv-toc-item.is-active")),
      };
    });
    check(Math.abs(endScroll.max - endScroll.scrollLeft) <= 1, "末尾章节滚动到章节条尽头");
    check(endScroll.itemVisible && endScroll.active === 17, "末尾章节完整可见并高亮");
    await ctx.close();
  }

  // 触屏点按全卷预览：先播放动效，再跳转
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await skipAnnouncements(ctx);
    const page = await ctx.newPage();
    watchPage(page);
    await page.goto(BASE + "paper/zhongyao-shangpin-final", { waitUntil: "networkidle" });
    await page.locator(".view-paper").waitFor();
    const pressed = await page.evaluate(() => {
      const btn = document.querySelector(".preview-entry");
      btn.click();
      return {
        tapped: btn.classList.contains("is-tapped"),
        stillPaper: Boolean(document.querySelector(".view-paper")),
        sweep: getComputedStyle(btn, "::after").transitionDuration,
      };
    });
    check(pressed.tapped && pressed.stillPaper, "手机点按全卷预览先进入点按态再跳转");
    check(pressed.sweep !== "0s", "点按态带高光扫过动效");
    await page.locator(".view-preview").waitFor();
    check(new URL(page.url()).pathname === "/paper/zhongyao-shangpin-final/preview", "手机点按动效后进入全卷预览");
    await ctx.close();
  }

  console.log("PREVIEW smoke passed");
} finally {
  await browser.close();
  if (errors.length) {
    console.log("ERRORS:\n" + errors.join("\n"));
    process.exitCode = 1;
  }
}
