import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { Icon } from "./icons";

export interface SoftkeyAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  primary?: boolean;
  /** 主按钮用蓝色（下一题 / 会 等推进操作） */
  next?: boolean;
}

/** v6 手机软键栏：固定底部，桌面隐藏（随 @media max-width 900px 显示）。 */
export function SoftkeyBar(props: { left?: SoftkeyAction; center?: SoftkeyAction; right?: SoftkeyAction }) {
  const { left, center, right } = props;
  if (!left && !center && !right) return null;
  const cls = (base: string, action: SoftkeyAction) =>
    `soft-key ${base}${action.primary ? " is-primary" : ""}${action.next ? " is-next" : ""}`;
  return (
    <div class="softbar" role="group" aria-label="软键">
      <div class="soft-slot is-left">
        {left ? (
          <button
            type="button"
            class={cls("is-left", left)}
            disabled={left.disabled}
            title={left.title ?? left.label}
            onClick={left.onClick}
          >
            <span class="chev" aria-hidden="true">
              ‹
            </span>
            <span>{left.label}</span>
          </button>
        ) : null}
      </div>
      <div class="soft-slot is-center">
        {center ? (
          <button
            type="button"
            class={cls("is-center", center)}
            disabled={center.disabled}
            title={center.title ?? center.label}
            onClick={center.onClick}
          >
            {center.label}
          </button>
        ) : null}
      </div>
      <div class="soft-slot is-right">
        {right ? (
          <button
            type="button"
            class={cls("is-right", right)}
            disabled={right.disabled}
            title={right.title ?? right.label}
            onClick={right.onClick}
          >
            {right.label}
          </button>
        ) : null}
      </div>
    </div>
  );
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

export function typeLabel(type: "single" | "multiple" | string): string {
  return type === "multiple" ? "多选题" : "单选题";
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
