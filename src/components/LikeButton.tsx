import { useEffect, useRef, useState } from "preact/hooks";

type Variant = "rail" | "menu";

type LocalLike = { id: string; token: string; name: string; likedAt: number };

type LikeState = {
  liked: boolean;
  id: string;
  token: string;
  name: string;
  count: number | null;
  loaded: boolean;
};

const STORAGE_KEY = "mock:like:v1";
const ANIMATION_MS = 560;
const POP_DELAY_MS = 60;
const HEART_PATH =
  "M16 28.4 C8.7 23.5 3.2 18.1 3.2 11.9 C3.2 7.4 6.7 4.1 10.9 4.1 C13.4 4.1 15.3 5.3 16 7 C16.7 5.3 18.6 4.1 21.1 4.1 C25.3 4.1 28.8 7.4 28.8 11.9 C28.8 18.1 23.3 23.5 16 28.4 Z";

function readLocal(): Pick<LikeState, "liked" | "id" | "token" | "name"> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { liked: false, id: "", token: "", name: "" };
    const parsed = JSON.parse(raw) as Partial<LocalLike>;
    if (parsed && typeof parsed.id === "string" && typeof parsed.token === "string" && parsed.id && parsed.token) {
      return { liked: true, id: parsed.id, token: parsed.token, name: typeof parsed.name === "string" ? parsed.name : "" };
    }
  } catch {
    // 忽略损坏或不可用的本机存储
  }
  return { liked: false, id: "", token: "", name: "" };
}

function writeLocal(value: LocalLike) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // 忽略存储写入失败
  }
}

let likeState: LikeState = { ...readLocal(), count: null, loaded: false };
const listeners = new Set<() => void>();
let loadPromise: Promise<void> | null = null;

function emit(patch: Partial<LikeState>) {
  likeState = { ...likeState, ...patch };
  listeners.forEach((fn) => fn());
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || typeof data !== "object") throw new Error("bad_response");
  return data as Record<string, unknown>;
}

function loadCount() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      const res = await fetch("/api/likes", { headers: { Accept: "application/json" }, cache: "no-store" });
      const data = await readJson(res);
      if (typeof data.count !== "number") throw new Error("bad_count");
      emit({ count: data.count, loaded: true });
    } catch {
      emit({ loaded: true });
    }
  })();
  return loadPromise;
}

function useLikeState() {
  const [, force] = useState(0);
  useEffect(() => {
    const onChange = () => force((n) => n + 1);
    listeners.add(onChange);
    void loadCount();
    return () => {
      listeners.delete(onChange);
    };
  }, []);
  return likeState;
}

type PopPos = { left: number; width: number; below: boolean; top?: number; bottom?: number; arrowLeft: number };

function formatCount(n: number) {
  return n.toLocaleString("zh-CN");
}

