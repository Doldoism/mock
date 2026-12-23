import "@fontsource-variable/noto-sans-sc";
import "./mockup.css";
import catalog from "../generated/catalog.json";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const ic = (id, cls = "") => `<svg class="ic ${cls}" aria-hidden="true"><use href="#${id}"></use></svg>`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pad2 = (n) => String(n).padStart(2, "0");
const LETTERS = "ABCDEFGH";
const TYPE_LABEL = { single: "单选题", multiple: "多选题", judge: "判断题" };

/* ---------- 真题数据 ---------- */
const XI_PAPER = catalog.subjects[0].papers[0];
const XI = XI_PAPER.chapters.flatMap((ch) => ch.questions.map((q) => ({ ...q, chapterTitle: ch.title })));
const TEST_PAPER = catalog.subjects[1].papers[0];
const FLIP = TEST_PAPER.chapters.flatMap((ch) => ch.questions.map((q) => ({ ...q, chapterTitle: ch.title })));

/* ---------- 视图元信息 ---------- */
const PARENT = {
  subjects: null,
  paper: "subjects",
  practice: "paper",
  flip: "paper",
  wrongbook: "subjects",
  stats: "subjects",
  settings: "subjects",
};
const TAB = {
  subjects: "学科",
  paper: "练习台",
  practice: "做题",
  flip: "翻卡速刷",
  wrongbook: "错题本",
  stats: "统计",
  settings: "设置",
};
const CRUMB = {
  subjects: `<b>学科</b>`,
  paper: `<span>学科</span><i></i><span>习思想</span><i></i><b>练习台</b>`,
  practice: `<span>练习台</span><i></i><span>顺序练习</span><i></i><b>做题</b>`,
  flip: `<span>练习台</span><i></i><b>翻卡速刷</b>`,
  wrongbook: `<span>学科</span><i></i><b>错题本</b>`,
  stats: `<span>学科</span><i></i><b>统计</b>`,
  settings: `<span>学科</span><i></i><b>设置</b>`,
};

const state = {
  view: "subjects",
  qIndex: 0,
  selected: new Set(),
  confirmed: false,
  flipIndex: 0,
  flipBack: false,
  flipLeaving: false,
};

/* ---------- 模板：学科 ---------- */
function renderSubjects() {
  const subjects = [
    {
      num: "01",
      name: "习近平新时代中国特色社会主义思想概论",
      meta: "1 套卷 · 18 章 · 233 题",
    },
    {
      num: "02",
      name: "测试学科（示例）",
      meta: "2 套卷 · 12 题",
    },
  ];
  return `
  <section class="view view-subjects">
    <header class="view-head">
      <div>
        <p class="kicker">题库 · 2 个学科</p>
        <h1 class="title">学科</h1>
      </div>
    </header>
    <div class="dot-rule"></div>
    <div class="subject-list">
      ${subjects
        .map(
          (s) => `
      <button class="subject-card" type="button" data-act="paper">
        <span class="subject-num slab-dots" aria-hidden="true">${s.num}</span>
        <span class="subject-info">
          <span class="subject-name">${esc(s.name)}</span>
          <span class="subject-meta">${esc(s.meta)}</span>
        </span>
        <span class="tile tile-go">${ic("i-arrow")}</span>
      </button>`,
        )
        .join("")}
    </div>
    <p class="footnote">记录只保存在这台设备上</p>
  </section>`;
}

/* ---------- 模板：练习台（试卷页） ---------- */
function modeCard(mode, icon, title, desc, num) {
  return `
  <button class="mode-card" type="button" data-act="mode" data-mode="${mode}">
    <span class="mode-top">
      <span class="tile">${ic(icon)}</span>
      <span class="mode-arrow">${ic("i-arrow")}</span>
    </span>
    <span class="mode-info">
      <span class="mode-title">${title}</span>
      <span class="mode-desc">${desc}</span>
    </span>
    <span class="mode-num slab-dots" aria-hidden="true">${num}</span>
  </button>`;
}

