import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./icons";
import { lyricAt, parseLrc, type LyricLine } from "../lib/lyrics";

interface Track {
  title: string;
  artist: string;
  duration?: number;
  audio: string;
  cover: string;
  lrc?: string;
}

/** 单一 audio 挂在模块级：内部切页不会断播；刷新 / 新标签会重新开始，首次播放由用户点击触发。 */
const audio = new Audio();
audio.preload = "metadata";
let tracks: Track[] = [];
let lyrics: LyricLine[] = [];
let lyricKey = "";
let booted = false;
let showLyricGlobal = true;
let pendingSeek: number | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((fn) => fn());
const url = (name: string) => `/music/${encodeURIComponent(name)}`;

function loadTrack(index: number, autoplay = false) {
  const t = tracks[index];
  if (!t) return;
  audio.src = url(t.audio);
  pendingSeek = null;
  lyrics = [];
  lyricKey = t.lrc || "";
  if (t.lrc) {
    fetch(url(t.lrc), { cache: "no-cache" })
      .then((r) => (r.ok ? r.text() : ""))
      .then((txt) => {
        if (lyricKey === t.lrc) {
          lyrics = parseLrc(txt);
          emit();
        }
      })
      .catch(() => {});
  }
  if (autoplay) audio.play().catch(() => {});
  emit();
}

async function boot() {
  if (booted) return;
  booted = true;
  audio.addEventListener("timeupdate", emit);
  audio.addEventListener("loadedmetadata", () => {
    if (pendingSeek != null) {
      const max = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : pendingSeek;
      const t = Math.max(0, Math.min(max, pendingSeek));
      pendingSeek = null;
      try {
        audio.currentTime = t;
      } catch {
        /* ignore */
      }
    }
    emit();
  });
  audio.addEventListener("durationchange", emit);
  audio.addEventListener("seeked", emit);
  audio.addEventListener("play", emit);
  audio.addEventListener("pause", emit);
  audio.addEventListener("ended", emit);
  try {
    const res = await fetch("/music/music.json", { cache: "no-cache" });
    if (!res.ok) return;
    const data = await res.json();
    tracks = Array.isArray(data.tracks) ? data.tracks : [];
    if (tracks[0]) loadTrack(0, false);
    emit();
  } catch {
    /* 资源不可用时保持静态，不影响页面其他部分 */
  }
}

function snap() {
  const index = Math.max(0, tracks.findIndex((t) => audio.src.endsWith(encodeURIComponent(t.audio))));
  const track = tracks[index] ?? null;
  const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : track?.duration ?? 0;
  const current = pendingSeek ?? (Number.isFinite(audio.currentTime) ? audio.currentTime : 0);
  const entry = lyricAt(lyrics, current);
  return {
    track,
    index,
    total: tracks.length,
    playing: !audio.paused && !audio.ended,
    duration,
    current,
    original: entry?.original ?? "",
    translation: entry?.translation ?? "",
  };
}

/**
 * v6.4 音乐播放器：
 * - rail：桌面左栏底部小卡（封面/歌名/歌手/上下一曲/播放/进度/词/歌词单行）
 * - mobile 展开态：品牌行下方独立深蓝播放条（不变）
 * - mobile 收起态：整体嵌入品牌行右侧（封面/歌名/播放/展开 + 一行歌词），由 App 控制
 */
