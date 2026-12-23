import { useEffect, useState } from "preact/hooks";
import type { ActiveSession, CatalogView, DoneRecord, Question, Rating } from "../types";
import { formatDuration } from "../lib/logic";
import { Dialog, SoftkeyBar, optionLetter, pad2, splitExplain, typeLabel } from "../components/ui";
import { Icon } from "../components/icons";

export interface SessionActions {
  answerPractice: (selected: string[]) => { record: DoneRecord; question: Question; session: ActiveSession } | null;
  finishPractice: () => void;
  revealFlip: () => void;
  rateFlip: (rating: Rating) => void;
  setExamAnswer: (entryId: string, selected: string[]) => void;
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
  question: Question;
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

function PracticeView(props: { session: ActiveSession; catalog: CatalogView; actions: SessionActions }) {
  const { session, catalog, actions } = props;
  const [feedback, setFeedback] = useState<{ record: DoneRecord; question: Question } | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [gridOpen, setGridOpen] = useState(false);

  const entry = session.pending[0];
  const question = entry ? catalog.questions.get(entry.questionKey) : undefined;
  const plannedDone = session.done.filter((r) => !r.isRetry).length;

  useEffect(() => {
    scrollTop();
  }, [feedback?.record.entryId, entry?.entryId]);

  function submit(selected: string[]) {
    if (!question || !entry || selected.length === 0) return;
    const res = actions.answerPractice(selected);
    if (!res) return;
    setFeedback({ record: res.record, question: res.question });
    setDraft([]);
  }

  function handleNext() {
    if (session.pending.length === 0) {
      actions.finishPractice();
      return;
    }
    setFeedback(null);
    setDraft([]);
  }

  function pick(id: string) {
    if (!question) return;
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
        if (draft.length > 0) {
          e.preventDefault();
          submit(draft);
        }
        return;
      }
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
    session.source === "wrong" ? "错题重练" : session.ordering === "sequential" ? "顺序练习" : "随机练习";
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
    const correctLetters = q.answer
      .map((id) => {
        const pos = record.optionOrder.indexOf(id);
        return pos >= 0 ? optionLetter(pos) : "";
      })
      .filter(Boolean)
      .join("、");
    const verdict = tone === "ok" ? status : `${status} · 正确答案 ${correctLetters}`;
    const hint = record.correct
      ? record.isRetry
        ? "下一轮它仍会优先出现；在之后的一轮里独立答对，就转为已会。"
        : "继续保持。"
      : retryScheduled
        ? "已安排复测：隔 3 道其他题后，这道题会换顺序再出现一次。"
        : "本轮剩余题目不足 3 道，不安排复测；已记为待巩固，下一轮优先。";
    const { lead, detail } = splitExplain(q.explanation);

    feedbackBlock = (
      <article class="question-block">
        <div class="q-tags">
          <span class="chip chip-blue">{typeLabel(q.type)}</span>
          <span class="chip chip-coral">{q.chapterTitle}</span>
          {record.isRetry ? <span class="chip chip-coral">复测</span> : null}
        </div>
        <h2 class="q-stem">{q.stem}</h2>
        <OptionRows question={q} order={record.optionOrder} selected={record.selected} correct={q.answer} />
        <div class="explain">
          <div class="explain-head">
            <h4>解析</h4>
            <span class={`verdict ${tone === "ok" ? "is-ok" : "is-bad"}`}>{verdict}</span>
          </div>
          {lead ? <div class="explain-lead">{lead}</div> : null}
          {detail ? <div class="explain-detail">{detail}</div> : null}
          {!lead && !detail ? <div class="explain-detail">这道题暂时没有解析。</div> : null}
          <p class="feedback-hint">{hint}</p>
        </div>
      </article>
    );
  } else if (question && entry) {
    feedbackBlock = (
      <article class="question-block">
        <div class="q-tags">
          <span class="chip chip-blue">{typeLabel(question.type)}</span>
          <span class="chip chip-coral">{question.chapterTitle}</span>
          {entry.isRetry ? <span class="chip chip-coral">复测</span> : null}
        </div>
        {entry.isRetry ? <p class="notice-line">这道题刚才答错过，选项已重新打乱，再选一次。</p> : null}
        <h2 class="q-stem">{question.stem}</h2>
        <OptionRows
          question={question}
          order={entry.optionOrder}
          selected={draft}
          interactive
          onPick={pick}
        />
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
            <button type="button" class="tile tile-back m-only" aria-label="退出" onClick={() => actions.exitSession()}>
              <Icon name="back" />
            </button>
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
              <button
                type="button"
                class="btn btn-primary"
                disabled={draft.length === 0 || !question}
                onClick={() => submit(draft)}
              >
                确认答案
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <SoftkeyBar
        left={{ label: "退出", onClick: () => actions.exitSession(), title: "退出并保留本轮（Esc）" }}
        center={{ label: "答题卡", onClick: () => setGridOpen(true) }}
        right={
          feedback
            ? {
                label: session.pending.length === 0 ? "查看结算" : "下一题",
                onClick: handleNext,
                title: "Enter",
                primary: true,
                next: session.pending.length > 0,
              }
            : {
                label: "确认答案",
                onClick: () => submit(draft),
                disabled: draft.length === 0 || !question,
                title: "Enter",
                primary: true,
              }
        }
      />

      {gridOpen ? (
        <GridOverlay
          title="答题卡"
          cells={cells}
          note="刷题时这里只查看进度，不能跳题；本轮结束后可用于复盘。"
          onClose={() => setGridOpen(false)}
        />
      ) : null}
    </section>
  );
}

function examCells(session: ActiveSession): GridCell[] {
  const answers = session.answers ?? {};
  return session.planned.map((e, idx) => ({
    index: idx,
    state: (answers[e.entryId]?.length ?? 0) > 0 ? "answered" : "todo",
    title: `第 ${idx + 1} 题：${(answers[e.entryId]?.length ?? 0) > 0 ? "已作答" : "未作答"}`,
  }));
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
  const answeredCount = session.planned.filter((e) => (answers[e.entryId]?.length ?? 0) > 0).length;
  const unanswered = session.planned.length - answeredCount;

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    scrollTop();
  }, [currentIndex]);

  function pick(id: string) {
    if (!entry || !question) return;
    if (question.type === "single") actions.setExamAnswer(entry.entryId, [id]);
    else actions.setExamAnswer(entry.entryId, selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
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
      if (!entry || !question) return;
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

  return (
    <section class="view view-practice view-exam view-anim">
      <div class="view-inner">
        <header class="quiz-head">
          <div class="quiz-left">
            <button type="button" class="tile tile-back m-only" aria-label="退出" onClick={() => actions.exitSession()}>
              <Icon name="back" />
            </button>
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
            <span class="chip chip-blue">{typeText}</span>
            <span class="chip chip-coral">{question.chapterTitle}</span>
            <span class="chip chip-blue">{elapsed}</span>
            <span class="chip chip-coral">未答 {unanswered}</span>
          </div>
          <h2 class="q-stem">{question.stem}</h2>
          <OptionRows question={question} order={entry.optionOrder} selected={selected} interactive onPick={pick} />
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
            <span class="pager-hint">
              {question.type === "single" ? "选中即记录，交卷前可改。" : "选出全部答案，交卷前可改。"}
            </span>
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

      <SoftkeyBar
        left={{ label: "退出", onClick: () => actions.exitSession(), title: "退出并保留本轮" }}
        center={{ label: "答题卡", onClick: () => setGridOpen(true) }}
        right={{ label: "交卷", onClick: () => setConfirmOpen(true), primary: true }}
      />

      {gridOpen ? (
        <GridOverlay
          title="答题卡"
          cells={examCells(session)}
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

function FlipView(props: { session: ActiveSession; catalog: CatalogView; actions: SessionActions }) {
  const { session, catalog, actions } = props;
  const entry = session.pending[0];
  const question = entry ? catalog.questions.get(entry.questionKey) : undefined;
  const phase = session.phase ?? "ask";
  const doneCount = session.done.filter((r) => !r.isRetry).length;
  const [leaving, setLeaving] = useState<null | "left" | "right">(null);

  useEffect(() => {
    setLeaving(null);
    scrollTop();
  }, [entry?.entryId]);

  function rate(direction: "left" | "right") {
    if (leaving) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      actions.rateFlip(direction === "left" ? "unknown" : "known");
      return;
    }
    setLeaving(direction);
    window.setTimeout(() => {
      actions.rateFlip(direction === "left" ? "unknown" : "known");
    }, 200);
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
        <SoftkeyBar left={{ label: "退出", onClick: actions.exitSession }} />
      </section>
    );
  }

  const map = new Map(question.options.map((o) => [o.id, o.text]));
  const correct = new Set(question.answer);
  const typeText = typeLabel(question.type);
  const progressCurrent = Math.min(doneCount + 1, session.plannedTotal);
  const cardClass = ["flip-card", phase === "answer" ? "is-back reveal" : "is-front"];
  if (leaving === "left") cardClass.push("is-leaving-left");
  if (leaving === "right") cardClass.push("is-leaving-right");
  const { lead, detail } = splitExplain(question.explanation);

  return (
    <section class="view view-flip view-anim">
      <div class="view-inner">
        <header class="quiz-head">
          <div class="quiz-left">
            <button type="button" class="tile tile-back m-only" aria-label="退出" onClick={actions.exitSession}>
              <Icon name="back" />
            </button>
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
              <span class="chip chip-blue">{typeText}</span>
              <span class="chip chip-coral">{question.chapterTitle}</span>
              {entry.isRetry ? <span class="chip chip-coral">回看</span> : null}
            </div>
            {phase === "ask" ? (
              <>
                <h2 class="flip-stem">{question.stem}</h2>
                <div class="flip-options">
                  {entry.optionOrder.map((id, idx) => (
                    <div class="flip-opt" key={id}>
                      <span class="opt-badge sm">{optionLetter(idx)}</span>
                      <span class="opt-text">{map.get(id) ?? id}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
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
                <div class="explain in-card">
                  <div class="explain-head">
                    <h4>解析</h4>
                  </div>
                  {lead ? <div class="explain-lead">{lead}</div> : null}
                  {detail ? <div class="explain-detail">{detail}</div> : null}
                  {!lead && !detail ? <div class="explain-detail">这道题暂时没有解析。</div> : null}
                </div>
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
          left={{ label: "退出", onClick: actions.exitSession, title: "退出并保留本轮" }}
          right={{ label: "显示答案", onClick: actions.revealFlip, title: "空格 / Enter", primary: true }}
        />
      ) : (
        <SoftkeyBar
          left={{ label: "不会", onClick: () => rate("left"), title: "1 / ←", disabled: leaving !== null }}
          right={{ label: "会", onClick: () => rate("right"), title: "2 / →", disabled: leaving !== null, primary: true }}
        />
      )}
    </section>
  );
}

export function SessionView(props: { session: ActiveSession; catalog: CatalogView; actions: SessionActions }) {
  if (props.session.kind === "exam") return <ExamView {...props} />;
  if (props.session.kind === "flip") return <FlipView {...props} />;
  return <PracticeView {...props} />;
}