function renderPaper() {
  return `
  <section class="view view-paper">
    <div class="paper-head">
      <button class="tile tile-back m-only" type="button" data-act="back" aria-label="返回">${ic("i-back")}</button>
      <div class="grow">
        <p class="kicker">习思想 · 练习台</p>
        <h1 class="title">习思想练习题</h1>
        <div class="chips">
          <span class="chip chip-blue">18 章</span>
          <span class="chip chip-blue">233 题</span>
          <span class="chip chip-coral">单选 · 多选</span>
        </div>
      </div>
      <div class="progress-mini" aria-label="练习进度">
        <div class="pm-row">
          <span class="pm-item pm-known"><em><i class="pm-dot"></i>已会</em><b>128</b></span>
          <span class="pm-item pm-warn"><em><i class="pm-dot"></i>待巩固</em><b>27</b></span>
          <span class="pm-item pm-todo"><em><i class="pm-dot"></i>未做</em><b>78</b></span>
        </div>
        <div class="pm-bar"><i class="b1"></i><i class="b2"></i><i class="b3"></i></div>
      </div>
    </div>
    <div class="dot-rule"></div>
    <div class="mode-grid">
      ${modeCard("order", "i-order", "顺序练习", "逐题作答，答错隔 3 题复测", "01")}
      ${modeCard("flip", "i-flip", "翻卡速刷", "看题翻面，自评会与不会", "02")}
      ${modeCard("random", "i-shuffle", "随机练习", "抽题乱序，待巩固优先", "03")}
    </div>
  </section>`;
}

/* ---------- 模板：做题 ---------- */
function splitExplain(text) {
  const parts = String(text || "").split(/\n\s*\n/);
  const lead = (parts.shift() || "").trim();
  return { lead, detail: parts.join("\n").trim() };
}

function renderPractice() {
  const q = XI[state.qIndex];
  const ans = new Set(q.answer);
  const typeLabel = TYPE_LABEL[q.type] || "单选题";
  const isRight =
    state.confirmed &&
    q.answer.length === state.selected.size &&
    q.answer.every((id) => state.selected.has(id));

  const opts = q.options
    .map((o, i) => {
      const isSel = state.selected.has(o.id);
      const isAns = ans.has(o.id);
      let cls = "opt";
      let mark = "";
      if (state.confirmed) {
        if (isAns) {
          cls += " is-correct";
          mark = `<span class="opt-mark">${ic("i-tick")}</span>`;
        } else if (isSel) {
          cls += " is-wrong";
          mark = `<span class="opt-mark">${ic("i-cross")}</span>`;
        } else {
          cls += " is-dim";
        }
      } else if (isSel) {
        cls += " is-selected";
      }
      return `
      <button class="${cls}" type="button" data-act="opt" data-oid="${o.id}" aria-pressed="${isSel}">
        <span class="opt-badge">${LETTERS[i]}</span>
        <span class="opt-text">${esc(o.text)}</span>
        ${mark}
      </button>`;
    })
    .join("");

  let explain = "";
  if (state.confirmed) {
    const { lead, detail } = splitExplain(q.explanation);
    const correctLetters = q.options
      .map((o, i) => (ans.has(o.id) ? LETTERS[i] : ""))
      .filter(Boolean)
      .join("、");
    explain = `
    <div class="explain">
      <div class="explain-head">
        <h4>解析</h4>
        <span class="verdict ${isRight ? "is-ok" : "is-bad"}">${
          isRight ? "回答正确" : `回答错误 · 正确答案 ${correctLetters}`
        }</span>
      </div>
      ${lead ? `<div class="explain-lead">${esc(lead)}</div>` : ""}
      ${detail ? `<div class="explain-detail">${esc(detail)}</div>` : ""}
    </div>`;
  }

  const canConfirm = state.selected.size > 0;
  const actions = `
  <div class="q-actions">
    <button class="btn btn-ghost" type="button" data-act="grid">${ic("i-grid")}<span>答题卡</span></button>
    <div class="q-actions-right">
      ${
        state.confirmed
          ? `<button class="btn btn-primary is-next" type="button" data-act="confirm">下一题${ic("i-go")}</button>`
          : `<span class="key-hint">Enter</span><button class="btn btn-primary" type="button" data-act="confirm" ${
              canConfirm ? "" : "disabled"
            }>确认答案</button>`
      }
    </div>
  </div>`;

  return `
  <section class="view view-practice">
    <div class="view-inner">
      <header class="quiz-head">
        <div class="quiz-left">
          <button class="tile tile-back m-only" type="button" data-act="back" aria-label="返回">${ic("i-back")}</button>
          <span class="kicker kicker-coral">顺序练习 · ${typeLabel}</span>
        </div>
        <div class="quiz-progress"><b>${pad2(state.qIndex + 1)}</b><span>/ ${pad2(XI.length)}</span></div>
      </header>
      <div class="dot-rule"></div>
      <div class="q-tags">
        <span class="chip chip-blue">${typeLabel}</span>
        <span class="chip chip-coral">${esc(q.chapterTitle || q.chapter || "习题")}</span>
      </div>
      <h2 class="q-stem">${esc(q.stem)}</h2>
      <div class="options" role="group" aria-label="选项">${opts}</div>
      ${explain}
      ${actions}
    </div>
  </section>`;
}

