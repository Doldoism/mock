import { useState } from "preact/hooks";
import type { Ordering, Paper, PracticeKind, SessionSetup } from "../types";
import { Dialog } from "../components/ui";
import { Icon } from "../components/icons";

type Mode = PracticeKind;

const COUNT_OPTIONS: Array<{ value: number | "all"; label: string }> = [
  { value: 10, label: "10 题" },
  { value: 20, label: "20 题" },
  { value: 50, label: "50 题" },
  { value: "all", label: "全部" },
];

export function SetupView(props: {
  kind: Mode;
  paper: Paper;
  initialChapterKey?: string;
  onStart: (setup: SessionSetup) => void;
}) {
  const { kind, paper } = props;
  const chapters = paper.chapters;
  const allKeys = chapters.map((c) => c.key);
  const initKeys = props.initialChapterKey && allKeys.includes(props.initialChapterKey) ? [props.initialChapterKey] : allKeys;

  const [ordering, setOrdering] = useState<Ordering>(kind === "practice" ? "sequential" : "random");
  const [scopeKeys, setScopeKeys] = useState<string[]>(initKeys);
  const [count, setCount] = useState<number | "all">(20);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(initKeys);

  const title = kind === "practice" ? "刷题" : kind === "exam" ? "模拟考" : "翻卡速刷";
  const singleScope = kind !== "flip" && ordering === "sequential";
  const forceAll = kind === "practice" && ordering === "sequential";
  const selectedChapters = chapters.filter((c) => scopeKeys.includes(c.key));
  const available = selectedChapters.reduce((n, c) => n + c.questions.length, 0);
  const allSelected = scopeKeys.length === chapters.length;
  const scopeLabel = scopeKeys.length === 0 ? "未选择" : allSelected ? "全部章节" : selectedChapters.length === 1 ? selectedChapters[0].title : `已选 ${selectedChapters.length} 章`;
  const effective = forceAll ? available : count === "all" || count >= available ? available : count;
  const canShowCount = !forceAll;
  const orderingLabel = kind === "flip" ? "乱序" : ordering === "sequential" ? "顺序" : "随机";

  function openPicker() {
    setDraft(scopeKeys);
    setPickerOpen(true);
  }

  function toggleDraft(key: string) {
    if (singleScope) {
      setDraft([key]);
    } else {
      setDraft((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
    }
  }

  function toggleAllDraft() {
    if (singleScope) setDraft(allKeys);
    else setDraft((prev) => (prev.length === chapters.length ? [] : allKeys));
  }

  function confirmPicker() {
    if (draft.length === 0) return;
    setScopeKeys(chapters.map((c) => c.key).filter((k) => draft.includes(k)));
    setPickerOpen(false);
  }

  function start() {
    if (scopeKeys.length === 0) return;
    props.onStart({
      kind,
      ordering: kind === "flip" ? "random" : ordering,
      source: "all",
      subjectId: paper.subjectId,
      subjectName: paper.subjectName,
      paperId: paper.id,
      paperTitle: paper.title,
      scopeKeys,
      scopeLabel: allSelected ? "全部章节" : selectedChapters.length === 1 ? selectedChapters[0].title : `${selectedChapters.length} 个章节`,
      countSetting: forceAll ? "all" : count,
    });
  }

  const startLabel = kind === "flip" ? "开始翻卡" : kind === "exam" ? "开始模拟考" : "开始刷题";

  return (
    <section class="view view-setup view-anim">
      <header class="view-head">
        <div class="grow">
          <p class="kicker">{paper.title} · 练习设置</p>
          <h1 class="title">{title}</h1>
        </div>
      </header>
      <div class="dot-rule" />

      <div class="setting-list">
        {kind !== "flip" ? (
          <div class="setting-block">
            <h2>顺序</h2>
            <div class="seg-control" role="group" aria-label="出题顺序">
              <button
                type="button"
                class={ordering === "sequential" ? "is-active" : ""}
                onClick={() => setOrdering("sequential")}
              >
                <Icon name="order" class="seg-ic" size={18} />
                <span>顺序</span>
              </button>
              <button
                type="button"
                class={ordering === "random" ? "is-active" : ""}
                onClick={() => setOrdering("random")}
              >
                <Icon name="shuffle" class="seg-ic" size={18} />
                <span>随机</span>
              </button>
            </div>
            <p class="setting-hint">
              {kind === "exam"
                ? ordering === "sequential"
                  ? "按选定章节顺序组卷；可跳题、改答案，交卷后统一判分。"
                  : "随机抽题组卷；可跳题、改答案，交卷后统一判分。"
                : ordering === "sequential"
                  ? "按范围逐题刷完整章；每答一题立刻判分，答错隔 3 题复测。"
                  : "从范围里抽题乱序练习；待巩固优先，每答一题立刻判分。"}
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

        {canShowCount ? (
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
        <span>
          {orderingLabel} · {kind === "flip" ? "翻卡自评" : kind === "exam" ? "交卷判分" : "即时判分"}
        </span>
      </div>
      {kind === "flip" ? (
        <p class="setting-hint is-standalone">正面只显示题目，翻面后看答案；自评不会的卡片会隔 3 张再出现一次。</p>
      ) : null}

      <div class="q-actions is-end">
        <button type="button" class="btn btn-primary" disabled={scopeKeys.length === 0} onClick={start}>
          <span>{startLabel}</span>
          <Icon name="go" size={18} />
        </button>
      </div>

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
              onClick={toggleAllDraft}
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
              const checked = singleScope ? draft.length === 1 && draft[0] === ch.key : draft.includes(ch.key);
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
