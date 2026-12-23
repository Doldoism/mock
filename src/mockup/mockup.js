import "@fontsource-variable/noto-sans-sc";
import "./mockup.css";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ---------- 状态栏时间 ---------- */
function updateClock() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const el = $("#topClock");
  if (el) el.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}
updateClock();
setInterval(updateClock, 15000);

/* ---------- 视图切换 ---------- */
const PAGE_NAMES = {
  subjects: "学科",
  paper: "试卷",
  practice: "做题",
  flip: "翻卡速刷",
  wrongbook: "错题本",
  stats: "统计",
  settings: "设置",
};

let currentView = "subjects";

function setView(name) {
  currentView = name;
  $$(".view").forEach((v) => v.classList.toggle("is-active", v.dataset.view === name));
  const page = $("#statusPage");
  if (page) page.textContent = PAGE_NAMES[name] || "";
  $$(".nav-item").forEach((k) => k.classList.toggle("is-active", k.dataset.nav === name));
  const menu = $("#mobileMenu");
  if (menu) menu.hidden = true;
  const body = $(".view.is-active .win-body");
  if (body) body.scrollTop = 0;
  updateSoftkeys();
}

function goBack() {
  if (currentView === "paper") setView("subjects");
  else if (currentView === "practice" || currentView === "flip") setView("paper");
  else if (["wrongbook", "stats", "settings"].includes(currentView)) setView("subjects");
}

document.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  const goto = target.closest("[data-goto]");
  if (goto) {
    setView(goto.dataset.goto);
    return;
  }
  const nav = target.closest("[data-nav]");
  if (nav) {
    setView(nav.dataset.nav);
    return;
  }
  const back = target.closest("[data-back]");
  if (back) goBack();
});

/* ---------- 手机菜单 ---------- */
const mobileMenu = $("#mobileMenu");
$("#mobileMenuBtn")?.addEventListener("click", () => {
  if (mobileMenu) mobileMenu.hidden = false;
});
$("#mobileMenuClose")?.addEventListener("click", () => {
  if (mobileMenu) mobileMenu.hidden = true;
});

/* ---------- 手机软键 ---------- */
const skLeft = $("#skLeft");
const skCenter = $("#skCenter");
const skRight = $("#skRight");

function setKey(btn, label, handler, { disabled = false, hidden = false, primary = false } = {}) {
  if (!btn) return;
  btn.classList.toggle("is-ghost", hidden);
  btn.classList.toggle("is-primary", primary && !hidden);
  btn.textContent = hidden ? "" : label;
  btn.disabled = disabled || hidden;
  btn.onclick = hidden ? null : handler;
}

function updateSoftkeys() {
  const openMenu = () => {
    if (mobileMenu) mobileMenu.hidden = false;
  };
  if (currentView === "subjects") {
    setKey(skLeft, "菜单", openMenu);
    setKey(skCenter, "错题本", () => setView("wrongbook"));
    setKey(skRight, "继续做题", () => setView("practice"), { primary: true });
  } else if (currentView === "paper") {
    setKey(skLeft, "返回", goBack);
    setKey(skCenter, "翻卡速刷", () => setView("flip"));
    setKey(skRight, "开始练习", () => setView("practice"), { primary: true });
  } else if (currentView === "practice") {
    setKey(skLeft, "退出", () => setView("paper"));
    setKey(skCenter, "答题卡", openAnswerCard);
    if (practiceState.confirmed) {
      setKey(skRight, "下一题", resetPractice, { primary: true });
    } else {
      setKey(skRight, "确认答案", confirmPractice, { disabled: !practiceState.selected, primary: true });
    }
  } else if (currentView === "flip") {
    if (!flipState.flipped) {
      setKey(skLeft, "退出", () => setView("paper"));
      setKey(skCenter, "显示答案", showFlipAnswer, { primary: true });
      setKey(skRight, "", null, { hidden: true });
    } else {
      setKey(skLeft, "不会", () => rateFlip("left"));
      setKey(skCenter, "", null, { hidden: true });
      setKey(skRight, "会", () => rateFlip("right"), { primary: true });
    }
  } else {
    setKey(skLeft, "返回", goBack);
    setKey(skCenter, "", null, { hidden: true });
    setKey(skRight, "菜单", openMenu);
  }
}

/* ---------- 弹窗 ---------- */
const dialogOverlay = $("#dialogOverlay");
const dialogTitle = $("#dialogTitle");
const dialogBody = $("#dialogBody");
const dialogFoot = $("#dialogFoot");

function openDialog(title, html, showFoot = true) {
  if (!dialogOverlay) return;
  dialogTitle.textContent = title;
  dialogBody.innerHTML = html;
  dialogFoot.hidden = !showFoot;
  dialogOverlay.hidden = false;
}