/* ---------- 模板：翻卡 ---------- */
function renderFlip() {
  const q = FLIP[state.flipIndex];
  const ans = new Set(q.answer);
  const typeLabel = TYPE_LABEL[q.type] || "单选题";
  const chapter = q.chapterTitle || q.chapter || "习题";
  const top = `<div class="flip-top"><span class="chip chip-blue">${typeLabel}</span><span class="chip chip-coral">${esc(
    chapter,
  )}</span></div>`;

  let body;
  if (!state.flipBack) {
    const opts = q.options
      .map(
        (o, i) => `
      <div class="flip-opt">
        <span class="opt-badge sm">${LETTERS[i]}</span>
        <span class="opt-text">${esc(o.text)}</span>
      </div>`,
      )
      .join("");
    body = `${top}<h2 class="flip-stem">${esc(q.stem)}</h2><div class="flip-options">${opts}</div>`;
  } else {
    const ansRows = q.options
      .map((o, i) =>
        ans.has(o.id)
          ? `<div class="ans-row"><span class="opt-badge">${LETTERS[i]}</span><span class="ans-text">${esc(
              o.text,
            )}</span>${ic("i-tick")}</div>`
          : "",
      )
      .join("");
    const { lead, detail } = splitExplain(q.explanation);
    body = `${top}
    <div class="flip-answer">
      <h4>正确答案</h4>
      ${ansRows}
    </div>
    <div class="explain in-card">
      <div class="explain-head"><h4>解析</h4></div>
      ${lead ? `<div class="explain-lead">${esc(lead)}</div>` : ""}
      ${detail ? `<div class="explain-detail">${esc(detail)}</div>` : ""}
    </div>`;
  }

  const under = state.flipBack
    ? `<div class="flip-rate">
        <button class="btn btn-no" type="button" data-act="flip-rate" data-rate="left">${ic("i-cross")}不会</button>
        <button class="btn btn-yes" type="button" data-act="flip-rate" data-rate="right">${ic("i-check")}会</button>
      </div>`
    : `<button class="btn btn-reveal" type="button" data-act="flip-show">${ic("i-eye")}显示答案</button>`;

  return `
  <section class="view view-flip">
    <div class="view-inner">
      <header class="quiz-head">
        <div class="quiz-left">
          <button class="tile tile-back m-only" type="button" data-act="back" aria-label="返回">${ic("i-back")}</button>
          <span class="kicker kicker-coral">翻卡速刷</span>
        </div>
        <div class="quiz-progress"><b>${pad2(state.flipIndex + 1)}</b><span>/ ${pad2(FLIP.length)}</span></div>
      </header>
      <div class="dot-rule"></div>
      <div class="flip-wrap">
        <article class="flip-card${state.flipBack ? " reveal" : ""}" id="flipCard">${body}</article>
        <div class="flip-under">${under}</div>
      </div>
    </div>
  </section>`;
}