export function MusicPlayer(props: {
  variant: "rail" | "mobile";
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const [, force] = useState(0);
  const collapsed = props.variant === "mobile" && !!props.collapsed;
  const titleBoxRef = useRef<HTMLSpanElement>(null);
  const titleTextRef = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [marquee, setMarquee] = useState<{ on: boolean; shift: number; dur: number }>({
    on: false,
    shift: 0,
    dur: 0,
  });
  useEffect(() => {
    void boot();
    const fn = () => force((n) => n + 1);
    subs.add(fn);
    return () => {
      subs.delete(fn);
    };
  }, []);
  const s = snap();
  useEffect(() => {
    if (!collapsed) {
      setMarquee((prev) => (prev.on ? { on: false, shift: 0, dur: 0 } : prev));
      return;
    }
    const measure = () => {
      const card = cardRef.current;
      const box = titleBoxRef.current;
      const text = titleTextRef.current;
      if (!card || !box || !text) return;
      // 窄屏上收起卡按品牌行实际右缘收缩，始终留出至少几像素间隙
      const topbar = card.closest(".topbar");
      const brand = topbar?.querySelector(".m-brand");
      const topRight = topbar ? topbar.getBoundingClientRect().right : window.innerWidth;
      const brandRight = brand ? brand.getBoundingClientRect().right : 0;
      const avail = topRight - 8 - 4 - brandRight;
      card.style.width = `${Math.min(200, Math.max(100, Math.ceil(avail)))}px`;
      const overflow = text.scrollWidth - box.clientWidth;
      // 只要有字符被截断就滚动
      const on = overflow > 1;
      const shift = on ? Math.ceil(overflow) : 0;
      const dur = on ? Math.min(9, Math.max(3.2, 1.4 + shift / 12)) : 0;
      setMarquee((prev) =>
        prev.on === on && prev.shift === shift && Math.abs(prev.dur - dur) < 0.05 ? prev : { on, shift, dur },
      );
    };
    measure();
    const raf = window.requestAnimationFrame(measure);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && cardRef.current) ro.observe(cardRef.current);
    const topbar = cardRef.current?.closest(".topbar");
    if (ro && topbar) ro.observe(topbar);
    window.addEventListener("resize", measure);
    let alive = true;
    document.fonts?.ready
      .then(() => {
        if (alive) measure();
      })
      .catch(() => {});
    const timer = window.setTimeout(measure, 320);
    return () => {
      alive = false;
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
      window.clearTimeout(timer);
    };
  }, [collapsed, s.track?.title]);
  if (!s.track) return null;
  const pct = s.duration > 0 ? Math.min(100, (s.current / s.duration) * 100) : 0;
  const togglePlay = () => (s.playing ? audio.pause() : audio.play().catch(() => {}));
  const toggleLyric = () => {
    showLyricGlobal = !showLyricGlobal;
    emit();
  };
  const seek = (v: number) => {
    if (!Number.isFinite(v)) return;
    const max =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : Number(s.track.duration) || 0;
    const target = Math.max(0, Math.min(max, v));
    if (audio.readyState < 1) {
      pendingSeek = target;
      emit();
      return;
    }
    try {
      audio.currentTime = target;
    } catch {
      pendingSeek = target;
    }
    // 立即刷新 UI，避免暂停状态 / 拖动过程中被旧 currentTime 拉回
    emit();
  };

  if (props.variant === "rail") {
    return (
      <div class="player-rail" aria-label="音乐播放器">
        <div class="pr-top">
          <img class="pr-cover" src={url(s.track.cover)} alt={`${s.track.title} 封面`} />
          <div class="pr-meta">
            <div class="pr-title">{s.track.title}</div>
            <div class="pr-artist">{s.track.artist}</div>
          </div>
          <div class="pr-ctl">
            <button
              type="button"
              class="pr-btn pr-play"
              aria-label={s.playing ? "暂停" : "播放"}
              onClick={togglePlay}
            >
              <Icon name={s.playing ? "pause" : "play"} />
            </button>
          </div>
        </div>
        <div class="pr-mid">
          <button
            type="button"
            class="pr-btn"
            aria-label="上一曲"
            disabled={s.index <= 0}
            onClick={() => loadTrack(s.index - 1, true)}
          >
            <Icon name="prev" />
          </button>
          <input
            class="pr-range"
            type="range"
            min="0"
            max={s.duration || 0}
            step="0.1"
            value={Math.min(s.current, s.duration || 0)}
            style={{ "--p": `${pct}%` }}
            aria-label="播放进度"
            onInput={(e) => seek(Number((e.currentTarget as HTMLInputElement).value))}
            onChange={(e) => seek(Number((e.currentTarget as HTMLInputElement).value))}
          />
          <button
            type="button"
            class="pr-btn"
            aria-label="下一曲"
            disabled={s.index >= s.total - 1}
            onClick={() => loadTrack(s.index + 1, true)}
          >
            <Icon name="next" />
          </button>
        </div>
        <div class="pr-foot">
          <div class="pr-lyric" hidden={!showLyricGlobal}>
            <span class="pr-orig">{s.original}</span>
            {s.translation ? <span class="pr-trans">{s.translation}</span> : null}
          </div>
          <button
            type="button"
            class={`pr-lyr${showLyricGlobal ? "" : " is-off"}`}
            aria-label="歌词"
            aria-pressed={showLyricGlobal}
            onClick={toggleLyric}
          >
            词
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {collapsed ? (
        <div class="mm-collapsed" ref={cardRef} aria-label="音乐播放器（收起）">
          <div class="mmc-row">
            <img class="mm-cover" src={url(s.track.cover)} alt={`${s.track.title} 封面`} />
            <span class={`mmc-title${marquee.on ? " is-scrolling" : ""}`} ref={titleBoxRef} title={s.track.title}>
              <span
                class="mmc-title-text"
                ref={titleTextRef}
                style={
                  marquee.on
                    ? ({ "--mmc-shift": `-${marquee.shift}px`, "--mmc-dur": `${marquee.dur}s` } as Record<string, string>)
                    : undefined
                }
              >
                {s.track.title}
              </span>
            </span>
            <button
              type="button"
              class="mm-btn mm-play"
              aria-label={s.playing ? "暂停" : "播放"}
              onClick={togglePlay}
            >
              <Icon name={s.playing ? "pause" : "play"} />
            </button>
            <button
              type="button"
              class="mm-btn mm-toggle"
              aria-label="展开播放器"
              aria-expanded={false}
              onClick={() => props.onToggleCollapse?.()}
            >
              展开
            </button>
          </div>
          {showLyricGlobal ? (
            <div class="mmc-lyric">{s.original}</div>
          ) : null}
        </div>
      ) : null}

      <div class={`music-mobile${collapsed ? " is-hidden" : ""}`} aria-label="音乐播放器" hidden={collapsed}>
        <div class="mm-top">
          <img class="mm-cover" src={url(s.track.cover)} alt={`${s.track.title} 封面`} />
          <div class="mm-meta">
            <div class="mm-title">{s.track.title}</div>
            <div class="mm-artist">{s.track.artist}</div>
          </div>
          <div class="mm-ctl">
            <button
              type="button"
              class="mm-btn mm-step"
              aria-label="上一曲"
              disabled={s.index <= 0}
              onClick={() => loadTrack(s.index - 1, true)}
            >
              <Icon name="prev" />
            </button>
            <button
              type="button"
              class="mm-btn mm-play"
              aria-label={s.playing ? "暂停" : "播放"}
              onClick={togglePlay}
            >
              <Icon name={s.playing ? "pause" : "play"} />
            </button>
            <button
              type="button"
              class="mm-btn mm-step"
              aria-label="下一曲"
              disabled={s.index >= s.total - 1}
              onClick={() => loadTrack(s.index + 1, true)}
            >
              <Icon name="next" />
            </button>
            <button
              type="button"
              class={`mm-lyr${showLyricGlobal ? "" : " is-off"}`}
              aria-label="歌词"
              aria-pressed={showLyricGlobal}
              onClick={toggleLyric}
            >
              词
            </button>
            <button
              type="button"
              class="mm-btn mm-toggle"
              aria-label="收起播放器"
              aria-expanded={!collapsed}
              onClick={() => props.onToggleCollapse?.()}
            >
              收起
            </button>
          </div>
        </div>
        <div class={`mm-row2${showLyricGlobal ? "" : " is-off"}`}>
          <div class="mm-progress">
            <input
              class="mm-range"
              type="range"
              min="0"
              max={s.duration || 0}
              step="0.1"
              value={Math.min(s.current, s.duration || 0)}
              style={{ "--p": `${pct}%` }}
              aria-label="播放进度"
              onInput={(e) => seek(Number((e.currentTarget as HTMLInputElement).value))}
            onChange={(e) => seek(Number((e.currentTarget as HTMLInputElement).value))}
            />
          </div>
          {showLyricGlobal ? (
            <div class="mm-lyrics">
              <span class="mm-orig">{s.original}</span>
              {s.translation ? <span class="mm-trans">{s.translation}</span> : null}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
