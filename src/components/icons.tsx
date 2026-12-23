export type IconName =
  | "subjects"
  | "wrongbook"
  | "stats"
  | "settings"
  | "order"
  | "flip"
  | "shuffle"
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

/** v6 小样图标：全部为 32×32 重画的平涂双色图标，通过隐藏 sprite 复用。 */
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
        <symbol id="i-subjects" viewBox="0 0 32 32">
          <path d="M8.6 15.8v4.4c1.9 2.5 4.4 3.7 7.4 3.7s5.5-1.2 7.4-3.7v-4.4" fill="#e9eef8" stroke="#4e65a4" stroke-width="2.2" stroke-linejoin="round" />
          <path d="M16 6.4 28.6 12.7 16 19 3.4 12.7Z" fill="#4e65a4" />
          <path d="M25.7 14.2v7.4" fill="none" stroke="#ef6a4c" stroke-width="2.4" stroke-linecap="round" />
          <circle cx="25.7" cy="23.6" r="2.2" fill="#ef6a4c" />
        </symbol>
        <symbol id="i-wrongbook" viewBox="0 0 32 32">
          <rect x="8" y="4.8" width="4.8" height="22.4" rx="3.4" fill="#33497f" />
          <rect x="11" y="4.8" width="15.4" height="22.4" rx="3.2" fill="#4e65a4" />
          <circle cx="18.6" cy="16" r="5.6" fill="#fbf7ee" />
          <path d="M16.6 14l4 4m0-4-4 4" fill="none" stroke="#ef6a4c" stroke-width="2.4" stroke-linecap="round" />
          <circle cx="10.2" cy="10" r="1" fill="#fbf7ee" />
          <circle cx="10.2" cy="16" r="1" fill="#fbf7ee" />
          <circle cx="10.2" cy="22" r="1" fill="#fbf7ee" />
        </symbol>
        <symbol id="i-stats" viewBox="0 0 32 32">
          <rect x="5.6" y="17.6" width="5.4" height="8.8" rx="2" fill="#4e65a4" />
          <rect x="13.3" y="11.2" width="5.4" height="15.2" rx="2" fill="#ef6a4c" />
          <rect x="21" y="6.6" width="5.4" height="19.8" rx="2" fill="#4e65a4" />
          <circle cx="23.7" cy="10.4" r="1.4" fill="#fbf7ee" />
        </symbol>
        <symbol id="i-settings" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="9.2" fill="none" stroke="#4e65a4" stroke-width="4.8" stroke-dasharray="4.4 2.825" />
          <circle cx="16" cy="16" r="7.7" fill="#4e65a4" />
          <circle cx="16" cy="16" r="3.4" fill="#fbf7ee" />
          <circle cx="16" cy="16" r="1.5" fill="#ef6a4c" />
        </symbol>
        <symbol id="i-order" viewBox="0 0 32 32">
          <circle cx="7.6" cy="9.4" r="2.4" fill="#ef6a4c" />
          <rect x="12.4" y="7.7" width="14" height="3.4" rx="1.7" fill="#4e65a4" />
          <circle cx="7.6" cy="16" r="2.4" fill="#ef6a4c" />
          <rect x="12.4" y="14.3" width="14" height="3.4" rx="1.7" fill="#4e65a4" />
          <circle cx="7.6" cy="22.6" r="2.4" fill="#4e65a4" />
          <rect x="12.4" y="20.9" width="10" height="3.4" rx="1.7" fill="#4e65a4" />
        </symbol>
        <symbol id="i-flip" viewBox="0 0 32 32">
          <rect x="10.6" y="5.2" width="14" height="19" rx="3.2" fill="#dbe3f3" stroke="#4e65a4" stroke-width="2" transform="rotate(8 16 16)" />
          <rect x="7.4" y="7.4" width="14.6" height="19.4" rx="3.2" fill="#ef6a4c" />
          <circle cx="11.9" cy="12.2" r="1.7" fill="#fbf7ee" />
          <rect x="10.9" y="17" width="8.8" height="2.3" rx="1.15" fill="#fbf7ee" />
          <rect x="10.9" y="21" width="5.6" height="2.3" rx="1.15" fill="#fbf7ee" opacity=".72" />
        </symbol>
        <symbol id="i-shuffle" viewBox="0 0 32 32">
          <path d="M4.6 10.2h4.2c4.6 0 5.8 11.6 10.6 11.6h3.2" fill="none" stroke="#4e65a4" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M4.6 21.8h4.2c4.6 0 5.8-11.6 10.6-11.6h3.2" fill="none" stroke="#ef6a4c" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" />
          <path d="m22.4 6.9 3.7 3.3-3.7 3.3" fill="none" stroke="#4e65a4" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" />
          <path d="m22.4 18.5 3.7 3.3-3.7 3.3" fill="none" stroke="#ef6a4c" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" />
        </symbol>
        <symbol id="i-back" viewBox="0 0 32 32">
          <path d="M14.2 7.4 5.6 16l8.6 8.6" fill="none" stroke="#4e65a4" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M6.4 16h15.8" fill="none" stroke="#4e65a4" stroke-width="3.3" stroke-linecap="round" />
          <circle cx="25.4" cy="16" r="2.5" fill="#ef6a4c" />
        </symbol>
        <symbol id="i-arrow" viewBox="0 0 32 32">
          <path d="M17.8 7.4 26.4 16l-8.6 8.6" fill="none" stroke="#4e65a4" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M25.6 16H9.8" fill="none" stroke="#4e65a4" stroke-width="3.3" stroke-linecap="round" />
          <circle cx="6.6" cy="16" r="2.5" fill="#ef6a4c" />
        </symbol>
        <symbol id="i-go" viewBox="0 0 32 32">
          <path d="M6.5 16h19" fill="none" stroke="currentColor" stroke-width="3.1" stroke-linecap="round" />
          <path d="M17 7.2 25.8 16 17 24.8" fill="none" stroke="currentColor" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round" />
        </symbol>
        <symbol id="i-menu" viewBox="0 0 32 32">
          <rect x="6.4" y="6.4" width="8.6" height="8.6" rx="2.7" fill="#4e65a4" />
          <rect x="17" y="6.4" width="8.6" height="8.6" rx="2.7" fill="#ef6a4c" />
          <rect x="6.4" y="17" width="8.6" height="8.6" rx="2.7" fill="#ef6a4c" />
          <rect x="17" y="17" width="8.6" height="8.6" rx="2.7" fill="#4e65a4" />
        </symbol>
        <symbol id="i-grid" viewBox="0 0 32 32">
          <rect x="5.4" y="5.4" width="5.4" height="5.4" rx="1.6" fill="#4e65a4" />
          <rect x="13.3" y="5.4" width="5.4" height="5.4" rx="1.6" fill="#4e65a4" />
          <rect x="21.2" y="5.4" width="5.4" height="5.4" rx="1.6" fill="#4e65a4" />
          <rect x="5.4" y="13.3" width="5.4" height="5.4" rx="1.6" fill="#4e65a4" />
          <rect x="13.3" y="13.3" width="5.4" height="5.4" rx="1.6" fill="#ef6a4c" />
          <rect x="21.2" y="13.3" width="5.4" height="5.4" rx="1.6" fill="#4e65a4" />
          <rect x="5.4" y="21.2" width="5.4" height="5.4" rx="1.6" fill="#4e65a4" />
          <rect x="13.3" y="21.2" width="5.4" height="5.4" rx="1.6" fill="#4e65a4" />
          <rect x="21.2" y="21.2" width="5.4" height="5.4" rx="1.6" fill="#c3cee5" />
        </symbol>
        <symbol id="i-eye" viewBox="0 0 32 32">
          <path d="M4.6 16c3-4.9 7.2-7.4 11.4-7.4S24.4 11.1 27.4 16c-3 4.9-7.2 7.4-11.4 7.4S7.6 20.9 4.6 16Z" fill="#fffdf8" stroke="#4e65a4" stroke-width="2.4" stroke-linejoin="round" />
          <circle cx="16" cy="16" r="4" fill="#4e65a4" />
          <circle cx="17.4" cy="14.6" r="1.4" fill="#fffdf8" />
        </symbol>
        <symbol id="i-cross" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="10" fill="#ef6a4c" />
          <path d="m12.2 12.2 7.6 7.6m0-7.6-7.6 7.6" fill="none" stroke="#fffdf8" stroke-width="2.8" stroke-linecap="round" />
        </symbol>
        <symbol id="i-tick" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="10" fill="#4e65a4" />
          <path d="m10.9 16.5 3.5 3.6 6.8-8.1" fill="none" stroke="#fffdf8" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
        </symbol>
        <symbol id="i-check" viewBox="0 0 32 32">
          <path d="m7.2 16.8 5.9 5.7 11.7-12.8" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
        </symbol>
        <symbol id="i-play" viewBox="0 0 32 32">
          <path d="M10.6 6.8v18.4L27 16Z" fill="currentColor" />
        </symbol>
        <symbol id="i-pause" viewBox="0 0 32 32">
          <rect x="8.4" y="6.8" width="5.2" height="18.4" rx="1.6" fill="currentColor" />
          <rect x="18.4" y="6.8" width="5.2" height="18.4" rx="1.6" fill="currentColor" />
        </symbol>
        <symbol id="i-prev" viewBox="0 0 32 32">
          <rect x="6.5" y="7" width="4" height="18" rx="1.5" fill="currentColor" />
          <path d="M26 7.2v17.6L12 16Z" fill="currentColor" />
        </symbol>
        <symbol id="i-next" viewBox="0 0 32 32">
          <rect x="21.5" y="7" width="4" height="18" rx="1.5" fill="currentColor" />
          <path d="M6 7.2v17.6L20 16Z" fill="currentColor" />
        </symbol>
        <symbol id="i-x" viewBox="0 0 32 32">
          <path d="M8.5 8.5l15 15m0-15-15 15" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" />
        </symbol>

        {/* 正式应用补充图标，保持同一套 32×32 平涂双色语言 */}
        <symbol id="i-chevron-right" viewBox="0 0 32 32">
          <path d="M11.5 6.2 21.3 16l-9.8 9.8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
        </symbol>
        <symbol id="i-chevron-left" viewBox="0 0 32 32">
          <path d="M20.5 6.2 10.7 16l9.8 9.8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
        </symbol>
        <symbol id="i-chevron-down" viewBox="0 0 32 32">
          <path d="M6.2 11.5 16 21.3l9.8-9.8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
        </symbol>
        <symbol id="i-feedback" viewBox="0 0 32 32">
          <path d="M4.6 6.4h22.8v15.2H19l-6.4 5.2v-5.2H4.6z" fill="#e9eef8" stroke="#4e65a4" stroke-width="2.2" stroke-linejoin="round" />
          <path d="M9.2 11.4h13.6M9.2 16h9" fill="none" stroke="#4e65a4" stroke-width="2.4" stroke-linecap="round" />
          <circle cx="25.2" cy="22.6" r="4.2" fill="#ef6a4c" />
          <path d="M25.2 20.4v4.4M23 22.6h4.4" fill="none" stroke="#fffdf8" stroke-width="1.8" stroke-linecap="round" />
        </symbol>
      </defs>
    </svg>
  );
}