/* ---------- 模板：占位页 ---------- */
function renderStub(title) {
  return `
  <section class="view view-stub">
    <header class="view-head">
      <button class="tile tile-back m-only" type="button" data-act="back" aria-label="返回">${ic("i-back")}</button>
      <div>
        <p class="kicker">风格小样</p>
        <h1 class="title">${esc(title)}</h1>
      </div>
    </header>
    <div class="dot-rule"></div>
    <div class="stub-card">
      <div class="stub-letters" aria-hidden="true">
        <span class="slab-dots">D</span><span class="slab-dots">O</span><span class="slab-dots">L</span><span class="slab-dots">D</span><span class="slab-dots">O</span>
      </div>
      <p>本页在小样阶段暂未展开，待风格方向确认后统一铺设。</p>
    </div>
  </section>`;
}

/* ---------- 渲染调度 ---------- */
function renderCurrent() {
  const root = $("#viewRoot");
  switch (state.view) {
    case "subjects":
      root.innerHTML = renderSubjects();
      break;
    case "paper":
      root.innerHTML = renderPaper();
      break;
    case "practice":
      root.innerHTML = renderPractice();
      break;
    case "flip":
      root.innerHTML = renderFlip();
      break;
    default:
      root.innerHTML = renderStub(TAB[state.view] || "页面");
  }
}

function renderSoftbar() {
  const sb = $("#softbar");
  const key = (label, attrs = {}, cls = "", disabled = false) => {
    const attrStr = Object.entries(attrs)
      .map(([k, v]) => `${k}="${v}"`)
      .join(" ");
    return `<button class="soft-key ${cls}" type="button" ${attrStr}${disabled ? " disabled" : ""}>${label}</button>`;
  };
  let html = "";
  if (state.view === "subjects") {
    html =
      key("菜单", { "data-act": "menu" }, "is-left") +
      key("错题本", { "data-act": "nav", "data-nav": "wrongbook" }, "is-center") +
      key("继续做题", { "data-act": "mode", "data-mode": "order" }, "is-right is-primary");
  } else if (state.view === "paper") {
    html =
      key(`<span class="chev">‹</span>返回`, { "data-act": "back" }, "is-left") +
      key("翻卡速刷", { "data-act": "mode", "data-mode": "flip" }, "is-center") +
      key("开始练习", { "data-act": "mode", "data-mode": "order" }, "is-right is-primary");
  } else if (state.view === "practice") {
    const label = state.confirmed ? "下一题" : "确认答案";
    html =
      key(`<span class="chev">‹</span>退出`, { "data-act": "back" }, "is-left") +
      key("答题卡", { "data-act": "grid" }, "is-center") +
      key(
        label,
        { "data-act": "confirm" },
        "is-right is-primary" + (state.confirmed ? " is-next" : ""),
        !state.confirmed && state.selected.size === 0,
      );
  } else if (state.view === "flip") {
    if (state.flipBack) {
      html =
        key("不会", { "data-act": "flip-rate", "data-rate": "left" }, "is-left") +
        key("会", { "data-act": "flip-rate", "data-rate": "right" }, "is-right is-primary");
    } else {
      html =
        key(`<span class="chev">‹</span>退出`, { "data-act": "back" }, "is-left") +
        key("显示答案", { "data-act": "flip-show" }, "is-right is-primary");
    }
  } else {
    html =
      key(`<span class="chev">‹</span>返回`, { "data-act": "back" }, "is-left") +
      key("菜单", { "data-act": "menu" }, "is-right");
  }
  sb.innerHTML = html;
}

