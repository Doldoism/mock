import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";

export interface SoftkeyAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}

export function SoftkeyBar(props: { left?: SoftkeyAction; center?: SoftkeyAction; right?: SoftkeyAction }) {
  const { left, center, right } = props;
  if (!left && !center && !right) return null;
  return (
    <div class="softkey-bar" role="group" aria-label="操作">
      <div class="softkey-slot is-left">
        {left ? (
          <button
            type="button"
            class="softkey is-left"
            disabled={left.disabled}
            title={left.title ?? left.label}
            onClick={left.onClick}
          >
            <span class="softkey-chev" aria-hidden="true">
              ‹
            </span>
            <span>{left.label}</span>
          </button>
        ) : null}
      </div>
      <div class="softkey-slot is-center">
        {center ? (
          <button
            type="button"
            class="softkey is-center"
            disabled={center.disabled}
            title={center.title ?? center.label}
            onClick={center.onClick}
          >
            {center.label}
          </button>
        ) : null}
      </div>
      <div class="softkey-slot is-right">
        {right ? (
          <button
            type="button"
            class="softkey is-right"
            disabled={right.disabled}
            title={right.title ?? right.label}
            onClick={right.onClick}
          >
            <span>{right.label}</span>
            <span class="softkey-chev" aria-hidden="true">
              ›
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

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
    <div class="dialog-overlay" role="presentation" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <div class="dialog" role="dialog" aria-modal="true" aria-label={props.title}>
        <div class="dialog-bar">
          <span>{props.title}</span>
          <button type="button" class="dialog-close" aria-label="关闭" onClick={props.onClose}>
            ×
          </button>
        </div>
        <div class="dialog-body">{props.children}</div>
        {props.footer ? <div class="dialog-footer">{props.footer}</div> : null}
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

export function Bar(props: { value: number; max: number }) {
  const pct = props.max > 0 ? Math.max(0, Math.min(100, (props.value / props.max) * 100)) : 0;
  return (
    <span class="bar" aria-hidden="true">
      <span class="bar-fill" style={{ width: `${pct}%` }} />
    </span>
  );
}
