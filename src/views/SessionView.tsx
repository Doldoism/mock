import { useEffect, useRef, useState } from "preact/hooks";
import type {
  ActiveSession,
  CatalogView,
  ChoiceQuestionData,
  ClozeQuestion,
  DoneRecord,
  Question,
  Rating,
  TermHintState,
  TermQuestion,
} from "../types";
import { formatDuration } from "../lib/logic";
import {
  allBlankIds,
  blankValuesFromInputs,
  evaluateCloze,
  evaluateTerm,
  inputsFromBlankValues,
  isChoice,
  isCloze,
  isQuestionAnswered,
  isTerm,
  nextTermHint,
} from "../lib/questions";
import { Dialog, SoftkeyBar, optionLetter, pad2, splitExplain, typeLabel } from "../components/ui";
import {
  ClozeAnswerList,
  ClozeFeedbackList,
  ClozePrompt,
  TermComposer,
  TermTokens,
} from "../components/QuestionBlocks";
import { Icon } from "../components/icons";

export interface SessionActions {
  answerPractice: (
    selected: string[],
    hintsUsed?: number,
  ) => { record: DoneRecord; question: Question; session: ActiveSession } | null;
  finishPractice: () => void;
  revealFlip: () => void;
  rateFlip: (rating: Rating) => void;
  setExamAnswer: (entryId: string, selected: string[]) => void;
  useExamTermHint: (entryId: string) => void;
  setExamIndex: (index: number) => void;
  submitExam: () => void;
  exitSession: () => void;
}

function scrollTop() {
  document.querySelector(".stage")?.scrollTo({ top: 0 });
}

function typedIndex(e: KeyboardEvent, count: number): number | null {
  const key = e.key.toLowerCase();
  const letters = "abcdef";
  let idx = letters.indexOf(key);
  if (idx >= 0 && idx < count) return idx;
  if (/^[1-6]$/.test(key)) {
    idx = Number(key) - 1;
    if (idx < count) return idx;
  }
  return null;
}

function isTypingTarget(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (!el) return false;
  return ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(el.tagName);
}

