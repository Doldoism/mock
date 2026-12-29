import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { Icon } from "./icons";

export interface SoftkeyAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  chevron?: "left" | "right";
  /** 中间主操作键（翻卡「显示答案」、刷题反馈「下一题」，珊瑚橙小胶囊） */
  accent?: boolean;
}

/** v6.1 手机软键栏：只放最基础的全局操作（菜单 / 返回·退出），统一在 App 根节点渲染。 */
export function SoftkeyBar(props: { left?: SoftkeyAction; center?: SoftkeyAction; right?: SoftkeyAction }) {
  const { left, center, right } = props;
  if (!left && !center && !right) return null;
  const render = (pos: "left" | "center" | "right", action?: SoftkeyAction) =>
    action ? (
      <button
        type="button"
        class={`soft-key is-${pos}${action.accent ? " is-accent" : ""}`}
        disabled={action.disabled}
        title={action.title ?? action.label}
        onClick={action.onClick}
      >
        {action.chevron === "left" ? (
          <span class="chev" aria-hidden="true">
            ‹
          </span>
        ) : null}
        <span>{action.label}</span>
        {action.chevron === "right" ? (
          <span class="chev" aria-hidden="true">
            ›
          </span>
        ) : null}
      </button>
    ) : null;
  return (
    <div class="softbar" role="group" aria-label="软键">
      <div class="soft-slot is-left">{render("left", left)}</div>
      <div class="soft-slot is-center">{render("center", center)}</div>
      <div class="soft-slot is-right">{render("right", right)}</div>
    </div>
  );
}

/** 触屏设备上先播完卡片/图标的悬停位移，再执行跳转（桌面立即执行）。 */
export function tapActivate(el: HTMLElement | null, action: () => void, delay = 220) {
  const coarse =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: none)").matches;
  if (!el || !coarse) {
    action();
    return;
  }
  if (el.dataset.tapBusy === "1") return;
  el.dataset.tapBusy = "1";
  el.classList.add("is-tapped");
  window.setTimeout(() => {
    el.classList.remove("is-tapped");
    delete el.dataset.tapBusy;
    action();
  }, delay);
}

/** v6 弹窗：珊瑚描边纸色卡片，手机/桌面通用。 */
export function Dialog(props: {
  title: string;
  children: ComponentChildren;
  footer?: ComponentChildren;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div class="overlay" role="presentation" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <div class="modal" role="dialog" aria-modal="true" aria-label={props.title}>
        <div class="modal-head">
          <h3>{props.title}</h3>
          <button type="button" class="tile tile-close" aria-label="关闭" onClick={props.onClose}>
            <Icon name="close" />
          </button>
        </div>
        <div class="modal-body">{props.children}</div>
        {props.footer ? <div class="modal-foot">{props.footer}</div> : null}
      </div>
    </div>
  );
}

export function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(t);
  }, []);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <span class="status-clock" title="当前时间">
      {pad(now.getHours())}:{pad(now.getMinutes())}
    </span>
  );
}

export function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function typeLabel(type: "single" | "multiple" | "cloze" | "term" | string): string {
  if (type === "multiple") return "多选题";
  if (type === "cloze") return "填空题";
  if (type === "term") return "名词解释";
  return "单选题";
}

/** 解析第一段是定位句，其余是详解（源数据以空行分隔）。 */
export function splitExplain(text: string | undefined): { lead: string; detail: string } {
  const parts = String(text || "").split(/\n\s*\n/);
  const lead = (parts.shift() || "").trim();
  return { lead, detail: parts.join("\n").trim() };
}

export function Bar(props: { value: number; max: number }) {
  const pct = props.max > 0 ? Math.max(0, Math.min(100, (props.value / props.max) * 100)) : 0;
  return (
    <span class="bar" aria-hidden="true">
      <span class="bar-fill" style={{ width: `${pct}%` }} />
    </span>
  );
}