function LikeHeart(props: { variant: Variant; liked: boolean; burst: boolean }) {
  const gradId = `like-grad-${props.variant}`;
  return (
    <span
      class={`like-heart${props.liked ? " is-liked" : ""}${props.burst ? " is-burst" : ""}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32">
        <defs>
          <linearGradient id={gradId} x1="0.12" y1="0" x2="0.82" y2="1">
            <stop offset="0" stop-color="#ffb8a2" />
            <stop offset=".4" stop-color="#f58364" />
            <stop offset=".76" stop-color="#ef6a4c" />
            <stop offset="1" stop-color="#c94e32" />
          </linearGradient>
        </defs>
        <path class="lh-base" d={HEART_PATH} />
        <g class="lh-lit">
          <path class="lh-fill" d={HEART_PATH} fill={`url(#${gradId})`} />
          <path class="lh-shine" d="M8.1 11.4 C8.8 8.3 11.2 6.4 14.1 6.2" />
          <circle class="lh-dot" cx="10.4" cy="9.1" r="0.9" />
        </g>
      </svg>
      <span class="like-ring" />
      <i class="like-spark s1" />
      <i class="like-spark s2" />
      <i class="like-spark s3" />
      <i class="like-spark s4" />
    </span>
  );
}

export function LikeButton(props: { variant: Variant; onToast?: (msg: string) => void }) {
  const state = useLikeState();
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(false);
  const [popOpen, setPopOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pos, setPos] = useState<PopPos | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const aliveRef = useRef(true);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      timersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  function computePos() {
    const btn = btnRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const width = Math.min(300, Math.max(240, window.innerWidth - 20));
    const safeWidth = Math.min(width, window.innerWidth - 20);
    let left = r.left;
    left = Math.max(10, Math.min(window.innerWidth - safeWidth - 10, left));
    const canAbove = r.top > 250;
    const arrowLeft = Math.max(20, Math.min(safeWidth - 20, r.left + r.width / 2 - left));
    setPos({
      left,
      width: safeWidth,
      below: !canAbove,
      top: canAbove ? undefined : Math.max(10, Math.min(window.innerHeight - 260, r.bottom + 10)),
      bottom: canAbove ? Math.max(10, window.innerHeight - r.top + 10) : undefined,
      arrowLeft,
    });
  }

  function openPop() {
    setFormName(state.name);
    setFormError("");
    computePos();
    setPopOpen(true);
  }

  function closePop(restoreFocus = true) {
    setPopOpen(false);
    setFormError("");
    if (restoreFocus && props.variant === "rail") {
      window.setTimeout(() => btnRef.current?.focus(), 0);
    }
  }

  useEffect(() => {
    if (!popOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closePop();
      }
    };
    const onReflow = () => computePos();
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onReflow);
    window.addEventListener("scroll", onReflow, true);
    if (window.matchMedia("(min-width: 901px)").matches) {
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onReflow);
      window.removeEventListener("scroll", onReflow, true);
    };
  }, [popOpen]);

  function scheduleBurstEnd() {
    const t = window.setTimeout(() => setBurst(false), 760);
    timersRef.current.push(t);
  }

  async function likeNow() {
    if (busy) return;
    const before = { liked: state.liked, count: state.count, id: state.id, token: state.token, name: state.name };
    const started = performance.now();
    setBusy(true);
    setBurst(true);
    emit({ liked: true, count: state.count !== null ? state.count + 1 : null });
    scheduleBurstEnd();
    try {
      const res = await fetch("/api/likes", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "like" }),
      });
      const data = await readJson(res);
      if (typeof data.count !== "number" || typeof data.id !== "string" || typeof data.token !== "string") {
        throw new Error("bad_response");
      }
      writeLocal({ id: data.id, token: data.token, name: "", likedAt: Date.now() });
      emit({ liked: true, id: data.id, token: data.token, name: "", count: data.count, loaded: true });
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const total = reduce ? 40 : ANIMATION_MS + POP_DELAY_MS;
      const wait = Math.max(0, total - (performance.now() - started));
      if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
      if (aliveRef.current) openPop();
    } catch {
      emit(before);
      props.onToast?.("点赞服务还没接通，稍后再试。");
    } finally {
      setBusy(false);
    }
  }

  function handleButton() {
    if (busy) return;
    if (state.liked) openPop();
    else void likeNow();
  }

  async function submitName(e: Event) {
    e.preventDefault();
    const name = formName.replace(/\s+/g, " ").trim();
    if (!name) return;
    if (!state.id || !state.token) {
      setFormError("没有找到这次点赞记录，刷新页面后再试。");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const res = await fetch("/api/likes", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "name", id: state.id, token: state.token, name }),
      });
      const data = await readJson(res);
      const savedName = typeof data.name === "string" && data.name ? data.name : name;
      writeLocal({ id: state.id, token: state.token, name: savedName, likedAt: Date.now() });
      emit({ name: savedName, count: typeof data.count === "number" ? data.count : state.count });
      setPopOpen(false);
      props.onToast?.(`谢谢，${savedName}！`);
    } catch {
      setFormError("称呼没保存成功，稍后再试试。");
    } finally {
      setSaving(false);
    }
  }

  const hasName = Boolean(state.name);
  const countText = state.count === null ? "" : formatCount(state.count);
  const popStyle = pos
    ? `left:${pos.left}px;width:${pos.width}px;${pos.below ? `top:${pos.top}px` : `bottom:${pos.bottom}px`};--arrow-left:${pos.arrowLeft}px;--like-origin-x:${pos.arrowLeft}px`
    : undefined;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        class={`like-btn like-btn-${props.variant}${state.liked ? " is-liked" : ""}${busy ? " is-busy" : ""}`}
        aria-pressed={state.liked}
        aria-expanded={popOpen}
        aria-label={
          state.liked
            ? `已赞${countText ? `，共 ${countText} 个赞` : ""}${state.name ? `，称呼 ${state.name}` : ""}`
            : "赞一下 Doldo mocks"
        }
        onClick={handleButton}
      >
        <LikeHeart variant={props.variant} liked={state.liked} burst={burst} />
        <span class="like-copy">
          <span class="like-label">{state.liked ? "已赞" : "赞一下"}</span>
          {countText ? <span class="like-count">{countText}</span> : null}
        </span>
      </button>

      {popOpen ? (
        <div class="like-pop-layer" onClick={(e) => e.target === e.currentTarget && closePop()}>
          <div
            ref={popRef}
            class={`like-pop${pos?.below ? " is-below" : ""}`}
            style={popStyle}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`like-pop-title-${props.variant}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" class="like-pop-close" aria-label="关闭" onClick={() => closePop()}>
              <span aria-hidden="true">×</span>
            </button>
            <p class="like-pop-kicker">
              <span class="like-pop-mark" aria-hidden="true">♥</span> 收到你的赞了
            </p>
            <h3 class="like-pop-title" id={`like-pop-title-${props.variant}`}>
              {hasName ? `谢谢你的赞，${state.name}！` : "你愿意留下你的称呼吗？"}
            </h3>
            <p class="like-pop-sub">
              {hasName
                ? "想换个称呼可以改一下；只会在后台看到，不会公开展示。"
                : "写个称呼，让这个赞有个名字；只会在后台看到，不会公开展示。"}
            </p>
            <form class="like-pop-form" onSubmit={submitName}>
              <input
                ref={inputRef}
                type="text"
                class="like-pop-input"
                value={formName}
                maxLength={24}
                placeholder="你的称呼"
                aria-label="你的称呼"
                autocomplete="nickname"
                onInput={(e) => setFormName((e.currentTarget as HTMLInputElement).value)}
              />
              <div class="like-pop-actions">
                <button type="button" class="like-pop-btn secondary" onClick={() => closePop()}>
                  {hasName ? "关闭" : "不了"}
                </button>
                <button type="submit" class="like-pop-btn primary" disabled={!formName.trim() || saving}>
                  {saving ? "保存中…" : hasName ? "保存称呼" : "留下称呼"}
                </button>
              </div>
              {formError ? <p class="like-pop-err" role="alert">{formError}</p> : null}
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