function setView(view) {
  if (!Object.prototype.hasOwnProperty.call(PARENT, view)) view = "subjects";
  state.view = view;
  closeModal();
  $("#app").dataset.view = view;

  const activeNav = ["subjects", "paper", "practice", "flip"].includes(view) ? "subjects" : view;
  $$(".nav-item").forEach((b) => b.classList.toggle("is-active", b.dataset.nav === activeNav));
  $("#backBtn").classList.toggle("is-hidden", view === "subjects");
  $("#crumb").innerHTML = CRUMB[view] || "";
  $("#tabText").textContent = TAB[view] || "";

  renderCurrent();
  renderSoftbar();
  $("#stage").scrollTop = 0;

  const root = $("#viewRoot");
  root.classList.remove("view-anim");
  void root.offsetWidth;
  root.classList.add("view-anim");
}

function goBack() {
  const parent = PARENT[state.view];
  if (parent) setView(parent);
}

/* ---------- 交互 ---------- */
function toggleOpt(oid) {
  if (state.confirmed) return;
  const q = XI[state.qIndex];
  if (q.type === "multiple") {
    if (state.selected.has(oid)) state.selected.delete(oid);
    else state.selected.add(oid);
  } else {
    state.selected = new Set([oid]);
  }
  renderCurrent();
  renderSoftbar();
}

function confirmPractice() {
  if (state.view !== "practice") return;
  if (!state.confirmed) {
    if (state.selected.size === 0) return;
    state.confirmed = true;
    renderCurrent();
    renderSoftbar();
  } else {
    state.qIndex = (state.qIndex + 1) % XI.length;
    state.selected = new Set();
    state.confirmed = false;
    renderCurrent();
    renderSoftbar();
    $("#stage").scrollTo({ top: 0, behavior: "smooth" });
  }
}

function rateFlip(dir) {
  if (state.flipLeaving) return;
  const card = $("#flipCard");
  state.flipLeaving = true;
  if (!card) {
    state.flipLeaving = false;
    return;
  }
  card.classList.add(dir === "right" ? "leave-right" : "leave-left");
  setTimeout(() => {
    state.flipLeaving = false;
    state.flipIndex = (state.flipIndex + 1) % FLIP.length;
    state.flipBack = false;
    renderCurrent();
    renderSoftbar();
    const fresh = $("#flipCard");
    if (fresh) {
      fresh.classList.add("enter", dir === "right" ? "from-left" : "from-right");
      requestAnimationFrame(() => {
        requestAnimationFrame(() => fresh.classList.remove("enter", "from-left", "from-right"));
      });
    }
  }, 230);
}

/* ---------- 弹窗 ---------- */
function openGrid() {
  const cells = XI.map((_, i) => {
    const cls = i === state.qIndex ? " is-cur" : i < state.qIndex ? " is-done" : "";
    return `<span class="grid-cell${cls}">${pad2(i + 1)}</span>`;
  }).join("");
  $("#modalTitle").textContent = "答题卡";
  $("#modalBody").innerHTML = `<div class="grid-sheet">${cells}</div><p class="grid-note">刷题答题卡仅供查看 · 共 ${XI.length} 题</p>`;
  $("#overlay").hidden = false;
}

function openMenu() {
  const items = [
    ["subjects", "i-subjects", "学科"],
    ["wrongbook", "i-wrongbook", "错题本"],
    ["stats", "i-stats", "统计"],
    ["settings", "i-settings", "设置"],
  ];
  $("#modalTitle").textContent = "菜单";
  $("#modalBody").innerHTML = `<div class="menu-sheet">${items
    .map(
      ([view, icon, label]) =>
        `<button class="menu-row" type="button" data-nav="${view}"><span class="tile">${ic(icon)}</span><span class="menu-label">${label}</span>${ic(
          "i-go",
        )}</button>`,
    )
    .join("")}</div>`;
  $("#overlay").hidden = false;
}

