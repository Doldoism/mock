import { useEffect, useRef, useState } from "preact/hooks";

/**
 * 字标里的 "mocks"：仅在学科首页与练习台启用。
 * 桌面悬停浮现词典释义气泡，触屏点按切换、点别处或按 Esc 消失。
 */
export function MocksWord(props: { enabled: boolean; idSuffix?: string }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const wrapRef = useRef<HTMLSpanElement>(null);
  const wordRef = useRef<HTMLButtonElement>(null);
  const popId = `dict-pop-${props.idSuffix ?? "x"}`;

  const place = () => {
    const r = wordRef.current?.getBoundingClientRect();
    if (r) setCoords({ top: r.bottom + 10, left: r.left + r.width / 2 });
  };
  const show = () => {
    place();
    setOpen(true);
  };

  useEffect(() => {
    if (!props.enabled) {
      setOpen(false);
      return;
    }
    const onDoc = (e: PointerEvent) => {
      if (open && wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onResize = () => {
      if (open) {
        const r = wordRef.current?.getBoundingClientRect();
        if (r) setCoords({ top: r.bottom + 10, left: r.left + r.width / 2 });
      }
    };
    document.addEventListener("pointerdown", onDoc);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDoc);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [props.enabled, open]);

  if (!props.enabled) return <span class="brand-name mocks-plain">mocks</span>;

  const coarse =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: none)").matches;

  return (
    <span
      class="brand-name mocks-wrap"
      ref={wrapRef}
      onMouseEnter={() => {
        if (!coarse) show();
      }}
      onMouseLeave={() => {
        if (!coarse) setOpen(false);
      }}
    >
      <button
        type="button"
        class="mocks-word"
        ref={wordRef}
        aria-expanded={open}
        aria-controls={popId}
        onClick={(e) => {
          e.stopPropagation();
          if (open) setOpen(false);
          else show();
        }}
      >
        mocks
      </button>
      {open ? (
        <span class="dict-pop" id={popId} role="tooltip" style={{ top: `${coords.top}px`, left: `${coords.left}px` }}>
          <span class="dict-head">
            <b>mock</b>
            <i>/mɒk/</i>
            <em>mocks</em>
          </span>
          <span class="dict-row">
            <b>v.</b> 嘲笑，（模仿）嘲弄；使显得可笑；模仿，仿制
          </span>
          <span class="dict-row">
            <b>adj.</b> 假装的，假的；仿真的；模拟的，演习的
          </span>
          <span class="dict-row">
            <b>n.</b> {'<英>'}模拟考试(mocks)；笑柄；嘲笑；模仿，仿品
          </span>
        </span>
      ) : null}
    </span>
  );
}
