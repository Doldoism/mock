import { useEffect, useRef, useState } from "preact/hooks";
import { Dialog } from "./ui";

const FEEDBACK_ENDPOINT = "https://formspree.io/f/xrpqwdpz";

/** 全站统一反馈：不绑定页面上下文，任何入口提交的都是同一份反馈。 */
export function FeedbackDialog(props: { open: boolean; onClose: () => void }) {
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!props.open) return;
    setStatus("");
    setSending(false);
    const t = window.setTimeout(() => nameRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [props.open]);

  if (!props.open) return null;

  async function submit(e: Event) {
    e.preventDefault();
    const form = formRef.current;
    if (!form || sending) return;
    setSending(true);
    setStatus("发送中…");
    try {
      const res = await fetch(FEEDBACK_ENDPOINT, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("failed");
      setStatus("已收到，谢谢。");
      form.reset();
      window.setTimeout(() => props.onClose(), 1100);
    } catch {
      setStatus("发送失败，请稍后再试。");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog title="反馈" onClose={props.onClose}>
      <form class="feedback-form" ref={formRef} onSubmit={submit}>
        <p class="feedback-note">你的反馈会直接发给作者，全站使用同一份反馈表单。</p>
        <input type="hidden" name="url" value={typeof window !== "undefined" ? window.location.href : ""} />
        <input type="hidden" name="_subject" value="Doldo科诨 反馈" />
        <input type="text" name="_gotcha" class="feedback-gotcha" tabIndex={-1} autoComplete="off" />
        <label class="field-label">
          您的称呼
          <input ref={nameRef} type="text" class="select-input" name="name" maxLength={80} autoComplete="name" />
        </label>
        <label class="field-label">
          您的反馈与建议
          <textarea name="message" class="select-input feedback-textarea" rows={5} maxLength={2000} required />
        </label>
        <div class="feedback-actions">
          <button type="submit" class="btn btn-primary" disabled={sending}>
            发送
          </button>
          <span class="feedback-status" role="status">
            {status}
          </span>
        </div>
      </form>
    </Dialog>
  );
}