function closeModal() {
  const overlay = $("#overlay");
  if (overlay) overlay.hidden = true;
}

/* ---------- 事件 ---------- */
document.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;

  const navEl = target.closest("[data-nav]");
  if (navEl) {
    closeModal();
    setView(navEl.dataset.nav);
    return;
  }

  if (target.closest("#modalClose") || target.id === "overlay") {
    closeModal();
    return;
  }

  const el = target.closest("[data-act]");
  if (!el || el.disabled) return;

  switch (el.dataset.act) {
    case "back":
      goBack();
      break;
    case "paper":
      setView("paper");
      break;
    case "mode":
      if (el.dataset.mode === "flip") {
        state.flipIndex = 0;
        state.flipBack = false;
        setView("flip");
      } else {
        state.qIndex = 0;
        state.selected = new Set();
        state.confirmed = false;
        setView("practice");
      }
      break;
    case "opt":
      toggleOpt(el.dataset.oid);
      break;
    case "confirm":
      confirmPractice();
      break;
    case "grid":
      openGrid();
      break;
    case "menu":
      openMenu();
      break;
    case "flip-show":
      state.flipBack = true;
      renderCurrent();
      renderSoftbar();
      break;
    case "flip-rate":
      rateFlip(el.dataset.rate);
      break;
  }
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeModal();
    return;
  }
  if (e.key === "Enter" && $("#overlay").hidden && state.view === "practice") {
    if (e.target instanceof HTMLButtonElement) return;
    confirmPractice();
  }
});

/* ---------- 音乐播放器（Frigo 口径，单一 audio 挂根节点） ---------- */
const musicState = {
  tracks: [],
  index: 0,
  lyrics: [],
  audio: null,
  lyricCache: new Map(),
};

function musicUrl(name) {
  return `/music/${encodeURIComponent(name)}`;
}

function parseLrc(text) {
  const entries = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\](.*)$/.exec(raw.trim());
    if (!m) continue;
    const time = Number(m[1]) * 60 + Number(m[2]);
    const line = m[3].trim();
    if (!line) continue;
    const last = entries[entries.length - 1];
    if (last && Math.abs(last.time - time) < 0.01) {
      if (!last.translation) last.translation = line;
    } else {
      entries.push({ time, original: line, translation: "" });
    }
  }
  return entries;
}

function currentTrack() {
  return musicState.tracks[musicState.index] || null;
}

function updateMusicUI() {
  const track = currentTrack();
  if (!track) return;
  const audio = musicState.audio;
  const current = audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
  const duration =
    audio && Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Number(track.duration) || 0;
  const isPlaying = audio ? !audio.paused && !audio.ended : false;

  const playBtn = $("#musicPlay");
  if (playBtn) {
    playBtn.setAttribute("aria-label", isPlaying ? "暂停" : "播放");
    playBtn.innerHTML = `<svg class="ic"><use href="#${isPlaying ? "i-pause" : "i-play"}"></use></svg>`;
  }
  const range = $("#musicRange");
  if (range) {
    range.max = String(duration || 0);
    range.value = String(Math.min(current, duration || 0));
    range.style.setProperty("--music-progress", `${duration > 0 ? Math.min(100, (current / duration) * 100) : 0}%`);
  }

  const lines = musicState.lyrics;
  const original = $("#lyricOriginal");
  const translation = $("#lyricTranslation");
  if (lines.length) {
    let idx = 0;
    for (let i = 0; i < lines.length; i++) if (lines[i].time <= current + 0.15) idx = i;
    const entry = lines[idx];
    if (original) original.textContent = entry?.original || "";
    if (translation) {
      const hasTr = Boolean(entry?.translation);
      translation.hidden = !hasTr;
      translation.textContent = hasTr ? entry.translation : "";
    }
  }
}

