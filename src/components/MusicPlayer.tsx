import { useEffect, useState } from "preact/hooks";
import { Icon } from "./icons";

interface Track {
  title: string;
  artist: string;
  duration?: number;
  audio: string;
  cover: string;
  lrc?: string;
}
interface Lyric {
  time: number;
  original: string;
  translation: string;
}

/** 单一 audio 挂在模块级：内部切页不会断播；刷新 / 新标签会重新开始，首次播放由用户点击触发。 */
const audio = new Audio();
audio.preload = "metadata";
let tracks: Track[] = [];
let lyrics: Lyric[] = [];
let lyricKey = "";
let booted = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((fn) => fn());
const url = (name: string) => `/music/${encodeURIComponent(name)}`;

function parseLrc(text: string): Lyric[] {
  const out: Lyric[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\](.*)$/.exec(raw.trim());
    if (!m) continue;
    const line = m[3].trim();
    if (!line) continue;
    const time = Number(m[1]) * 60 + Number(m[2]);
    const last = out[out.length - 1];
    if (last && Math.abs(last.time - time) < 0.01) {
      if (!last.translation) last.translation = line;
    } else {
      out.push({ time, original: line, translation: "" });
    }
  }
  return out;
}

function loadTrack(index: number, autoplay = false) {
  const t = tracks[index];
  if (!t) return;
  audio.src = url(t.audio);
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
  audio.addEventListener("loadedmetadata", emit);
  audio.addEventListener("durationchange", emit);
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
  const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
  let entry: Lyric | undefined = lyrics[0];
  for (const l of lyrics) {
    if (l.time <= current + 0.15) entry = l;
    else break;
  }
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

/** v6 顶栏 Frigo 式迷你播放器：桌面右上角卡片，手机收进顶栏（封面 + 控制 + 歌词条）。 */
export function MusicPlayer() {
  const [, force] = useState(0);
  const [showLyric, setShowLyric] = useState(true);
  useEffect(() => {
    void boot();
    const fn = () => force((n) => n + 1);
    subs.add(fn);
    return () => {
      subs.delete(fn);
    };
  }, []);
  const s = snap();
  if (!s.track) return null;
  const pct = s.duration > 0 ? Math.min(100, (s.current / s.duration) * 100) : 0;
  const togglePlay = () => (s.playing ? audio.pause() : audio.play().catch(() => {}));
  const seek = (v: number) => {
    if (Number.isFinite(v)) audio.currentTime = v;
  };

  return (
    <div class="music" aria-label="音乐播放器">
      <div class="music-top">
        <img class="music-cover" src={url(s.track.cover)} alt={`${s.track.title} 封面`} />
        <div class="music-meta">
          <div class="music-title">{s.track.title}</div>
          <div class="music-artist">{s.track.artist}</div>
        </div>
        <div class="music-ctl">
          <button
            type="button"
            class="m-btn"
            aria-label="上一曲"
            disabled={s.index <= 0}
            onClick={() => loadTrack(s.index - 1, true)}
          >
            <Icon name="prev" />
          </button>
          <button type="button" class="m-btn m-play" aria-label={s.playing ? "暂停" : "播放"} onClick={togglePlay}>
            <Icon name={s.playing ? "pause" : "play"} />
          </button>
          <button
            type="button"
            class="m-btn"
            aria-label="下一曲"
            disabled={s.index >= s.total - 1}
            onClick={() => loadTrack(s.index + 1, true)}
          >
            <Icon name="next" />
          </button>
          <button
            type="button"
            class={`m-lyr${showLyric ? "" : " is-off"}`}
            aria-label="歌词"
            aria-pressed={showLyric}
            onClick={() => setShowLyric((v) => !v)}
          >
            词
          </button>
        </div>
      </div>
      <div class="music-progress">
        <input
          class="music-range"
          type="range"
          min="0"
          max={s.duration || 0}
          step="0.1"
          value={Math.min(s.current, s.duration || 0)}
          style={{ "--music-progress": `${pct}%` }}
          aria-label="播放进度"
          onInput={(e) => seek(Number((e.currentTarget as HTMLInputElement).value))}
        />
      </div>
      {showLyric ? (
        <div class="music-lyrics">
          <div class="lyric-original">{s.original || s.track.title}</div>
          <div class="lyric-translation" hidden={!s.translation}>
            {s.translation}
          </div>
        </div>
      ) : null}
    </div>
  );
}
