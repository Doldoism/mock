import { useEffect, useState } from "preact/hooks";
import type { ActiveSession, CatalogView, DoneRecord, Question, Rating } from "../types";
import { formatDuration, sessionModeLabel } from "../lib/logic";
import { Dialog, SoftkeyBar, optionLetter } from "../components/ui";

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
  document.querySelector(".view-body")?.scrollTo({ top: 0 });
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
    <div class="option-list" role={props.interactive ? "group" : undefined}>
      {props.order.map((id, idx) => {
        const isSel = selected.has(id);
        const isCorrect = showCorrect && correct.has(id);
        const cls = ["option-row"];
        if (props.interactive) cls.push("is-interactive");
        if (isSel) cls.push("is-selected");
        if (isCorrect) cls.push("is-correct");
        if (showCorrect && isSel && !isCorrect) cls.push("is-wrong");
        const inner = (
          <>
            <span class="option-letter">{optionLetter(idx)}</span>
            <span class="option-text">{map.get(id) ?? id}</span>
            {showCorrect && isCorrect ? <span class="option-mark">✓</span> : null}
            {showCorrect && isSel && !isCorrect ? <span class="option-mark is-wrong">×</span> : null}
          </>
        );
        return props.interactive ? (
          <button key={id} type="button" class={cls.join(" ")} onClick={() => props.onPick?.(id)}>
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
  interactive?: boolean;
  onSelect?: (index: number) => void;
  onClose: () => void;
}) {
  return (
    <Dialog title={props.title} onClose={props.onClose}>
      <div class={`test-grid ${props.interactive ? "is-interactive" : ""}`}>
        {props.cells.map((c) => {
          const content = String(c.index + 1).padStart(2, "0");
          return props.interactive ? (
            <button
              key={c.index}
              type="button"
              class={`test-cell is-${c.state}`}
              title={c.title}
              onClick={() => props.onSelect?.(c.index)}
            >
              {content}
            </button>
          ) : (
            <span key={c.index} class={`test-cell is-${c.state}`} title={c.title}>
              {content}
            </span>
          );
        })}
      </div>
      <p class="dialog-note">{props.note}</p>
      <div class="grid-legend">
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
  const retryDone = session.done.filter((r) => r.isRetry).length;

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

  return (
    <div class="view is-session">
      <div class="view-body session-body">
        <div class="session-meta">
          <span>
            {session.scopeLabel} · 刷题
            {retryDone > 0 ? ` · 复测 ${retryDone}` : ""}
          </span>
          <span>
            {feedback ? `第 ${plannedDone} 题已作答` : entry ? (entry.isRetry ? "复测" : `第 ${plannedDone + 1} 题`) : "本轮结束"} / {session.plannedTotal}
          </span>
        </div>

        {feedback ? (
          <FeedbackPanel
            feedback={feedback}
            session={session}
            plannedDone={plannedDone}
            onNext={handleNext}
          />
        ) : question && entry ? (
          <article class="question-block">
            <div class="question-tags">
              <span class="tag is-type">{question.type === "single" ? "单选题" : "多选题"}</span>
              <span class="tag">{question.chapterTitle}</span>
              {entry.isRetry ? <span class="tag is-accent">复测</span> : null}
            </div>
            {entry.isRetry ? <p class="notice-line">这道题刚才答错过，选项已重新打乱，再选一次。</p> : null}
            <h1 class="question-stem">{question.stem}</h1>
            <OptionRows
              question={question}
              order={entry.optionOrder}
              selected={draft}
              interactive
              onPick={pick}
            />
            <p class="input-hint">
              {question.type === "single" ? "点选一个选项，然后按右下角「确认答案」。" : "选出全部正确选项，然后按右下角「确认答案」。"}
            </p>
          </article>
        ) : (
          <div class="empty-block">
            <h2>本轮已经做完</h2>
            <button type="button" class="btn btn-primary" onClick={actions.finishPractice}>
              查看结算
            </button>
          </div>
        )}
      </div>

      <SoftkeyBar
        left={{ label: "退出", onClick: () => actions.exitSession(), title: "退出并保留本轮（Esc）" }}
        center={{ label: "答题卡", onClick: () => setGridOpen(true) }}
        right={
          feedback
            ? { label: session.pending.length === 0 ? "查看结算" : "下一题", onClick: handleNext, title: "Enter" }
            : { label: "确认答案", onClick: () => submit(draft), disabled: draft.length === 0 || !question, title: "Enter" }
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
    </div>
  );
}

function FeedbackPanel(props: {
  feedback: { record: DoneRecord; question: Question };
  session: ActiveSession;
  plannedDone: number;
  onNext: () => void;
}) {
  const { record, question } = props.feedback;
  const retryScheduled = !record.correct && !record.isRetry && props.session.pending.some((e) => e.isRetry && e.retryOf === record.entryId);

  let status = "回答正确";
  let tone = "ok";
  if (record.correct && record.isRetry) status = "复测答对 · 已纠正";
  else if (!record.correct && record.isRetry) {
    status = "复测又错 · 待巩固";
    tone = "no";
  } else if (!record.correct) {
    status = "回答错误";
    tone = "no";
  }

  const hint = record.correct
    ? record.isRetry
      ? "下一轮它仍会优先出现；在之后的一轮里独立答对，就转为已会。"
      : "继续保持。"
    : retryScheduled
      ? "已安排复测：隔 3 道其他题后，这道题会换顺序再出现一次。"
      : "本轮剩余题目不足 3 道，不安排复测；已记为待巩固，下一轮优先。";

  const answerText = (ids: readonly string[]) =>
    ids.length === 0
      ? "未作答"
      : ids.map((id) => `${optionLetter(record.optionOrder.indexOf(id))}. ${question.options.find((o) => o.id === id)?.text ?? id}`).join("；");

  return (
    <article class="question-block">
      <div class="feedback-head">
        <span class={`result-badge is-${tone}`}>{status}</span>
        <span class="tag">{question.chapterTitle}</span>
        {record.isRetry ? <span class="tag is-accent">复测</span> : null}
      </div>
      <h1 class="question-stem">{question.stem}</h1>
      <OptionRows
        question={question}
        order={record.optionOrder}
        selected={record.selected}
        correct={question.answer}
      />
      <div class={`answer-panel is-${tone}`}>
        <p>
          <span>你的答案</span>
          <strong>{answerText(record.selected)}</strong>
        </p>
        <p>
          <span>正确答案</span>
          <strong>{answerText(question.answer)}</strong>
        </p>
      </div>
      <p class="feedback-hint">{hint}</p>
      <section class="explain-box">
        <h2>解析</h2>
        <p>{question.explanation || "这道题暂时没有解析。"}</p>
      </section>
    </article>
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

  return (
    <div class="view is-session">
      <div class="view-body session-body">
        <div class="session-meta">
          <span>
            {session.scopeLabel} · 模拟考
          </span>
          <span>
            {formatDuration(now - session.createdAt)} · 未答 {unanswered}
          </span>
        </div>

        <article class="question-block">
          <div class="question-tags">
            <span class="tag is-type">{question.type === "single" ? "单选题" : "多选题"}</span>
            <span class="tag">{question.chapterTitle}</span>
            <span class="tag is-count">
              第 {currentIndex + 1} / {session.plannedTotal} 题
            </span>
          </div>
          <h1 class="question-stem">{question.stem}</h1>
          <OptionRows
            question={question}
            order={entry.optionOrder}
            selected={selected}
            interactive
            onPick={pick}
          />
          <div class="exam-pager">
            <button
              type="button"
              class="btn btn-ghost"
              disabled={currentIndex <= 0}
              onClick={() => actions.setExamIndex(currentIndex - 1)}
            >
              ‹ 上一题
            </button>
            <span class="pager-hint">{question.type === "single" ? "选中即记录，交卷前可改。" : "选出全部答案，交卷前可改。"}</span>
            <button
              type="button"
              class="btn btn-ghost"
              disabled={currentIndex >= session.planned.length - 1}
              onClick={() => actions.setExamIndex(currentIndex + 1)}
            >
              下一题 ›
            </button>
          </div>
        </article>
      </div>

      <SoftkeyBar
        left={{ label: "退出", onClick: () => actions.exitSession(), title: "退出并保留本轮" }}
        center={{ label: "答题卡", onClick: () => setGridOpen(true) }}
        right={{ label: "交卷", onClick: () => setConfirmOpen(true) }}
      />

      {gridOpen ? (
        <GridOverlay
          title="答题卡"
          cells={examCells(session)}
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
    </div>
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
      <div class="view is-session">
        <div class="view-body session-body">
          <div class="empty-block">
            <h2>本轮翻卡已经结束</h2>
            <button type="button" class="btn btn-primary" onClick={actions.finishPractice}>
              查看小结
            </button>
          </div>
        </div>
        <SoftkeyBar left={{ label: "退出", onClick: actions.exitSession }} />
      </div>
    );
  }

  const map = new Map(question.options.map((o) => [o.id, o.text]));
  const correct = new Set(question.answer);
  const cardClass = ["flip-card", phase === "answer" ? "is-back" : "is-front"];
  if (leaving === "left") cardClass.push("is-leaving-left");
  if (leaving === "right") cardClass.push("is-leaving-right");

  return (
    <div class="view is-session flip-view">
      <div class="view-body flip-body">
        <div class="session-meta">
          <span>
            {session.paperTitle} · 翻卡速刷
          </span>
          <span>{entry.isRetry ? "回看卡" : " "}</span>
        </div>

        <div class="flip-stage">
          <article class={cardClass.join(" ")} key={entry.entryId}>
            <div class="flip-card-top">
              <span>{question.type === "single" ? "单选题" : "多选题"}</span>
              <span>
                {doneCount + 1} / {session.plannedTotal}
              </span>
            </div>
            <div class="flip-card-content">
              <h1 class="flip-stem">{question.stem}</h1>
              {phase === "ask" ? (
                <ol class="flip-options">
                  {entry.optionOrder.map((id, idx) => (
                    <li key={id}>
                      <span class="option-letter">{optionLetter(idx)}</span>
                      <span>{map.get(id)}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <>
                  <div class="flip-answer">
                    <span class="flip-answer-label">正确答案</span>
                    {entry.optionOrder
                      .filter((id) => correct.has(id))
                      .map((id) => (
                        <p key={id}>
                          <strong>{optionLetter(entry.optionOrder.indexOf(id))}.</strong> {map.get(id)}
                        </p>
                      ))}
                  </div>
                  <section class="explain-box">
                    <h2>解析</h2>
                    <p>{question.explanation || "这道题暂时没有解析。"}</p>
                  </section>
                </>
              )}
            </div>
            {entry.isRetry ? <div class="flip-retry-flag">回看</div> : null}
          </article>
        </div>
      </div>

      {phase === "ask" ? (
        <SoftkeyBar
          left={{ label: "退出", onClick: actions.exitSession, title: "退出并保留本轮" }}
          center={{ label: "显示答案", onClick: actions.revealFlip, title: "空格 / Enter" }}
        />
      ) : (
        <SoftkeyBar
          left={{ label: "不会", onClick: () => rate("left"), title: "1 / ←", disabled: leaving !== null }}
          right={{ label: "会", onClick: () => rate("right"), title: "2 / →", disabled: leaving !== null }}
        />
      )}
    </div>
  );
}

export function SessionView(props: { session: ActiveSession; catalog: CatalogView; actions: SessionActions }) {
  if (props.session.kind === "exam") return <ExamView {...props} />;
  if (props.session.kind === "flip") return <FlipView {...props} />;
  return <PracticeView {...props} />;
}