function closeDialog() {
  if (dialogOverlay) dialogOverlay.hidden = true;
}

$("#dialogClose")?.addEventListener("click", closeDialog);
$("#dialogOk")?.addEventListener("click", closeDialog);
dialogOverlay?.addEventListener("click", (e) => {
  if (e.target === dialogOverlay) closeDialog();
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (dialogOverlay && !dialogOverlay.hidden) closeDialog();
    else if (mobileMenu && !mobileMenu.hidden) mobileMenu.hidden = true;
  }
});

function openAnswerCard() {
  const cells = [];
  for (let i = 0; i < 15; i++) {
    let cls = "is-todo";
    if (i < 2) cls = "is-correct";
    else if (i === 2) cls = "is-current";
    else if (i === 3) cls = "is-wrong";
    else if (i === 4) cls = "is-corrected";
    cells.push(`<span class="answer-key ${cls}">${String(i + 1).padStart(2, "0")}</span>`);
  }
  openDialog(
    "答题卡",
    `<div class="answer-grid">${cells.join("")}</div>
     <p class="dialog-note">刷题时这里只查看进度，不能跳题；本轮结束后可用于复盘。</p>`,
  );
}
$("#openAnswerCard")?.addEventListener("click", openAnswerCard);

/* ---------- 做题 ---------- */
const practiceState = { selected: null, confirmed: false };
const optionsEl = $("#practiceOptions");
const practiceConfirm = $("#practiceConfirm");
const sideEmpty = $("#sideEmpty");
const practiceExplain = $("#practiceExplain");
const verdictEl = $("#verdict");
const retestTag = $("#retestTag");

$$(".opt", optionsEl).forEach((btn) => {
  btn.addEventListener("click", () => {
    if (practiceState.confirmed) return;
    practiceState.selected = btn.dataset.opt;
    $$(".opt", optionsEl).forEach((b) => b.classList.remove("is-selected"));
    btn.classList.add("is-selected");
    practiceConfirm.disabled = false;
    updateSoftkeys();
  });
});

practiceConfirm?.addEventListener("click", () => {
  if (practiceState.confirmed) {
    resetPractice();
    return;
  }
  confirmPractice();
});

function confirmPractice() {
  if (practiceState.confirmed || !practiceState.selected) return;
  practiceState.confirmed = true;
  const correctBtn = $(".opt[data-correct='true']", optionsEl);
  const selectedBtn = $(`.opt[data-opt='${practiceState.selected}']`, optionsEl);
  const correct = selectedBtn === correctBtn;
  $$(".opt", optionsEl).forEach((b) => {
    b.disabled = true;
    const mark = $(".opt-mark", b);
    if (b === correctBtn) {
      b.classList.add("is-correct");
      if (mark) mark.textContent = "✓";
    }
    if (b === selectedBtn && !correct) {
      b.classList.add("is-wrong");
      if (mark) mark.textContent = "×";
    }
  });
  if (sideEmpty) sideEmpty.hidden = true;
  if (practiceExplain) practiceExplain.hidden = false;
  if (verdictEl) {
    verdictEl.textContent = correct ? "回答正确" : "回答错误";
    verdictEl.classList.toggle("is-wrong", !correct);
  }
  if (retestTag) retestTag.hidden = correct;
  practiceConfirm.textContent = "下一题";
  updateSoftkeys();
}

function resetPractice() {
  practiceState.selected = null;
  practiceState.confirmed = false;
  $$(".opt", optionsEl).forEach((b) => {
    b.disabled = false;
    b.classList.remove("is-selected", "is-correct", "is-wrong");
    const mark = $(".opt-mark", b);
    if (mark) mark.textContent = "";
  });
  if (sideEmpty) sideEmpty.hidden = false;
  if (practiceExplain) practiceExplain.hidden = true;
  if (retestTag) retestTag.hidden = true;
  practiceConfirm.textContent = "确认答案";
  practiceConfirm.disabled = true;
  updateSoftkeys();
}

