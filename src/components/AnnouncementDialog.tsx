import { useEffect, useState } from "preact/hooks";
import { Icon } from "./icons";

const ANNOUNCE_VERSION = "6.5.2";
const DISMISS_KEY = "mock:announce:dismissed:v1";

function alreadyDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === ANNOUNCE_VERSION;
  } catch {
    return false;
  }
}

/** v6.5.2 更新公告：页面加载完成后延迟出现；勾选「本版本不再弹出」并关闭后记住。 */
export function AnnouncementDialog() {
  const [visible, setVisible] = useState(false);
  const [neverAgain, setNeverAgain] = useState(false);

  useEffect(() => {
    if (alreadyDismissed()) return;
    let timer = 0;
    let cancelled = false;
    const reveal = () => {
      timer = window.setTimeout(() => {
        if (!cancelled) setVisible(true);
      }, 420);
    };
    if (document.readyState === "complete") reveal();
    else window.addEventListener("load", reveal, { once: true });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("load", reveal);
    };
  }, []);

  function close() {
    if (neverAgain) {
      try {
        window.localStorage.setItem(DISMISS_KEY, ANNOUNCE_VERSION);
      } catch {
        /* 存储不可用时只在本次隐藏 */
      }
    }
    setVisible(false);
  }

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, neverAgain]);

  if (!visible) return null;

  return (
    <div
      class="overlay ann-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <span class="ann-confetti c1" aria-hidden="true" />
      <span class="ann-confetti c2" aria-hidden="true" />
      <span class="ann-confetti c3" aria-hidden="true" />
      <span class="ann-confetti c4" aria-hidden="true" />
      <span class="ann-confetti c5" aria-hidden="true" />
      <span class="ann-confetti c6" aria-hidden="true" />
      <span class="ann-confetti c7" aria-hidden="true" />
      <span class="ann-confetti c8" aria-hidden="true" />
      <span class="ann-confetti c9" aria-hidden="true" />
      <span class="ann-confetti c10" aria-hidden="true" />

      <div class="ann-modal" role="dialog" aria-modal="true" aria-labelledby="ann-title">
        <div class="ann-board">
          <div class="ann-cloth" aria-hidden="true" />

          <div class="ann-paper">
            <span class="ann-tape" aria-hidden="true" />
            <p class="ann-date">2026.12.31</p>
            <h2 id="ann-title" class="ann-title">
              更新公告
            </h2>
            <ul class="ann-list">
              <li>
                <strong>全卷预览</strong>：练习台新增入口，可按章节浏览本卷题目、答案与解析，字号可调。
              </li>
              <li>
                <strong>点赞按钮</strong>：可以点亮爱心，也可以顺手留下称呼。
              </li>
              <li>
                <strong>添加曲目</strong>：范晓萱 / IPIS《Happy New Year》已加入播放器。
              </li>
            </ul>
            <p class="ann-wish">
              Doldo在这里祝你<span>2027新年快乐</span>
            </p>
            <div class="ann-actions">
              <label class="ann-check">
                <input
                  type="checkbox"
                  checked={neverAgain}
                  onChange={(e) => setNeverAgain((e.currentTarget as HTMLInputElement).checked)}
                />
                <span class="ann-check-box" aria-hidden="true">
                  <Icon name="tick" />
                </span>
                <span>本版本不再弹出</span>
              </label>
              <button type="button" class="ann-done" onClick={close}>
                关闭
              </button>
            </div>
          </div>

          <svg class="ann-ticket" viewBox="0 0 280 98" aria-hidden="true">
            <defs>
              <mask id="annTicketHole">
                <rect width="280" height="98" fill="#ffffff" />
                <text
                  x="14"
                  y="68"
                  fill="#000000"
                  font-family="Bevan, Rockwell, Georgia, serif"
                  font-size="50"
                  font-weight="400"
                  letter-spacing="1"
                >
                  2027
                </text>
              </mask>
            </defs>
            <path
              d="M18 2 H262 A16 16 0 0 1 278 18 V80 A16 16 0 0 1 262 96 H7 A5 5 0 0 1 2 91 V18 A16 16 0 0 1 18 2 Z"
              fill="#fffdf8"
              stroke="#ef6a4c"
              stroke-width="3"
              mask="url(#annTicketHole)"
            />
            <text
              x="150"
              y="42"
              fill="#33497f"
              font-family="'Noto Sans SC Variable', 'Segoe UI', sans-serif"
              font-size="10.5"
              font-weight="800"
              letter-spacing="1.5"
            >
              HAPPY NEW YEAR
            </text>
            <text
              x="150"
              y="63"
              fill="#c94e32"
              font-family="'Noto Sans SC Variable', 'Segoe UI', sans-serif"
              font-size="12.5"
              font-weight="750"
            >
              v6.5.2 · 更新公告
            </text>
          </svg>

          <svg class="ann-popper" viewBox="0 0 120 120" aria-hidden="true">
            <g transform="rotate(6 60 60)">
              <path
                d="M22 100 L54 44 L94 80 Z"
                fill="#fffdf8"
                stroke="#c94e32"
                stroke-width="3"
                stroke-linejoin="round"
              />
              <path d="M44 78 L70 52" stroke="#ef6a4c" stroke-width="5" stroke-linecap="round" />
              <path d="M52 88 L80 60" stroke="#4e65a4" stroke-width="5" stroke-linecap="round" />
              <path d="M54 44 L94 80" stroke="#ef6a4c" stroke-width="4" stroke-linecap="round" />
              <path d="M70 30 C78 18 90 16 102 22" fill="none" stroke="#f5c65c" stroke-width="4" stroke-linecap="round" />
              <path d="M86 42 C98 38 108 44 112 54" fill="none" stroke="#4e65a4" stroke-width="4" stroke-linecap="round" />
              <circle cx="106" cy="30" r="5" fill="#ef6a4c" />
              <circle cx="62" cy="28" r="4.5" fill="#f5c65c" />
              <circle cx="96" cy="98" r="4" fill="#c3cee5" />
              <path
                d="M98 68 l3.2 6.8 7.3 1.1 -5.3 5.1 1.3 7.3 -6.5 -3.5 -6.5 3.5 1.3 -7.3 -5.3 -5.1 7.3 -1.1z"
                fill="#f5c65c"
                stroke="#b2751e"
                stroke-width="1.2"
              />
              <path
                d="M44 26 l2.4 5.1 5.5 .8 -4 3.8 1 5.5 -4.9 -2.6 -4.9 2.6 1 -5.5 -4 -3.8 5.5 -.8z"
                fill="#ef6a4c"
              />
              <circle cx="78" cy="12" r="2.6" fill="#4e65a4" />
              <circle cx="112" cy="70" r="2.6" fill="#f5c65c" />
            </g>
          </svg>

          <span class="ann-seal" aria-hidden="true">
            新年快乐
          </span>

          <img class="ann-figure" src="/announce-mascot.png" alt="" aria-hidden="true" />

          <button type="button" class="ann-close" aria-label="关闭公告" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
      </div>
    </div>
  );
}