function OptionRows(props: {
  question: ChoiceQuestionData;
  order: readonly string[];
  selected?: readonly string[];
  correct?: readonly string[];
  interactive?: boolean;
  onPick?: (id: string) => void;
}) {
  const map = new Map(props.question.options.map((o) => [o.id, o.text]));
  const selected = new Set(props.selected ?? []);
  const showCorrect = Boolean(props.correct);
  const correct = new Set(props.correct ?? []);
  return (
    <div class="options" role={props.interactive ? "group" : undefined} aria-label={props.interactive ? "选项" : undefined}>
      {props.order.map((id, idx) => {
        const isSel = selected.has(id);
        const isCorrect = showCorrect && correct.has(id);
        const isWrongPick = showCorrect && isSel && !isCorrect;
        const cls = ["opt"];
        if (showCorrect) {
          if (isCorrect) cls.push("is-correct");
          else if (isWrongPick) cls.push("is-wrong");
          else cls.push("is-dim");
        } else if (isSel) {
          cls.push("is-selected");
        }
        const inner = (
          <>
            <span class="opt-badge">{optionLetter(idx)}</span>
            <span class="opt-text">{map.get(id) ?? id}</span>
            {isCorrect ? (
              <span class="opt-mark is-ok">
                <Icon name="tick" />
              </span>
            ) : null}
            {isWrongPick ? (
              <span class="opt-mark is-bad">
                <Icon name="cross" />
              </span>
            ) : null}
          </>
        );
        return props.interactive ? (
          <button
            key={id}
            type="button"
            class={cls.join(" ")}
            aria-pressed={isSel}
            onClick={() => props.onPick?.(id)}
          >
            {inner}
          </button>
        ) : (
          <div key={id} class={cls.join(" ")}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

interface GridCell {
  index: number;
  state: "todo" | "current" | "answered" | "correct" | "wrong" | "corrected" | "known" | "unknown" | "blank";
  title: string;
}

function GridOverlay(props: {
  title: string;
  cells: GridCell[];
  note: string;
  mode?: "practice" | "exam";
  interactive?: boolean;
  onSelect?: (index: number) => void;
  onClose: () => void;
}) {
  return (
    <Dialog title={props.title} onClose={props.onClose}>
      <p class="grid-note">{props.note}</p>
      <div class="grid-legend">
        {props.mode === "exam" ? (
          <>
            <span>
              <i class="lg is-correct" />
              已作答
            </span>
            <span>
              <i class="lg is-todo" />
              未作答
            </span>
          </>
        ) : (
          <>
            <span>
              <i class="lg is-todo" />
              未做
            </span>
            <span>
              <i class="lg is-current" />
              当前
            </span>
            <span>
              <i class="lg is-correct" />
              首次答对
            </span>
            <span>
              <i class="lg is-corrected" />
              复测纠正
            </span>
            <span>
              <i class="lg is-wrong" />
              待巩固
            </span>
          </>
        )}
      </div>
      <div class={`grid-sheet ${props.interactive ? "is-interactive" : ""}`}>
        {props.cells.map((c) => {
          const content = pad2(c.index + 1);
          return props.interactive ? (
            <button
              key={c.index}
              type="button"
              class={`grid-cell is-${c.state}`}
              title={c.title}
              onClick={() => props.onSelect?.(c.index)}
            >
              {content}
            </button>
          ) : (
            <span key={c.index} class={`grid-cell is-${c.state}`} title={c.title}>
              {content}
            </span>
          );
        })}
      </div>
    </Dialog>
  );
}

function practiceCells(session: ActiveSession, currentId: string | null): GridCell[] {
  return session.planned.map((e, idx) => {
    const first = session.done.find((d) => d.entryId === e.entryId && !d.isRetry);
    const retry = session.done.find((d) => d.isRetry && d.retryOf === e.entryId);
    let state: GridCell["state"] = "todo";
    let title = `第 ${idx + 1} 题：未做`;
    if (first) {
      if (first.correct) {
        state = "correct";
        title = `第 ${idx + 1} 题：首次答对`;
      } else if (retry) {
        state = retry.correct ? "corrected" : "wrong";
        title = retry.correct ? `第 ${idx + 1} 题：复测纠正` : `第 ${idx + 1} 题：复测仍错`;
      } else {
        state = "wrong";
        title = `第 ${idx + 1} 题：待巩固`;
      }
    } else if (e.entryId === currentId) {
      state = "current";
      title = `第 ${idx + 1} 题：当前`;
    }
    return { index: idx, state, title };
  });
}

function PracticeView(props: { session: ActiveSession; catalog: CatalogView; actions: SessionActions; onMenu?: () => void }) {
  const { session, catalog, actions } = props;
  const [feedback, setFeedback] = useState<{ record: DoneRecord; question: Question } | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [blankDraft, setBlankDraft] = useState<Record<string, string>>({});
  const [termText, setTermText] = useState("");
  const [termHint, setTermHint] = useState<TermHintState>({ count: 0, revealed: [] });
  const [gridOpen, setGridOpen] = useState(false);

  const entry = session.pending[0];
  const question = entry ? catalog.questions.get(entry.questionKey) : undefined;
  const plannedDone = session.done.filter((r) => !r.isRetry).length;
  const hiddenIds =
    question && entry && isCloze(question)
      ? entry.hiddenBlankIds?.length
        ? entry.hiddenBlankIds
        : allBlankIds(question)
      : [];
  const canSubmit =
    Boolean(question) &&
    (isChoice(question as Question)
      ? draft.length > 0
      : isCloze(question as Question)
        ? hiddenIds.length > 0 && hiddenIds.every((id) => (blankDraft[id] ?? "").trim().length > 0)
        : isTerm(question as Question)
          ? termText.trim().length > 0
          : false);

  useEffect(() => {
    scrollTop();
  }, [feedback?.record.entryId, entry?.entryId]);

  useEffect(() => {
    setDraft([]);
    setBlankDraft({});
    setTermText("");
    setTermHint({ count: 0, revealed: [] });
  }, [entry?.entryId]);

  function submit() {
    if (!question || !entry || !canSubmit) return;
    let selected: string[] = [];
    let hints = 0;
    if (isChoice(question)) selected = draft;
    else if (isCloze(question)) selected = hiddenIds.map((id) => blankDraft[id] ?? "");
    else if (isTerm(question)) {
      selected = [termText];
      hints = termHint.count;
    }
    const res = actions.answerPractice(selected, hints);
    if (!res) return;
    setFeedback({ record: res.record, question: res.question });
  }

  function handleNext() {
    if (session.pending.length === 0) {
      actions.finishPractice();
      return;
    }
    setFeedback(null);
    setDraft([]);
    setBlankDraft({});
    setTermText("");
    setTermHint({ count: 0, revealed: [] });
  }

  function handleTermHint() {
    if (!question || !entry || !isTerm(question)) return;
    const next = nextTermHint(question, termHint);
    setTermHint(next);
    if (next.count >= 3) {
      const res = actions.answerPractice([termText], 3);
      if (res) setFeedback({ record: res.record, question: res.question });
    }
  }

  function pick(id: string) {
    if (!question || !isChoice(question)) return;
    if (question.type === "single") setDraft([id]);
    else setDraft((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || gridOpen) return;
      if (isTypingTarget(e)) return;
      if (feedback) {
        if (e.key === "Enter") {
          e.preventDefault();
          handleNext();
        }
        return;
      }
      if (!question || !entry) return;
      if (e.key === "Enter") {
        if (canSubmit) {
          e.preventDefault();
          submit();
        }
        return;
      }
      if (!isChoice(question)) return;
      const idx = typedIndex(e, entry.optionOrder.length);
      if (idx === null) return;
      e.preventDefault();
      pick(entry.optionOrder[idx]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const cells = practiceCells(session, feedback ? null : entry?.entryId ?? null);
  const typeText = question ? typeLabel(question.type) : "练习题";
  const modeKicker =
    session.source === "wrong" ? "错题重练" : session.ordering === "sequential" ? "顺序刷题" : "随机刷题";
  const progressCurrent = feedback ? plannedDone : entry ? Math.min(plannedDone + 1, session.plannedTotal) : session.plannedTotal;

  let feedbackBlock = null;
  if (feedback) {
    const { record, question: q } = feedback;
    const retryScheduled =
      !record.correct && !record.isRetry && session.pending.some((e) => e.isRetry && e.retryOf === record.entryId);
    let status = "回答正确";
    let tone: "ok" | "no" = "ok";
    if (record.correct && record.isRetry) status = "复测答对 · 已纠正";
    else if (!record.correct && record.isRetry) {
      status = "复测又错 · 待巩固";
      tone = "no";
    } else if (!record.correct) {
      status = "回答错误";
      tone = "no";
    }
    const correctLetters = isChoice(q)
      ? q.answer
          .map((id) => {
            const pos = record.optionOrder.indexOf(id);
            return pos >= 0 ? optionLetter(pos) : "";
          })
          .filter(Boolean)
          .join("、")
      : "";
    const verdict = tone === "ok" ? status : correctLetters ? `${status} · 正确答案 ${correctLetters}` : status;
    const hint = record.correct
      ? record.isRetry
        ? "下一轮它仍会优先出现；在之后的一轮里独立答对，就转为已会。"
        : "继续保持。"
      : retryScheduled
        ? "已安排复测：隔 3 道其他题后，这道题会换一种呈现再出现一次。"
        : "本轮剩余题目不足 3 道，不安排复测；已记为待巩固，下一轮优先。";
    const { lead, detail } = splitExplain(q.explanation);
    const termEval = isTerm(q) ? evaluateTerm(q, record.selected[0] ?? "", record.hintsUsed ?? 0) : null;
    const clozeHidden = isCloze(q) ? (record.hiddenBlankIds?.length ? record.hiddenBlankIds : allBlankIds(q)) : [];

    feedbackBlock = (
      <article class="question-block">
        <div class="q-tags">
          <span class="chip chip-coral">{q.chapterTitle}</span>
          {record.isRetry ? <span class="chip chip-coral">复测</span> : null}
        </div>
        {isChoice(q) ? (
          <>
            <h2 class="q-stem">
              <span class="chip chip-blue stem-type">{typeLabel(q.type)}</span>
              {q.stem}
            </h2>
            <OptionRows question={q} order={record.optionOrder} selected={record.selected} correct={q.answer} />
          </>
        ) : isCloze(q) ? (
          <>
            <div class="q-stem cloze-stem">
              <span class="chip chip-blue stem-type">填空题</span>
              <ClozePrompt question={q} hiddenIds={clozeHidden} mode="review" />
            </div>
            <ClozeFeedbackList question={q} inputs={record.selected} hiddenIds={clozeHidden} />
          </>
        ) : (
          <>
            <h2 class="q-stem">
              <span class="chip chip-blue stem-type">名词解释</span>
              {q.stem}
            </h2>
            <div class="term-answer-card">
              <div class="term-answer-head">
                <h4>标准答案</h4>
                {termEval ? <span class="score-badge">得分 {termEval.score}</span> : null}
              </div>
              <TermTokens
                question={q}
                mode="result"
                matchedIndices={termEval?.matchedIndices}
                gradedIndices={termEval?.gradedIndices}
              />
            </div>
            {record.selected[0]?.trim() ? (
              <p class="term-user-answer">
                <span>你的作答</span>
                {record.selected[0]}
              </p>
            ) : (
              <p class="term-user-answer is-empty">未填写作答</p>
            )}
          </>
        )}
        <div class="explain">
          <div class="explain-head">
            <h4>{isTerm(q) ? "评分" : "判定"}</h4>
            <span class={`verdict ${tone === "ok" ? "is-ok" : "is-bad"}`}>{verdict}</span>
          </div>
          {isTerm(q) ? (
            <div class="term-score-line">
              百分制得分 {termEval?.score ?? 0} · 使用提示 {record.hintsUsed ?? 0} 次
            </div>
          ) : null}
          {lead ? <div class="explain-lead">{lead}</div> : null}
          {detail ? <div class="explain-detail">{detail}</div> : null}
          <p class="feedback-hint">{hint}</p>
        </div>
      </article>
    );
  } else if (question && entry) {
    feedbackBlock = (
      <article class="question-block">
        <div class="q-tags">
          <span class="chip chip-coral">{question.chapterTitle}</span>
          {entry.isRetry ? <span class="chip chip-coral">复测</span> : null}
        </div>
        {entry.isRetry ? (
          <p class="notice-line">
            {isChoice(question) ? "这道题刚才答错过，选项已重新打乱，再选一次。" : "这道题刚才答错过，再试一次。"}
          </p>
        ) : null}
        {isChoice(question) ? (
          <>
            <h2 class="q-stem">
              <span class="chip chip-blue stem-type">{typeLabel(question.type)}</span>
              {question.stem}
            </h2>
            <OptionRows
              question={question}
              order={entry.optionOrder}
              selected={draft}
              interactive
              onPick={pick}
            />
          </>
        ) : isCloze(question) ? (
          <>
            <div class="q-stem cloze-stem">
              <span class="chip chip-blue stem-type">填空题</span>
              <ClozePrompt
                question={question}
                hiddenIds={hiddenIds}
                values={blankDraft}
                onChange={(id, value) => setBlankDraft((prev) => ({ ...prev, [id]: value }))}
                mode="input"
                poolSeed={entry.entryId}
              />
            </div>
            {question.wordBank?.length || question.unordered || (question.randomHide ?? 0) > 0 ? (
              <p class="cloze-note">
                {question.wordBank?.length ? "点击词块填入空格，点击已填的空可取消。" : ""}
                {question.unordered ? "各空填写顺序不限。" : ""}
                {(question.randomHide ?? 0) > 0 ? "本次随机隐藏了部分空位，其余已直接给出。" : ""}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <h2 class="q-stem">
              <span class="chip chip-blue stem-type">名词解释</span>
              {question.stem}
            </h2>
            <TermComposer
              question={question}
              value={termText}
              onInput={setTermText}
              hint={termHint}
              onHint={handleTermHint}
            />
          </>
        )}
      </article>
    );
  } else {
    feedbackBlock = (
      <div class="empty-block">
        <h2>本轮已经做完</h2>
        <button type="button" class="btn btn-primary" onClick={actions.finishPractice}>
          查看结算
        </button>
      </div>
    );
  }

  return (
    <section class="view view-practice view-anim">
      <div class="view-inner">
        <header class="quiz-head">
          <div class="quiz-left">
            <span class="kicker kicker-coral">
              {entry?.isRetry ? "复测" : modeKicker} · {typeText}
            </span>
          </div>
          <div class="quiz-progress">
            <b>{pad2(progressCurrent)}</b>
            <span>/ {pad2(session.plannedTotal)}</span>
          </div>
        </header>
        <div class="dot-rule" />

        {feedbackBlock}

        {feedback ? (
          <div class="q-actions">
            <button type="button" class="btn btn-ghost" onClick={() => setGridOpen(true)}>
              <Icon name="grid" />
              <span>答题卡</span>
            </button>
            <div class="q-actions-right">
              <span class="key-hint">Enter</span>
              <button type="button" class="btn btn-primary is-next" onClick={handleNext}>
                <span>{session.pending.length === 0 ? "查看结算" : "下一题"}</span>
                <Icon name="go" />
              </button>
            </div>
          </div>
        ) : question && entry ? (
          <div class="q-actions">
            <button type="button" class="btn btn-ghost" onClick={() => setGridOpen(true)}>
              <Icon name="grid" />
              <span>答题卡</span>
            </button>
            <div class="q-actions-right">
              <span class="key-hint">Enter</span>
              <button type="button" class="btn btn-primary" disabled={!canSubmit} onClick={submit}>
                确认答案
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {gridOpen ? (
        <GridOverlay
          title="答题卡"
          cells={cells}
          note="刷题时这里只查看进度，不能跳题；本轮结束后可用于复盘。"
          onClose={() => setGridOpen(false)}
        />
      ) : null}

      {feedback ? (
        <SoftkeyBar
          center={{
            label: session.pending.length === 0 ? "查看结算" : "下一题",
            onClick: handleNext,
            accent: true,
          }}
        />
      ) : (
        <SoftkeyBar
          left={{ label: "菜单", onClick: () => props.onMenu?.() }}
          right={{ label: "退出", onClick: actions.exitSession, title: "退出并保留本轮" }}
        />
      )}
    </section>
  );
}

function examCells(session: ActiveSession, catalog: CatalogView): GridCell[] {
  const answers = session.answers ?? {};
  return session.planned.map((e, idx) => {
    const q = catalog.questions.get(e.questionKey);
    const selected = answers[e.entryId] ?? [];
    const answered = q ? isQuestionAnswered(q, selected) : selected.length > 0;
    return {
      index: idx,
      state: answered ? "answered" : "todo",
      title: `第 ${idx + 1} 题：${answered ? "已作答" : "未作答"}`,
    };
  });
}

function ExamView(props: { session: ActiveSession; catalog: CatalogView; actions: SessionActions }) {
  const { session, catalog, actions } = props;
  const [gridOpen, setGridOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const currentIndex = session.currentIndex ?? 0;
  const entry = session.planned[currentIndex];
  const question = entry ? catalog.questions.get(entry.questionKey) : undefined;
  const answers = session.answers ?? {};
  const selected = entry ? answers[entry.entryId] ?? [] : [];
  const hiddenIds =
    entry && question && isCloze(question)
      ? entry.hiddenBlankIds?.length
        ? entry.hiddenBlankIds
        : allBlankIds(question)
      : [];
  const answeredCount = session.planned.filter((e) => {
    const q = catalog.questions.get(e.questionKey);
    const sel = answers[e.entryId] ?? [];
    return q ? isQuestionAnswered(q, sel) : sel.length > 0;
  }).length;
  const unanswered = session.planned.length - answeredCount;
  const termHint: TermHintState = entry ? session.termHints?.[entry.entryId] ?? { count: 0, revealed: [] } : { count: 0, revealed: [] };

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    scrollTop();
  }, [currentIndex]);

  function pick(id: string) {
    if (!entry || !question || !isChoice(question)) return;
    if (question.type === "single") actions.setExamAnswer(entry.entryId, [id]);
    else actions.setExamAnswer(entry.entryId, selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }

  function setClozeValue(blankId: string, value: string) {
    if (!entry || !question || !isCloze(question)) return;
    const values = blankValuesFromInputs(hiddenIds, selected);
    values[blankId] = value;
    actions.setExamAnswer(entry.entryId, inputsFromBlankValues(hiddenIds, values));
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || gridOpen || confirmOpen) return;
      if (isTypingTarget(e)) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        actions.setExamIndex(currentIndex - 1);
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        actions.setExamIndex(currentIndex + 1);
        return;
      }
      if (!entry || !question || !isChoice(question)) return;
      const idx = typedIndex(e, entry.optionOrder.length);
      if (idx === null) return;
      e.preventDefault();
      pick(entry.optionOrder[idx]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!entry || !question) return null;
  const typeText = typeLabel(question.type);
  const elapsed = formatDuration(now - session.createdAt);
  const examKicker = session.ordering === "sequential" ? "顺序模拟考" : "随机模拟考";
  const pagerHint = isChoice(question)
    ? question.type === "single"
      ? "选中即记录，交卷前可改。"
      : "选出全部答案，交卷前可改。"
    : isCloze(question)
      ? question.wordBank?.length
        ? "点击词块填入空格，可跳题，交卷前可改。"
        : "在空格里填写答案，可跳题，交卷前可改。"
      : "写出你的理解；可用提示（会降低得分），交卷前可改。";

  return (
    <section class="view view-practice view-exam view-anim">
      <div class="view-inner">
        <header class="quiz-head">
          <div class="quiz-left">
            <span class="kicker kicker-coral">
              {examKicker} · {typeText}
            </span>
          </div>
          <div class="quiz-progress">
            <b>{pad2(currentIndex + 1)}</b>
            <span>/ {pad2(session.plannedTotal)}</span>
          </div>
        </header>
        <div class="dot-rule" />

        <article class="question-block">
          <div class="q-tags">
            <span class="chip chip-coral">{question.chapterTitle}</span>
            <span class="chip chip-blue">{elapsed}</span>
            <span class="chip chip-coral">未答 {unanswered}</span>
          </div>
          {isChoice(question) ? (
            <>
              <h2 class="q-stem">
                <span class="chip chip-blue stem-type">{typeText}</span>
                {question.stem}
              </h2>
              <OptionRows question={question} order={entry.optionOrder} selected={selected} interactive onPick={pick} />
            </>
          ) : isCloze(question) ? (
            <>
              <div class="q-stem cloze-stem">
                <span class="chip chip-blue stem-type">{typeText}</span>
                <ClozePrompt
                  question={question}
                  hiddenIds={hiddenIds}
                  values={blankValuesFromInputs(hiddenIds, selected)}
                  onChange={setClozeValue}
                  mode="input"
                  poolSeed={entry.entryId}
                />
              </div>
              {question.wordBank?.length || question.unordered || (question.randomHide ?? 0) > 0 ? (
                <p class="cloze-note">
                  {question.wordBank?.length ? "点击词块填入空格，点击已填的空可取消。" : ""}
                  {question.unordered ? "各空填写顺序不限。" : ""}
                  {(question.randomHide ?? 0) > 0 ? "本次随机隐藏了部分空位，其余已直接给出。" : ""}
                </p>
              ) : null}
            </>
          ) : (
            <>
              <h2 class="q-stem">
                <span class="chip chip-blue stem-type">{typeText}</span>
                {question.stem}
              </h2>
              <TermComposer
                question={question}
                value={selected[0] ?? ""}
                onInput={(value) => actions.setExamAnswer(entry.entryId, [value])}
                hint={termHint}
                onHint={() => actions.useExamTermHint(entry.entryId)}
              />
            </>
          )}
          <div class="exam-pager">
            <button
              type="button"
              class="btn btn-ghost"
              disabled={currentIndex <= 0}
              onClick={() => actions.setExamIndex(currentIndex - 1)}
            >
              <Icon name="chevronLeft" size={18} />
              <span>上一题</span>
            </button>
            <span class="pager-hint">{pagerHint}</span>
            <button
              type="button"
              class="btn btn-ghost"
              disabled={currentIndex >= session.planned.length - 1}
              onClick={() => actions.setExamIndex(currentIndex + 1)}
            >
              <span>下一题</span>
              <Icon name="chevronRight" size={18} />
            </button>
          </div>
          <div class="q-actions">
            <button type="button" class="btn btn-ghost" onClick={() => setGridOpen(true)}>
              <Icon name="grid" />
              <span>答题卡</span>
            </button>
            <button type="button" class="btn btn-primary" onClick={() => setConfirmOpen(true)}>
              交卷
            </button>
          </div>
        </article>
      </div>

      {gridOpen ? (
        <GridOverlay
          title="答题卡"
          cells={examCells(session, catalog)}
          mode="exam"
          interactive
          note="点题号可以跳题；交卷前答案都能改。"
          onSelect={(idx) => {
            actions.setExamIndex(idx);
            setGridOpen(false);
          }}
          onClose={() => setGridOpen(false)}
        />
      ) : null}

      {confirmOpen ? (
        <Dialog
          title="确认交卷"
          onClose={() => setConfirmOpen(false)}
          footer={
            <>
              <button type="button" class="btn btn-ghost" onClick={() => setConfirmOpen(false)}>
                继续检查
              </button>
              <button
                type="button"
                class="btn btn-primary"
                onClick={() => {
                  setConfirmOpen(false);
                  actions.submitExam();
                }}
              >
                确认交卷
              </button>
            </>
          }
        >
          <p class="dialog-text">
            {unanswered > 0 ? `还有 ${unanswered} 题未作答，未作答按答错处理。` : "全部题目都已作答。"}
            交卷后统一判分，不能再修改答案。
          </p>
        </Dialog>
      ) : null}
    </section>
  );
}

function FlipView(props: { session: ActiveSession; catalog: CatalogView; actions: SessionActions; onMenu?: () => void }) {
  const { session, catalog, actions } = props;
  const entry = session.pending[0];
  const question = entry ? catalog.questions.get(entry.questionKey) : undefined;
  const phase = session.phase ?? "ask";
  const doneCount = session.done.filter((r) => !r.isRetry).length;
  const [leaving, setLeaving] = useState<null | "left" | "right">(null);
  const [entering, setEntering] = useState(false);
  const rateTimer = useRef<number | null>(null);

  useEffect(() => {
    setLeaving(null);
    scrollTop();
    if (!entering) return;
    const t = window.setTimeout(() => setEntering(false), 280);
    return () => window.clearTimeout(t);
  }, [entry?.entryId]);

  useEffect(
    () => () => {
      if (rateTimer.current !== null) window.clearTimeout(rateTimer.current);
    },
    [],
  );

  function rate(direction: "left" | "right") {
    if (leaving) return;
    const apply = () => actions.rateFlip(direction === "left" ? "unknown" : "known");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      apply();
      return;
    }
    setLeaving(direction);
    rateTimer.current = window.setTimeout(() => {
      rateTimer.current = null;
      setEntering(true);
      apply();
    }, 340);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e)) return;
      if (phase === "ask") {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          actions.revealFlip();
        }
      } else {
        if (e.key === "1" || e.key === "ArrowLeft") {
          e.preventDefault();
          rate("left");
        } else if (e.key === "2" || e.key === "ArrowRight" || e.key === "Enter") {
          e.preventDefault();
          rate("right");
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!entry || !question) {
    return (
      <section class="view view-flip view-anim">
        <div class="view-inner">
          <div class="empty-block">
            <h2>本轮翻卡已经结束</h2>
            <button type="button" class="btn btn-primary" onClick={actions.finishPractice}>
              查看小结
            </button>
          </div>
        </div>
        <SoftkeyBar
          left={{ label: "菜单", onClick: () => props.onMenu?.() }}
          right={{ label: "退出", onClick: actions.exitSession }}
        />
      </section>
    );
  }

  const typeText = typeLabel(question.type);
  const progressCurrent = Math.min(doneCount + 1, session.plannedTotal);
  const cardClass = ["flip-card", phase === "answer" ? (leaving ? "is-back" : "is-back reveal") : "is-front"];
  if (isTerm(question)) cardClass.push("is-term");
  if (leaving === "left") cardClass.push("is-leaving-left");
  if (leaving === "right") cardClass.push("is-leaving-right");
  if (entering) cardClass.push("is-arriving");
  const { lead, detail } = splitExplain(question.explanation);
  const map = isChoice(question) ? new Map(question.options.map((o) => [o.id, o.text])) : new Map<string, string>();
  const correct = isChoice(question) ? new Set(question.answer) : new Set<string>();

  return (
    <section class="view view-flip view-anim">
      <div class="view-inner">
        <header class="quiz-head">
          <div class="quiz-left">
            <span class="kicker kicker-coral">翻卡速刷</span>
          </div>
          <div class="quiz-progress">
            <b>{pad2(progressCurrent)}</b>
            <span>/ {pad2(session.plannedTotal)}</span>
          </div>
        </header>
        <div class="dot-rule" />

        <div class="flip-wrap">
          <article class={cardClass.join(" ")} key={entry.entryId}>
            <div class="flip-top">
              <span class="chip chip-coral">{question.chapterTitle}</span>
              {entry.isRetry ? <span class="chip chip-coral">回看</span> : null}
            </div>
            {phase === "ask" ? (
              isChoice(question) ? (
                <>
                  <h2 class="flip-stem">
                    <span class="chip chip-blue stem-type">{typeText}</span>
                    {question.stem}
                  </h2>
                  <div class="flip-options">
                    {entry.optionOrder.map((id, idx) => (
                      <div class="flip-opt" key={id}>
                        <span class="opt-badge sm">{optionLetter(idx)}</span>
                        <span class="opt-text">{map.get(id) ?? id}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : isCloze(question) ? (
                <div class="flip-stem cloze-flip-stem">
                  <span class="chip chip-blue stem-type">{typeText}</span>
                  <ClozePrompt question={question} mode="blank" />
                  {question.unordered ? <p class="cloze-note">各空顺序不限。</p> : null}
                </div>
              ) : (
                <>
                  <h2 class="flip-stem">
                    <span class="chip chip-blue stem-type">{typeText}</span>
                    {question.stem}
                  </h2>
                  <p class="flip-term-prompt">在脑中回忆它的定义要点，翻面核对。</p>
                </>
              )
            ) : (
              <>
                <div class="flip-back-stem">
                  <span class="chip chip-blue stem-type">{typeText}</span>
                  {isChoice(question) ? (
                    question.stem
                  ) : isCloze(question) ? (
                    <ClozePrompt question={question} mode="blank" />
                  ) : (
                    question.stem
                  )}
                </div>
                {isChoice(question) ? (
                  <div class="flip-answer">
                    <h4>正确答案</h4>
                    {entry.optionOrder
                      .filter((id) => correct.has(id))
                      .map((id) => (
                        <div class="ans-row" key={id}>
                          <span class="opt-badge">{optionLetter(entry.optionOrder.indexOf(id))}</span>
                          <span class="ans-text">{map.get(id) ?? id}</span>
                          <Icon name="tick" />
                        </div>
                      ))}
                  </div>
                ) : isCloze(question) ? (
                  <div class="flip-answer">
                    <h4>正确答案</h4>
                    <ClozeAnswerList question={question} />
                  </div>
                ) : (
                  <div class="flip-answer term-flip-answer">
                    <h4>标准答案</h4>
                    <TermTokens question={question} mode="levels" />
                  </div>
                )}
                {lead || detail ? (
                  <div class="explain in-card">
                    <div class="explain-head">
                      <h4>解析</h4>
                    </div>
                    {lead ? <div class="explain-lead">{lead}</div> : null}
                    {detail ? <div class="explain-detail">{detail}</div> : null}
                  </div>
                ) : null}
              </>
            )}
          </article>

          <div class="flip-under">
            {phase === "ask" ? (
              <button type="button" class="btn btn-reveal" onClick={actions.revealFlip}>
                <Icon name="eye" />
                <span>显示答案</span>
              </button>
            ) : (
              <div class="flip-rate">
                <button
                  type="button"
                  class="btn btn-no"
                  disabled={leaving !== null}
                  onClick={() => rate("left")}
                >
                  <Icon name="cross" />
                  <span>不会</span>
                </button>
                <button
                  type="button"
                  class="btn btn-yes"
                  disabled={leaving !== null}
                  onClick={() => rate("right")}
                >
                  <Icon name="check" />
                  <span>会</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {phase === "ask" ? (
        <SoftkeyBar
          left={{ label: "菜单", onClick: () => props.onMenu?.() }}
          center={{ label: "显示答案", onClick: actions.revealFlip, accent: true, title: "空格 / Enter" }}
          right={{ label: "退出", onClick: actions.exitSession, title: "退出并保留本轮" }}
        />
      ) : (
        <SoftkeyBar
          left={{ label: "不会", onClick: () => rate("left"), title: "1 / ←", disabled: leaving !== null }}
          right={{ label: "会", onClick: () => rate("right"), title: "2 / →", disabled: leaving !== null }}
        />
      )}
    </section>
  );
}

export function SessionView(props: {
  session: ActiveSession;
  catalog: CatalogView;
  actions: SessionActions;
  onMenu?: () => void;
}) {
  if (props.session.kind === "exam") return <ExamView {...props} />;
  if (props.session.kind === "flip") return <FlipView {...props} />;
  return <PracticeView {...props} />;
}