/* ---------- 翻卡速刷 ---------- */
const flipCards = [
  {
    type: "单选题",
    stem: "（）是近代以来中国人民的共同梦想，是中国共产党矢志不渝的奋斗目标。",
    options: [
      { key: "A", text: "推动中国与世界携手并进" },
      { key: "B", text: "实现中华民族伟大复兴" },
      { key: "C", text: "科技、教育、人才同步发展" },
      { key: "D", text: "跨越中等收入陷阱" },
    ],
    answer: "B",
    position: "定位：导论 > 一、习近平新时代中国特色社会主义思想创立的时代背景 > 第3段。",
    detail: "原文指出：“实现中华民族伟大复兴是近代以来中国人民的共同梦想，是中国共产党矢志不渝的奋斗目标。”因此应选「实现中华民族伟大复兴」。",
  },
  {
    type: "单选题",
    stem: "（）是习近平新时代中国特色社会主义思想的主体内容，集中体现了这一思想体系的主要观点和基本精神。",
    options: [
      { key: "A", text: "“十四个坚持”" },
      { key: "B", text: "“十三个方面”" },
      { key: "C", text: "“十个明确”" },
      { key: "D", text: "“六个必须坚持”" },
    ],
    answer: "C",
    position: "定位：导论 > 三、习近平新时代中国特色社会主义思想是完整的科学体系 > 第3段。",
    detail: "原文指出：“‘十个明确’是习近平新时代中国特色社会主义思想的主体内容，集中体现了这一思想体系的主要观点和基本精神，构成了这一思想体系的四梁八柱，发挥着统摄作用。”因此应选「“十个明确”」。",
  },
];
const flipState = { index: 0, count: 3, flipped: false, leaving: false };
const flipCard = $("#flipCard");
const flipFront = $("#flipFront");
const flipBack = $("#flipBack");
const flipCounter = $("#flipCounter");
const flipShow = $("#flipShow");
const flipRate = $("#flipRate");

function renderFlipCard() {
  const card = flipCards[flipState.index];
  flipFront.innerHTML = `
    <div class="flip-card-top"><span class="flip-type">${card.type}</span><span>${flipState.count} / 20</span></div>
    <h2 class="flip-stem">${card.stem}</h2>
    <ol class="flip-options">
      ${card.options.map((o) => `<li><span class="opt-key">${o.key}</span><span>${o.text}</span></li>`).join("")}
    </ol>`;
  const ans = card.options.find((o) => o.key === card.answer);
  flipBack.innerHTML = `
    <div class="flip-card-top"><span class="flip-type">${card.type}</span><span>${flipState.count} / 20</span></div>
    <h2 class="flip-stem">${card.stem}</h2>
    <div class="flip-answer-box">
      <h3>正确答案</h3>
      <p>${ans.key}. ${ans.text}</p>
    </div>
    <div class="explain-box">
      <h3>解析</h3>
      <p class="explain-source">${card.position}</p>
      <p class="explain-detail-text">${card.detail}</p>
    </div>`;
  flipCounter.textContent = `${flipState.count} / 20`;
  flipCard.classList.remove("is-flipped", "is-leaving-left", "is-leaving-right", "is-entering");
  void flipCard.offsetWidth;
  flipCard.classList.add("is-entering");
  flipState.flipped = false;
  flipState.leaving = false;
  if (flipShow) flipShow.hidden = false;
  if (flipRate) flipRate.hidden = true;
  updateSoftkeys();
}

function showFlipAnswer() {
  if (flipState.flipped || flipState.leaving) return;
  flipState.flipped = true;
  flipCard.classList.add("is-flipped");
  if (flipShow) flipShow.hidden = true;
  if (flipRate) flipRate.hidden = false;
  updateSoftkeys();
}

function rateFlip(direction) {
  if (!flipState.flipped || flipState.leaving) return;
  flipState.leaving = true;
  flipCard.classList.add(direction === "left" ? "is-leaving-left" : "is-leaving-right");
  window.setTimeout(() => {
    flipState.index = (flipState.index + 1) % flipCards.length;
    flipState.count = flipState.count >= 20 ? 1 : flipState.count + 1;
    renderFlipCard();
  }, 240);
}

flipShow?.addEventListener("click", showFlipAnswer);
$("#flipNo")?.addEventListener("click", () => rateFlip("left"));
$("#flipYes")?.addEventListener("click", () => rateFlip("right"));

/* ---------- 音乐播放器 ---------- */
const musicState = {
  tracks: [],
  index: 0,
  lyrics: [],
  audio: null,
  lyricCache: new Map(),
  ready: false,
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
    playBtn.innerHTML = `<svg><use href="#${isPlaying ? "i-pause" : "i-play"}" /></svg>`;
  }
  const range = $("#musicRange");
  if (range) {
    range.max = String(duration || 0);
    range.value = String(Math.min(current, duration || 0));
    range.style.setProperty("--progress", `${duration > 0 ? Math.min(100, (current / duration) * 100) : 0}%`);
  }
  const cur = $("#musicCurrent");
  const total = $("#musicTotal");
  if (cur) cur.textContent = formatTime(current);
  if (total) total.textContent = formatTime(duration);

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
    musicState.ready = true;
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
  if (open) {
    if (!musicState.lyrics.length) {
      const original = $("#lyricOriginal");
      if (original) original.textContent = "暂无歌词";
    }
    updateMusicUI();
  }
});

/* ---------- 初始化 ---------- */
renderFlipCard();
initMusic();
setView("subjects");
