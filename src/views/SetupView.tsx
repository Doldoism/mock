import { useState } from "preact/hooks";
import type { Paper, SessionSetup } from "../types";
import { SoftkeyBar, Dialog } from "../components/ui";
import { Icon } from "../components/icons";

type Mode = "sequence" | "random" | "flip";

const COUNT_OPTIONS: Array<{ value: number | "all"; label: string }> = [
  { value: 10, label: "10 题" },
  { value: 20, label: "20 题" },
  { value: 50, label: "50 题" },
  { value: "all", label: "全部" },
];

export function SetupView(props: {
  mode: Mode;
  paper: Paper;
  initialChapterKey?: string;
  onBack: () => void;
  onStart: (setup: SessionSetup) => void;
}) {
  const { mode, paper } = props;
  const chapters = paper.chapters;
  const allKeys = chapters.map((c) => c.key);
  const initKeys = props.initialChapterKey && allKeys.includes(props.initialChapterKey) ? [props.initialChapterKey] : allKeys;

  const [exam, setExam] = useState(false);
  const [scopeKeys, setScopeKeys] = useState<string[]>(initKeys);
  const [count, setCount] = useState<number | "all">(20);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(initKeys);

  const title = mode === "sequence" ? "顺序练习" : mode === "random" ? "随机练习" : "翻卡速刷";
  const selectedChapters = chapters.filter((c) => scopeKeys.includes(c.key));
  const available = selectedChapters.reduce((n, c) => n + c.questions.length, 0);
  const allSelected = scopeKeys.length === chapters.length;
  const scopeLabel = scopeKeys.length === 0 ? "未选择" : allSelected ? "全部章节" : selectedChapters.length === 1 ? selectedChapters[0].title : `已选 ${selectedChapters.length} 章`;
  const effective = mode === "sequence" ? available : count === "all" || count >= available ? available : count;

  function openPicker() {
    setDraft(scopeKeys);
    setPickerOpen(true);
  }

  function toggleDraft(key: string) {
    if (mode === "sequence") {
      setDraft([key]);
    } else {
      setDraft((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
    }
  }

  function confirmPicker() {
    if (draft.length === 0) return;
    setScopeKeys(chapters.map((c) => c.key).filter((k) => draft.includes(k)));
    setPickerOpen(false);
  }

  function start() {
    if (scopeKeys.length === 0) return;
    const kind = mode === "flip" ? "flip" : exam ? "exam" : "practice";
    props.onStart({
      kind,
      ordering: mode === "sequence" ? "sequential" : "random",
      source: "all",
      subjectId: paper.subjectId,
      subjectName: paper.subjectName,
      paperId: paper.id,
      paperTitle: paper.title,
      scopeKeys,
      scopeLabel: allSelected ? "全部章节" : selectedChapters.length === 1 ? selectedChapters[0].title : `${selectedChapters.length} 个章节`,
      countSetting: mode === "sequence" ? "all" : count,
    });
  }

  const startLabel = mode === "flip" ? "开始翻卡" : exam ? "开始模拟考" : "开始刷题";

  return (
    <section class="view view-setup view-anim">
      <header class="view-head">
        <button type="button" class="tile tile-back m-only" aria-label="返回" onClick={props.onBack}>
          <Icon name="back" />
        </button>
        <div class="grow">
          <p class="kicker">{paper.title} · 练习设置</p>
          <h1 class="title">{title}</h1>
        </div>
      </header>
      <div class="dot-rule" />

      <div class="setting-list">
        {mode !== "flip" ? (
          <div class="setting-block">
            <h2>方式</h2>
            <div class="seg-control" role="group" aria-label="判分方式">
              <button type="button" class={!exam ? "is-active" : ""} onClick={() => setExam(false)}>
                刷题
              </button>
              <button type="button" class={exam ? "is-active" : ""} onClick={() => setExam(true)}>
                模拟考
              </button>
            </div>
            <p class="setting-hint">
              {exam
                ? "不提前显示对错；可以跳题、改答案，交卷后统一判分。"
                : "每答一题立刻判分；答错会在隔几题后复测一次。"}
            </p>
          </div>
        ) : null}

        <button type="button" class="setting-link" onClick={openPicker}>
          <span class="setting-link-label">范围</span>
          <span class="setting-link-value">
            {scopeLabel}
            <Icon name="chevronRight" size={18} />
          </span>
        </button>

        {mode !== "sequence" ? (
          <div class="setting-block">
            <h2>题量</h2>
            <div class="seg-control" role="group" aria-label="题量">
              {COUNT_OPTIONS.map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  class={count === opt.value ? "is-active" : ""}
                  onClick={() => setCount(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {count !== "all" && count > available ? (
              <p class="setting-hint">所选范围只有 {available} 题，本轮会使用全部。</p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div class="summary-line">
        <span>{scopeLabel}</span>
        <strong>{effective} 题</strong>
        <span>{mode === "flip" ? "翻卡自评" : exam ? "交卷判分" : "即时判分"}</span>
      </div>
      {mode === "flip" ? (
        <p class="setting-hint is-standalone">正面只显示题目，翻面后看答案；自评不会的卡片会隔 3 张再出现一次。</p>
      ) : null}

      <div class="q-actions">
        <button type="button" class="btn btn-ghost" onClick={props.onBack}>
          <Icon name="back" size={18} />
          <span>返回</span>
        </button>
        <button type="button" class="btn btn-primary" disabled={scopeKeys.length === 0} onClick={start}>
          <span>{startLabel}</span>
          <Icon name="go" size={18} />
        </button>
      </div>

      <SoftkeyBar
        left={{ label: "返回", onClick: props.onBack }}
        right={{ label: startLabel, onClick: start, disabled: scopeKeys.length === 0, primary: true }}
      />

      {pickerOpen ? (
        <Dialog
          title="选择范围"
          onClose={() => setPickerOpen(false)}
          footer={
            <>
              <button type="button" class="btn btn-ghost" onClick={() => setPickerOpen(false)}>
                取消
              </button>
              <button type="button" class="btn btn-primary" disabled={draft.length === 0} onClick={confirmPicker}>
                确定
              </button>
            </>
          }
        >
          <div class="picker-list">
            <button
              type="button"
              class={`picker-row ${draft.length === chapters.length ? "is-checked" : ""}`}
              onClick={() => setDraft(mode === "sequence" || draft.length === chapters.length ? (mode === "sequence" ? allKeys : []) : allKeys)}
            >
              <span class="picker-box" aria-hidden="true" />
              <span class="picker-text">
                <strong>全部章节</strong>
                <small>
                  {chapters.length} 章 · {chapters.reduce((n, c) => n + c.questions.length, 0)} 题
                </small>
              </span>
            </button>
            <div class="picker-divider" />
            {chapters.map((ch) => {
              const checked = mode === "sequence" ? draft.length === 1 && draft[0] === ch.key : draft.includes(ch.key);
              return (
                <button
                  key={ch.key}
                  type="button"
                  class={`picker-row ${checked ? "is-checked" : ""}`}
                  onClick={() => toggleDraft(ch.key)}
                >
                  <span class="picker-box" aria-hidden="true" />
                  <span class="picker-text">
                    <strong>{ch.title}</strong>
                    <small>{ch.questions.length} 题</small>
                  </span>
                </button>
              );
            })}
          </div>
        </Dialog>
      ) : null}
    </section>
  );
}
