import { useState } from "preact/hooks";
import type { AppData, CatalogView } from "../types";
import { Dialog, SoftkeyBar } from "../components/ui";
import { Icon } from "../components/icons";
import { FeedbackDialog } from "../components/FeedbackDialog";
import { downloadBackup, isWeChatBrowser } from "../lib/storage";

export function SettingsView(props: {
  data: AppData;
  catalog: CatalogView;
  onResetAll: () => void;
  onResetPaper: (paperId: string) => void;
  onImport: (raw: unknown) => boolean;
  onBack: () => void;
  onMenu: () => void;
}) {
  const { data, catalog } = props;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [guideOpen, setGuideOpen] = useState(false);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const firstPaper = catalog.papers[0];
  const [resetSubjectId, setResetSubjectId] = useState(firstPaper?.subjectId ?? "");
  const resetSubject = catalog.subjects.find((s) => s.id === resetSubjectId) ?? catalog.subjects[0];
  const [resetPaperId, setResetPaperId] = useState(firstPaper?.id ?? "");
  const resetPaper = resetSubject?.papers.find((p) => p.id === resetPaperId) ?? resetSubject?.papers[0];

  const progressCount = Object.keys(data.progress).length;
  const historyCount = data.history.length;

  function doExport() {
    downloadBackup(data);
    setMessage("已请求下载备份文件。");
  }

  function clickExport() {
    if (isWeChatBrowser()) setGuideOpen(true);
    else doExport();
  }

  async function handleFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setError("");
    try {
      const raw = JSON.parse(await file.text());
      const ok = props.onImport(raw);
      if (ok) setMessage("备份已导入，记录已恢复。");
      else setError("文件内容不符合本站备份格式，未导入。");
    } catch {
      setError("文件不是合法的 JSON，未导入。");
    } finally {
      input.value = "";
    }
  }

  return (
    <section class="view view-settings view-anim">
      <header class="view-head">
        <button type="button" class="tile tile-back m-only" aria-label="返回" onClick={props.onBack}>
          <Icon name="back" />
        </button>
        <div class="grow">
          <p class="kicker">本机 · 设置</p>
          <h1 class="title">设置</h1>
          <div class="chips">
            <span class="chip chip-blue">{progressCount} 题有进度</span>
            <span class="chip chip-coral">{historyCount} 轮历史</span>
          </div>
        </div>
      </header>
      <div class="dot-rule" />

      {message ? <p class="notice-line is-ok">{message}</p> : null}
      {error ? <p class="notice-line is-error">{error}</p> : null}

      <div class="setting-list">
        <section class="setting-block">
          <h2>数据备份</h2>
          <p class="setting-hint">记录只存在当前浏览器里。换设备或清缓存前，先导出备份。</p>
          <div class="btn-row">
            <button type="button" class="btn btn-primary" onClick={clickExport}>
              导出备份
            </button>
            <label class="btn btn-ghost file-btn">
              导入备份
              <input type="file" accept="application/json,.json" onChange={handleFile} />
            </label>
          </div>
        </section>

        <section class="setting-block">
          <h2>清空记录</h2>
          <p class="setting-hint">清空只删除本站的记录，不影响其他网站；操作不可恢复。</p>
          <div class="btn-row">
            <button
              type="button"
              class="btn btn-ghost"
              disabled={catalog.subjects.length === 0}
              onClick={() => {
                setChecked(false);
                setResetOpen(true);
              }}
            >
              重置某套试卷
            </button>
            <button
              type="button"
              class="btn btn-danger"
              onClick={() => {
                setChecked(false);
                setClearAllOpen(true);
              }}
            >
              清空全部记录
            </button>
          </div>
        </section>

        <section class="setting-block">
          <h2>其他</h2>
          <p class="setting-hint">遇到问题或有建议，可以直接发给作者。</p>
          <div class="btn-row">
            <button type="button" class="btn btn-ghost" onClick={() => setFeedbackOpen(true)}>
              <Icon name="feedback" size={18} />
              <span>意见反馈</span>
            </button>
          </div>
        </section>
      </div>

      <SoftkeyBar left={{ label: "返回", onClick: props.onBack }} right={{ label: "菜单", onClick: props.onMenu }} />

      {guideOpen ? (
        <Dialog
          title="在浏览器中打开"
          onClose={() => setGuideOpen(false)}
          footer={
            <>
              <button type="button" class="btn btn-ghost" onClick={() => setGuideOpen(false)}>
                知道了
              </button>
              <button
                type="button"
                class="btn btn-primary"
                onClick={() => {
                  setGuideOpen(false);
                  doExport();
                }}
              >
                仍然尝试下载
              </button>
            </>
          }
        >
          <p class="dialog-text">
            微信内置浏览器不能可靠地直接跳到系统浏览器下载文件。请点右上角 <strong>…</strong>，选择
            <strong>「在浏览器打开」</strong>，页面会在系统浏览器里重新打开，再点一次「导出备份」就会正常下载。
          </p>
        </Dialog>
      ) : null}

      {clearAllOpen ? (
        <Dialog
          title="清空全部记录"
          onClose={() => setClearAllOpen(false)}
          footer={
            <>
              <button type="button" class="btn btn-ghost" onClick={() => setClearAllOpen(false)}>
                取消
              </button>
              <button
                type="button"
                class="btn btn-danger"
                disabled={!checked}
                onClick={() => {
                  setClearAllOpen(false);
                  props.onResetAll();
                }}
              >
                确认清空
              </button>
            </>
          }
        >
          <p class="dialog-text">
            将删除这台设备上本站的全部做题进度、错题本、翻卡记录、统计、练习历史，以及未完成的一轮。此操作不可恢复。
          </p>
          <label class="check-row">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked((e.currentTarget as HTMLInputElement).checked)}
            />
            <span>我确认清空，并知道无法恢复。</span>
          </label>
        </Dialog>
      ) : null}

      {resetOpen && resetSubject && resetPaper ? (
        <Dialog
          title="重置某套试卷"
          onClose={() => setResetOpen(false)}
          footer={
            <>
              <button type="button" class="btn btn-ghost" onClick={() => setResetOpen(false)}>
                取消
              </button>
              <button
                type="button"
                class="btn btn-danger"
                disabled={!checked}
                onClick={() => {
                  setResetOpen(false);
                  props.onResetPaper(resetPaper.id);
                  setMessage(`已重置「${resetPaper.title}」的记录。`);
                }}
              >
                确认重置
              </button>
            </>
          }
        >
          <p class="dialog-text">只删除所选试卷的做题进度、错题、翻卡记录、相关历史和未完成的一轮。</p>
          <label class="field-label">
            学科
            <select
              class="select-input"
              value={resetSubject.id}
              onChange={(e) => {
                const sid = (e.currentTarget as HTMLSelectElement).value;
                setResetSubjectId(sid);
                const s = catalog.subjects.find((x) => x.id === sid);
                setResetPaperId(s?.papers[0]?.id ?? "");
              }}
            >
              {catalog.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label class="field-label">
            试卷
            <select
              class="select-input"
              value={resetPaper.id}
              onChange={(e) => setResetPaperId((e.currentTarget as HTMLSelectElement).value)}
            >
              {resetSubject.papers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          <label class="check-row">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked((e.currentTarget as HTMLInputElement).checked)}
            />
            <span>我确认重置这套试卷，并知道无法恢复。</span>
          </label>
        </Dialog>
      ) : null}

      <FeedbackDialog open={feedbackOpen} context="设置" onClose={() => setFeedbackOpen(false)} />
    </section>
  );
}
