export type IconName =
  | "subjects"
  | "wrongbook"
  | "stats"
  | "settings"
  | "order"
  | "flip"
  | "shuffle"
  | "practice"
  | "exam"
  | "back"
  | "arrow"
  | "go"
  | "menu"
  | "grid"
  | "eye"
  | "cross"
  | "tick"
  | "check"
  | "play"
  | "pause"
  | "prev"
  | "next"
  | "close"
  | "chevronRight"
  | "chevronLeft"
  | "chevronDown"
  | "feedback";

const ICON_IDS: Record<IconName, string> = {
  subjects: "i-subjects",
  wrongbook: "i-wrongbook",
  stats: "i-stats",
  settings: "i-settings",
  order: "i-order",
  flip: "i-flip",
  shuffle: "i-shuffle",
  practice: "i-practice",
  exam: "i-exam",
  back: "i-back",
  arrow: "i-arrow",
  go: "i-go",
  menu: "i-menu",
  grid: "i-grid",
  eye: "i-eye",
  cross: "i-cross",
  tick: "i-tick",
  check: "i-check",
  play: "i-play",
  pause: "i-pause",
  prev: "i-prev",
  next: "i-next",
  close: "i-x",
  chevronRight: "i-chevron-right",
  chevronLeft: "i-chevron-left",
  chevronDown: "i-chevron-down",
  feedback: "i-feedback",
};

/** v6.1 图标：Nokia S60 出厂风格的 3D 高光物件 + 轻投影/倒影，全部 SVG 渐变手绘，无外部位图。 */
export function Icon(props: { name: IconName; size?: number; class?: string }) {
  const cls = `ic${props.class ? ` ${props.class}` : ""}`;
  const style = props.size ? { width: `${props.size}px`, height: `${props.size}px` } : undefined;
  return (
    <svg class={cls} style={style} aria-hidden="true">
      <use href={`#${ICON_IDS[props.name]}`} />
    </svg>
  );
}