async function loadTrack(index, autoplay = false) {
  const track = musicState.tracks[index];
  if (!track) return;
  const wasPlaying = musicState.audio ? !musicState.audio.paused : false;
  musicState.index = index;
  const audio = musicState.audio;
  if (audio) {
    audio.src = musicUrl(track.audio);
    audio.load();
  }
  musicState.lyrics = [];
  const cover = $("#musicCover");
  if (cover) {
    cover.src = musicUrl(track.cover);
    cover.alt = `${track.title} 封面`;
  }
  const title = $("#musicTitle");
  const artist = $("#musicArtist");
  if (title) title.textContent = track.title;
  if (artist) artist.textContent = track.artist;
  const prev = $("#musicPrev");
  const next = $("#musicNext");
  if (prev) prev.disabled = index <= 0;
  if (next) next.disabled = index >= musicState.tracks.length - 1;

  if (track.lrc) {
    if (!musicState.lyricCache.has(track.lrc)) {
      musicState.lyricCache.set(
        track.lrc,
        fetch(musicUrl(track.lrc), { cache: "no-cache" })
          .then((r) => (r.ok ? r.text() : ""))
          .then(parseLrc)
          .catch(() => []),
      );
    }
    musicState.lyrics = await musicState.lyricCache.get(track.lrc);
  }
  updateMusicUI();
  if (audio && (autoplay || wasPlaying)) audio.play().catch(() => {});
}

async function initMusic() {
  try {
    const res = await fetch("/music/music.json", { cache: "no-cache" });
    if (!res.ok) return;
    const data = await res.json();
    musicState.tracks = Array.isArray(data.tracks) ? data.tracks : [];
    if (!musicState.tracks.length) return;
    musicState.audio = new Audio();
    musicState.audio.preload = "metadata";
    musicState.audio.addEventListener("timeupdate", updateMusicUI);
    musicState.audio.addEventListener("loadedmetadata", updateMusicUI);
    musicState.audio.addEventListener("durationchange", updateMusicUI);
    musicState.audio.addEventListener("play", updateMusicUI);
    musicState.audio.addEventListener("pause", updateMusicUI);
    musicState.audio.addEventListener("ended", updateMusicUI);
    await loadTrack(0, false);
  } catch {
    // 资源不可用时保持静态文案，不影响小样其他部分。
  }
}

$("#musicPlay")?.addEventListener("click", () => {
  const audio = musicState.audio;
  if (!audio) return;
  if (audio.paused) audio.play().catch(() => {});
  else audio.pause();
});
$("#musicPrev")?.addEventListener("click", () => {
  if (musicState.index > 0) loadTrack(musicState.index - 1, true);
});
$("#musicNext")?.addEventListener("click", () => {
  if (musicState.index < musicState.tracks.length - 1) loadTrack(musicState.index + 1, true);
});
$("#musicRange")?.addEventListener("input", (e) => {
  const audio = musicState.audio;
  if (!audio) return;
  audio.currentTime = Number(e.target.value);
  updateMusicUI();
});
$("#musicLyricToggle")?.addEventListener("click", () => {
  const panel = $("#lyricsPanel");
  const btn = $("#musicLyricToggle");
  if (!panel || !btn) return;
  const open = panel.hidden;
  panel.hidden = !open;
  btn.setAttribute("aria-pressed", String(open));
  btn.classList.toggle("is-off", !open);
  if (open) {
    if (!musicState.lyrics.length) {
      const original = $("#lyricOriginal");
      if (original) original.textContent = "两个人的下雪天";
    }
    updateMusicUI();
  }
});

/* ---------- 初始化 ---------- */
initMusic();
setView("subjects");
