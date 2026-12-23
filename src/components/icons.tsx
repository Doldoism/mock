export type IconName =
  | "subjects"
  | "wrong"
  | "stats"
  | "settings"
  | "list"
  | "cards"
  | "shuffle"
  | "chevronRight"
  | "chevronLeft"
  | "back"
  | "menu"
  | "check"
  | "close"
  | "bookmark"
  | "history"
  | "music";

export function Icon(props: { name: IconName; size?: number }) {
  const s = props.size ?? 22;
  const common = {
    width: s,
    height: s,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.9,
    "stroke-linecap": "square" as const,
    "stroke-linejoin": "miter" as const,
    "aria-hidden": true,
  };
  switch (props.name) {
    case "subjects":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="6.5" height="6.5" />
          <rect x="13.5" y="4" width="6.5" height="6.5" />
          <rect x="4" y="13.5" width="6.5" height="6.5" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" />
        </svg>
      );
    case "wrong":
      return (
        <svg {...common}>
          <path d="M6 4h12v16l-6-4-6 4z" />
        </svg>
      );
    case "stats":
      return (
        <svg {...common}>
          <path d="M4 20h16" />
          <path d="M6 16V10M12 16V5M18 16v-7" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
        </svg>
      );
    case "list":
      return (
        <svg {...common}>
          <path d="M8 6h12M8 12h12M8 18h12" />
          <path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3" />
        </svg>
      );
    case "cards":
      return (
        <svg {...common}>
          <rect x="7" y="4" width="12" height="16" />
          <path d="M4 7v13h11" />
        </svg>
      );
    case "shuffle":
      return (
        <svg {...common}>
          <path d="M4 7h3c5 0 5 10 10 10h3" />
          <path d="M4 17h3c3.5 0 4.5-4.7 6.5-7.6" />
          <path d="M17 4l3 3-3 3M17 14l3 3-3 3" />
        </svg>
      );
    case "chevronRight":
      return (
        <svg {...common}>
          <path d="M9 5l7 7-7 7" />
        </svg>
      );
    case "chevronLeft":
      return (
        <svg {...common}>
          <path d="M15 5l-7 7 7 7" />
        </svg>
      );
    case "back":
      return (
        <svg {...common}>
          <path d="M11 5l-7 7 7 7M4 12h16" />
        </svg>
      );
    case "menu":
      return (
        <svg {...common}>
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      );
    case "check":
      return (
        <svg {...common}>
          <path d="M4 12.5l5 5L20 6.5" />
        </svg>
      );
    case "close":
      return (
        <svg {...common}>
          <path d="M5 5l14 14M19 5L5 19" />
        </svg>
      );
    case "bookmark":
      return (
        <svg {...common}>
          <path d="M7 4h10v16l-5-3.5L7 20z" />
        </svg>
      );
    case "history":
      return (
        <svg {...common}>
          <path d="M4 12a8 8 0 1 0 2.3-5.6" />
          <path d="M4 4v4h4M12 8v4l3 2" />
        </svg>
      );
    case "music":
      return (
        <svg {...common}>
          <path d="M9 18V5l10-2v13" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="16.5" cy="16" r="2.5" />
        </svg>
      );
    default:
      return null;
  }
}