/** 隐藏的 SVG sprite，挂在 App 根节点一次。 */
export function IconSprite() {
  return (
    <svg class="svg-sprite" aria-hidden="true" focusable="false">
      <defs>
        <filter id="ic-sh" x="-25%" y="-25%" width="150%" height="165%">
          <feDropShadow dx="0" dy="2.2" stdDeviation="1.5" flood-color="#172444" flood-opacity=".34" />
        </filter>
        <filter id="ic-sh-soft" x="-25%" y="-25%" width="150%" height="165%">
          <feDropShadow dx="0" dy="1.4" stdDeviation="1" flood-color="#172444" flood-opacity=".26" />
        </filter>
        <linearGradient id="ig-blue" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stop-color="#a9dcff" />
          <stop offset=".38" stop-color="#5b96e6" />
          <stop offset=".72" stop-color="#3d67b8" />
          <stop offset="1" stop-color="#243f86" />
        </linearGradient>
        <linearGradient id="ig-blue-deep" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stop-color="#6f9be2" />
          <stop offset=".42" stop-color="#3c5596" />
          <stop offset="1" stop-color="#1b2c59" />
        </linearGradient>
        <linearGradient id="ig-coral" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stop-color="#ffd0b6" />
          <stop offset=".36" stop-color="#f58364" />
          <stop offset=".72" stop-color="#e1583c" />
          <stop offset="1" stop-color="#a53420" />
        </linearGradient>
        <linearGradient id="ig-cream" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stop-color="#ffffff" />
          <stop offset=".5" stop-color="#fffaf0" />
          <stop offset="1" stop-color="#d9cdb8" />
        </linearGradient>
        <linearGradient id="ig-gold" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stop-color="#fff6cf" />
          <stop offset=".42" stop-color="#f5c65c" />
          <stop offset="1" stop-color="#b2751e" />
        </linearGradient>
        <linearGradient id="ig-steel" x1="0" y1="0" x2="0.45" y2="1">
          <stop offset="0" stop-color="#ffffff" />
          <stop offset=".38" stop-color="#d7e1ef" />
          <stop offset=".72" stop-color="#9aabc4" />
          <stop offset="1" stop-color="#5a6a86" />
        </linearGradient>
        <linearGradient id="ig-shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffffff" stop-opacity=".68" />
          <stop offset=".55" stop-color="#ffffff" stop-opacity=".14" />
          <stop offset="1" stop-color="#ffffff" stop-opacity="0" />
        </linearGradient>
        <radialGradient id="ig-shadow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#172444" stop-opacity=".34" />
          <stop offset=".7" stop-color="#172444" stop-opacity=".12" />
          <stop offset="1" stop-color="#172444" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="ig-iris" cx="38%" cy="32%" r="75%">
          <stop offset="0" stop-color="#a9dcff" />
          <stop offset=".45" stop-color="#4e65a4" />
          <stop offset="1" stop-color="#162449" />
        </radialGradient>

        {/* ---------- 导航 / 模式 / 功能图标（64 网格） ---------- */}
        <symbol id="i-subjects" viewBox="0 0 64 64">
          <ellipse cx="32" cy="57" rx="20" ry="4" fill="url(#ig-shadow)" />
          <g filter="url(#ic-sh)">
            <rect x="16" y="7" width="36" height="48" rx="6" fill="url(#ig-blue-deep)" />
            <rect x="20" y="10" width="28" height="41" rx="3" fill="url(#ig-cream)" />
            <path d="M25 18h18M25 24h18M25 30h13" fill="none" stroke="#8fa4cf" stroke-width="2.2" stroke-linecap="round" opacity=".75" />
            <rect x="11" y="9" width="36" height="47" rx="6" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="1.4" />
            <rect x="11" y="9" width="8" height="47" rx="4" fill="#243f86" opacity=".65" />
            <path d="M39 9h7v17l-3.5-3.2L39 26z" fill="url(#ig-coral)" stroke="#9e3a22" stroke-width="1" />
            <path d="M15 14c3-2.6 7-3.8 11-4.2" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity=".5" />
            <rect x="22" y="34" width="18" height="5" rx="2.5" fill="#4e65a4" opacity=".8" />
          </g>
        </symbol>

        <symbol id="i-wrongbook" viewBox="0 0 64 64">
          <ellipse cx="32" cy="57" rx="21" ry="4" fill="url(#ig-shadow)" />
          <g filter="url(#ic-sh)">
            <rect x="11" y="9" width="36" height="46" rx="6" fill="url(#ig-blue-deep)" stroke="#1a2e60" stroke-width="1.3" />
            <rect x="15" y="12" width="28" height="40" rx="3" fill="url(#ig-cream)" />
            <rect x="7" y="10" width="32" height="45" rx="5" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="1.4" />
            <rect x="7" y="10" width="7" height="45" rx="3.5" fill="#243f86" opacity=".6" />
            <path d="M11 15c2.4-2 5-3 8-3.4" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".5" />
            <path d="M18 22h15M18 28h11" fill="none" stroke="#fbf7ee" stroke-width="2.4" stroke-linecap="round" opacity=".8" />
            <circle cx="42" cy="41" r="12" fill="url(#ig-coral)" stroke="#9e3a22" stroke-width="1.5" />
            <ellipse cx="38.5" cy="36.5" rx="6" ry="3.2" fill="#ffffff" opacity=".28" />
            <path d="M37.8 36.8l8.4 8.4m0-8.4-8.4 8.4" fill="none" stroke="#fffdf8" stroke-width="3" stroke-linecap="round" />
          </g>
        </symbol>

        <symbol id="i-stats" viewBox="0 0 64 64">
          <ellipse cx="32" cy="56" rx="22" ry="4" fill="url(#ig-shadow)" />
          <g filter="url(#ic-sh)">
            <rect x="8" y="36" width="12" height="17" rx="2.5" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="1.2" />
            <path d="M8 38.5 11 35h12l-3 3.5z" fill="#c7e8ff" opacity=".85" />
            <rect x="26" y="26" width="12" height="27" rx="2.5" fill="url(#ig-coral)" stroke="#9e3a22" stroke-width="1.2" />
            <path d="M26 28.5 29 25h12l-3 3.5z" fill="#ffe0d0" opacity=".85" />
            <rect x="44" y="14" width="12" height="39" rx="2.5" fill="url(#ig-gold)" stroke="#8a5c16" stroke-width="1.2" />
            <path d="M44 16.5 47 13h12l-3 3.5z" fill="#fff7d6" opacity=".9" />
            <path d="M11 38v13M29 28v23M47 16v35" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity=".38" />
          </g>
        </symbol>

        <symbol id="i-settings" viewBox="0 0 64 64">
          <ellipse cx="32" cy="57" rx="19" ry="3.8" fill="url(#ig-shadow)" />
          <g filter="url(#ic-sh)">
            <g transform="rotate(-42 32 32)">
              <rect x="27.5" y="20" width="9" height="35" rx="4.5" fill="url(#ig-steel)" stroke="#52617c" stroke-width="1.3" />
              <path d="M22.5 13.5a10.5 10.5 0 1 1 19 0h-5.2a5.6 5.6 0 0 0-8.6 0z" fill="url(#ig-steel)" stroke="#52617c" stroke-width="1.3" stroke-linejoin="round" />
              <path d="M26.8 15.6a7.5 7.5 0 0 1 12.4-1.6" fill="none" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" opacity=".8" />
              <rect x="27.5" y="38" width="9" height="5.5" rx="1.6" fill="url(#ig-coral)" />
              <path d="M31 23v12" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity=".45" />
            </g>
          </g>
        </symbol>

        <symbol id="i-order" viewBox="0 0 64 64">
          <ellipse cx="32" cy="57" rx="19" ry="3.8" fill="url(#ig-shadow)" />
          <g filter="url(#ic-sh)">
            <rect x="14" y="8" width="36" height="47" rx="5" fill="url(#ig-cream)" stroke="#b8a98f" stroke-width="1.4" />
            <path d="M14 13a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v7H14z" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="1.2" />
            <path d="M18 12.5c3-1.8 6.5-2.4 10-2.6" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".5" />
            <circle cx="22" cy="28" r="2.8" fill="url(#ig-coral)" />
            <rect x="28" y="25.8" width="16" height="4.2" rx="2.1" fill="#4e65a4" />
            <circle cx="22" cy="38" r="2.8" fill="url(#ig-blue)" />
            <rect x="28" y="35.8" width="13" height="4.2" rx="2.1" fill="#4e65a4" />
            <circle cx="22" cy="48" r="2.8" fill="url(#ig-gold)" />
            <rect x="28" y="45.8" width="9" height="4.2" rx="2.1" fill="#4e65a4" opacity=".8" />
          </g>
        </symbol>

        <symbol id="i-flip" viewBox="0 0 64 64">
          <ellipse cx="32" cy="57" rx="20" ry="4" fill="url(#ig-shadow)" />
          <g filter="url(#ic-sh)">
            <g transform="rotate(9 32 32)">
              <rect x="20" y="10" width="29" height="39" rx="5" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="1.3" />
              <path d="M25 18h18M25 24h18M25 30h11" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" opacity=".5" />
            </g>
            <g transform="rotate(-6 32 32)">
              <rect x="14" y="13" width="31" height="40" rx="5" fill="url(#ig-coral)" stroke="#9e3a22" stroke-width="1.4" />
              <ellipse cx="22" cy="21" rx="4.2" ry="2.3" fill="#ffffff" opacity=".32" />
              <circle cx="22" cy="24" r="3" fill="#fffdf8" />
              <rect x="19" y="32" width="20" height="4" rx="2" fill="#fffdf8" />
              <rect x="19" y="39" width="13" height="4" rx="2" fill="#fffdf8" opacity=".72" />
            </g>
          </g>
        </symbol>

        <symbol id="i-shuffle" viewBox="0 0 64 64">
          <ellipse cx="32" cy="56" rx="20" ry="3.8" fill="url(#ig-shadow)" />
          <g filter="url(#ic-sh)" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 22h7c9 0 11 20 21 20h7" stroke="#243f86" stroke-width="7.2" />
            <path d="M10 22h7c9 0 11 20 21 20h7" stroke="url(#ig-blue)" stroke-width="5" />
            <path d="M10 42h7c9 0 11-20 21-20h7" stroke="#9e3a22" stroke-width="7.2" />
            <path d="M10 42h7c9 0 11-20 21-20h7" stroke="url(#ig-coral)" stroke-width="5" />
            <path d="m42 14 8 8-8 8" stroke="#1c3b79" stroke-width="7.2" />
            <path d="m42 14 8 8-8 8" stroke="url(#ig-blue)" stroke-width="5" />
            <path d="m42 34 8 8-8 8" stroke="#9e3a22" stroke-width="7.2" />
            <path d="m42 34 8 8-8 8" stroke="url(#ig-coral)" stroke-width="5" />
            <path d="M13 20.6h5M13 40.6h5" stroke="#ffffff" stroke-width="1.5" opacity=".55" />
          </g>
        </symbol>

        <symbol id="i-practice" viewBox="0 0 64 64">
          <ellipse cx="32" cy="57" rx="21" ry="4" fill="url(#ig-shadow)" />
          <g filter="url(#ic-sh)">
            <rect x="13" y="9" width="38" height="45" rx="6" fill="url(#ig-cream)" stroke="#b8a98f" stroke-width="1.4" />
            <path d="M14 15a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v6H14z" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="1.2" />
            <path d="M18 13c3-1.8 6.5-2.4 10-2.6" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".5" fill="none" />
            <path d="M21 29h20M21 36h15M21 43h11" stroke="#8fa4cf" stroke-width="2.4" stroke-linecap="round" opacity=".85" fill="none" />
            <circle cx="20.5" cy="19" r="2.5" fill="url(#ig-gold)" stroke="#8a5c16" stroke-width="1" />
            <g transform="rotate(38 43 38)">
              <rect x="40" y="24" width="7" height="24" rx="2.5" fill="url(#ig-coral)" stroke="#9e3a22" stroke-width="1.2" />
              <path d="M40 48l3.5 7 3.5-7z" fill="url(#ig-cream)" stroke="#9e3a22" stroke-width="1" />
              <path d="M42 26h3" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".5" />
            </g>
          </g>
        </symbol>

        <symbol id="i-exam" viewBox="0 0 64 64">
          <ellipse cx="32" cy="57" rx="21" ry="4" fill="url(#ig-shadow)" />
          <g filter="url(#ic-sh)">
            <rect x="12" y="8" width="38" height="47" rx="6" fill="url(#ig-cream)" stroke="#b8a98f" stroke-width="1.4" />
            <path d="M17 8h28a5 5 0 0 1 5 5v5H12v-5a5 5 0 0 1 5-5z" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="1.2" />
            <path d="M17 12c3-1.8 6.5-2.4 10-2.6" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".5" fill="none" />
            <path d="M19 27l4 4 7-8" stroke="#4e65a4" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M35 26h9M20 37h22M20 44h12" stroke="#8fa4cf" stroke-width="2.4" stroke-linecap="round" opacity=".85" fill="none" />
            <circle cx="46" cy="45" r="11.5" fill="url(#ig-coral)" stroke="#9e3a22" stroke-width="1.5" />
            <ellipse cx="42" cy="39" rx="5.5" ry="2.8" fill="#ffffff" opacity=".28" />
            <path d="M46 39v6.2l4.2 2.6" stroke="#fffdf8" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round" />
          </g>
        </symbol>

        <symbol id="i-back" viewBox="0 0 64 64">
          <g filter="url(#ic-sh-soft)">
            <path d="M30 13 10 32l20 19v-11h12.5c6.2 0 10.8 1.8 14.5 6-1.2-12.6-7.4-22-19.5-23H30z" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="2.2" stroke-linejoin="round" />
            <path d="M28 17.5 14 32l5 4.7c4.2-6.8 9.4-11.6 16-14.2h11c6.5.6 11.2 3.4 14.2 8.4-2.3-7.8-7.4-12.2-14.2-12.6H28z" fill="#ffffff" opacity=".32" />
          </g>
        </symbol>

        <symbol id="i-arrow" viewBox="0 0 64 64">
          <g filter="url(#ic-sh-soft)">
            <path d="M34 13l20 19-20 19V40H21.5c-6.2 0-10.8 1.8-14.5 6 1.2-12.6 7.4-22 19.5-23H34z" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="2.2" stroke-linejoin="round" />
            <path d="M36 17.5 50 32l-5 4.7c-4.2-6.8-9.4-11.6-16-14.2H18c-6.5.6-11.2 3.4-14.2 8.4 2.3-7.8 7.4-12.2 14.2-12.6H36z" fill="#ffffff" opacity=".32" />
            <circle cx="50" cy="32" r="4.2" fill="url(#ig-coral)" stroke="#9e3a22" stroke-width="1.2" />
          </g>
        </symbol>

        <symbol id="i-go" viewBox="0 0 64 64">
          <path d="M14 32h34M34 15l17 17-17 17" fill="none" stroke="currentColor" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M16 29.5h30" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity=".28" />
        </symbol>

        <symbol id="i-menu" viewBox="0 0 64 64">
          <g filter="url(#ic-sh-soft)">
            <rect x="11" y="11" width="19" height="19" rx="5" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="1.4" />
            <rect x="34" y="11" width="19" height="19" rx="5" fill="url(#ig-coral)" stroke="#9e3a22" stroke-width="1.4" />
            <rect x="11" y="34" width="19" height="19" rx="5" fill="url(#ig-gold)" stroke="#8a5c16" stroke-width="1.4" />
            <rect x="34" y="34" width="19" height="19" rx="5" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="1.4" />
            <rect x="14" y="13.5" width="13" height="6" rx="3" fill="#ffffff" opacity=".3" />
            <rect x="37" y="13.5" width="13" height="6" rx="3" fill="#ffffff" opacity=".3" />
            <rect x="14" y="36.5" width="13" height="6" rx="3" fill="#ffffff" opacity=".35" />
            <rect x="37" y="36.5" width="13" height="6" rx="3" fill="#ffffff" opacity=".3" />
          </g>
        </symbol>

        <symbol id="i-grid" viewBox="0 0 64 64">
          <g filter="url(#ic-sh-soft)">
            {[0, 1, 2].map((r) =>
              [0, 1, 2].map((c) => {
                const isCenter = r === 1 && c === 1;
                const isLast = r === 2 && c === 2;
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={11 + c * 15}
                    y={11 + r * 15}
                    width="12"
                    height="12"
                    rx="3.4"
                    fill={isCenter ? "url(#ig-coral)" : isLast ? "url(#ig-gold)" : "url(#ig-blue)"}
                    stroke={isCenter ? "#9e3a22" : isLast ? "#8a5c16" : "#1c3b79"}
                    stroke-width="1.1"
                  />
                );
              }),
            )}
          </g>
        </symbol>

        <symbol id="i-eye" viewBox="0 0 64 64">
          <g filter="url(#ic-sh-soft)">
            <path d="M6 32c6.4-10.2 15.2-15.4 26-15.4S51.6 21.8 58 32c-6.4 10.2-15.2 15.4-26 15.4S12.4 42.2 6 32Z" fill="url(#ig-cream)" stroke="#2d4b85" stroke-width="2.6" stroke-linejoin="round" />
            <circle cx="32" cy="32" r="10.2" fill="url(#ig-iris)" stroke="#162449" stroke-width="1.4" />
            <circle cx="32" cy="32" r="4.2" fill="#101a33" />
            <circle cx="36.2" cy="27.2" r="3" fill="#ffffff" opacity=".92" />
            <path d="M12.5 29.5c5.5-6 12.4-9 20-9.2" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".7" />
          </g>
        </symbol>

        <symbol id="i-cross" viewBox="0 0 64 64">
          <g filter="url(#ic-sh-soft)">
            <circle cx="32" cy="32" r="22" fill="url(#ig-coral)" stroke="#9e3a22" stroke-width="2" />
            <ellipse cx="25" cy="20" rx="11" ry="5.5" fill="#ffffff" opacity=".28" />
            <path d="m23.5 23.5 17 17m0-17-17 17" fill="none" stroke="#fffdf8" stroke-width="5" stroke-linecap="round" />
          </g>
        </symbol>

        <symbol id="i-tick" viewBox="0 0 64 64">
          <g filter="url(#ic-sh-soft)">
            <circle cx="32" cy="32" r="22" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="2" />
            <ellipse cx="25" cy="20" rx="11" ry="5.5" fill="#ffffff" opacity=".26" />
            <path d="m21 33 8 8 14-17" fill="none" stroke="#fffdf8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
          </g>
        </symbol>

        <symbol id="i-check" viewBox="0 0 64 64">
          <path d="m13 33 12 12 26-28" fill="none" stroke="currentColor" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round" />
          <path d="m15 31 10 9" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".28" />
        </symbol>

        <symbol id="i-play" viewBox="0 0 64 64">
          <path d="M21 11v42l34-21Z" fill="currentColor" />
          <path d="M23 15.5v12L36 22z" fill="#ffffff" opacity=".28" />
        </symbol>

        <symbol id="i-pause" viewBox="0 0 64 64">
          <rect x="15" y="12" width="12" height="40" rx="3.5" fill="currentColor" />
          <rect x="37" y="12" width="12" height="40" rx="3.5" fill="currentColor" />
          <rect x="17.5" y="15" width="4" height="13" rx="2" fill="#ffffff" opacity=".28" />
          <rect x="39.5" y="15" width="4" height="13" rx="2" fill="#ffffff" opacity=".28" />
        </symbol>

        <symbol id="i-prev" viewBox="0 0 64 64">
          <rect x="11" y="13" width="8" height="38" rx="3" fill="currentColor" />
          <path d="M53 13v38L24 32Z" fill="currentColor" />
          <path d="M51 17v11L36 26z" fill="#ffffff" opacity=".22" />
        </symbol>

        <symbol id="i-next" viewBox="0 0 64 64">
          <rect x="45" y="13" width="8" height="38" rx="3" fill="currentColor" />
          <path d="M11 13v38l29-19Z" fill="currentColor" />
          <path d="M13 17v11l15-2z" fill="#ffffff" opacity=".22" />
        </symbol>

        <symbol id="i-x" viewBox="0 0 64 64">
          <path d="M17 17l30 30m0-30-30 30" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" />
        </symbol>

        <symbol id="i-chevron-right" viewBox="0 0 64 64">
          <path d="M23 12.4 42.6 32 23 51.6" fill="none" stroke="currentColor" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round" />
        </symbol>
        <symbol id="i-chevron-left" viewBox="0 0 64 64">
          <path d="M41 12.4 21.4 32 41 51.6" fill="none" stroke="currentColor" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round" />
        </symbol>
        <symbol id="i-chevron-down" viewBox="0 0 64 64">
          <path d="M12.4 23 32 42.6 51.6 23" fill="none" stroke="currentColor" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round" />
        </symbol>

        <symbol id="i-feedback" viewBox="0 0 64 64">
          <ellipse cx="32" cy="57" rx="19" ry="3.6" fill="url(#ig-shadow)" />
          <g filter="url(#ic-sh)">
            <path d="M10 13h44v29H36l-12 9v-9H10z" fill="url(#ig-blue)" stroke="#1c3b79" stroke-width="2.2" stroke-linejoin="round" />
            <path d="M14 16h36v9H14z" fill="#ffffff" opacity=".2" />
            <path d="M19 24h26M19 31h17" fill="none" stroke="#fffdf8" stroke-width="3" stroke-linecap="round" />
            <circle cx="48" cy="44" r="9" fill="url(#ig-coral)" stroke="#9e3a22" stroke-width="1.4" />
            <path d="M48 39.5v9M43.5 44h9" fill="none" stroke="#fffdf8" stroke-width="2.6" stroke-linecap="round" />
          </g>
        </symbol>
      </defs>
    </svg>
  );
}
