import { useState } from "preact/hooks";
import type { CatalogView, DoneRecord, RoundResult } from "../types";
import { formatDuration, percent, sessionModeLabel } from "../lib/logic";
import { Dialog, SoftkeyBar, optionLetter } from "../components/ui";
import { Icon } from "../components/icons";

export interface ResultButton {
  label: string;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}

function reviewInfo(result: RoundResult, entryId: string): { state: "todo" | "correct" | "corrected" | "wrong" | "blank" | "known" | "unknown"; label: string; wrong: boolean } {
  const { session, done } = result;
  const first = done.find((d) => d.entryId === entryId && !d.isRetry);
  const retry = done.find((d) => d.isRetry && d.retryOf === entryId);
  if (session.kind === "flip") {
    if (!first) return { state: "todo", label: "未翻", wrong: false };
    if (first.rating === "known") return { state: "known", label: "会", wrong: false };
    if (retry?.rating === "known") return { state: "corrected", label: "回看后会", wrong: false };
    return { state: "unknown", label: "不会", wrong: true };
  }
  if (!first) return { state: "blank", label: "未作答", wrong: true };
  if (session.kind === "exam" && first.selected.length === 0) return { state: "blank", label: "未作答", wrong: true };
  if (first.correct) return { state: "correct", label: "答对", wrong: false };
  if (retry?.correct) return { state: "corrected", label: "复测纠正", wrong: false };
  return { state: "wrong", label: "待巩固", wrong: true };
}

function ReviewDialog(props: { result: RoundResult; catalog: CatalogView; index: number; onClose: () => void }) {
  const { result, catalog, index } = props;
  const { session, done } = result;
  const entry = session.planned[index];
  const question = entry ? catalog.questions.get(entry.questionKey) : undefined;
  if (!entry || !question) return null;
  const first = done.find((d) => d.entryId === entry.entryId && !d.isRetry);
  const retry = done.find((d) => d.isRetry && d.retryOf === entry.entryId);
  const info = reviewInfo(result, entry.entryId);
  const order = first?.optionOrder ?? entry.optionOrder;
  const selected = session.kind === "flip" ? question.answer : first?.selected ?? [];
  const correct = new Set(question.answer);
  const sel = new Set(selected);
  const map = new Map(question.options.map((o) => [o.id, o.text]));

  const answerText = (ids: readonly string[]) =>
    ids.length === 0
      ? "未作答"
      : ids.map((id) => `${optionLetter(order.indexOf(id))}. ${map.get(id) ?? id}`).join("；");

  let note = "";
  if (session.kind === "flip") {
    note = first
      ? first.rating === "known"
        ? "首次自评：会。"
        : retry
          ? `首次自评：不会；回看后：${retry.rating === "known" ? "会" : "不会"}。`
          : "首次自评：不会；本轮末尾不足 3 张，留到下一轮。"
      : "本题未翻。";
  } else if (session.kind === "exam") {
    note = !first || first.selected.length === 0 ? "未作答，按答错处理。" : first.correct ? "模拟考答对。" : "模拟考答错，已记入错题本。";
  } else if (!first) {
    note = "本题未作答。";
  } else if (first.correct) {
    note = "首次答对。";
  } else if (retry?.correct) {
    note = "首次答错，复测答对：记为已纠正，下一轮仍优先出现。";
  } else if (retry) {
    note = "首次答错，复测又错：记为待巩固。";
  } else {
    note = "首次答错；本轮末尾不足 3 题，未安排复测，记为待巩固。";
  }

  return (
    <Dialog title={`复盘 · 第 ${index + 1} 题`} onClose={props.onClose}>
      <div class="review-dialog">
        <div class="question-tags">
          <span class="tag is-type">{question.type === "single" ? "单选题" : "多选题"}</span>
          <span class="tag">{question.chapterTitle}</span>
          <span class={`tag ${info.wrong ? "is-accent" : ""}`}>{info.label}</span>
        </div>
        <h3 class="review-stem">{question.stem}</h3>
        <div class="option-list">
          {order.map((id, idx) => {
            const isSel = sel.has(id);
            const isCorrect = correct.has(id);
            const cls = ["option-row"];
            if (session.kind === "flip") {
              if (isCorrect) cls.push("is-correct");
            } else {
              if (isCorrect) cls.push("is-correct");
              if (isSel && !isCorrect) cls.push("is-wrong");
              if (isSel && isCorrect) cls.push("is-selected");
            }
            return (
              <div key={id} class={cls.join(" ")}>
                <span class="option-letter">{optionLetter(idx)}</span>
                <span class="option-text">{map.get(id) ?? id}</span>
                {isCorrect ? <span class="option-mark">✓</span> : null}
                {session.kind !== "flip" && isSel && !isCorrect ? <span class="option-mark is-wrong">×</span> : null}
              </div>
            );
          })}
        </div>
        {session.kind !== "flip" ? (
          <div class={`answer-panel is-${info.wrong ? "no" : "ok"}`}>
            <p>
              <span>你的答案</span>
              <strong>{answerText(selected)}</strong>
            </p>
            <p>
              <span>正确答案</span>
              <strong>{answerText(question.answer)}</strong>
            </p>
          </div>
        ) : null}
        <p class="feedback-hint">{note}</p>
        <section class="explain-box">
          <h2>解析</h2>
          <p>{question.explanation || "这道题暂时没有解析。"}</p>
        </section>
      </div>
    </Dialog>
  );
}

export function ResultView(props: {
  result: RoundResult;
  catalog: CatalogView;
  buttons: ResultButton[];
  onBackToPaper: () => void;
}) {
  const { result, catalog, buttons } = props;
  const { session, done, summary } = result;
  const [gridOpen, setGridOpen] = useState(false);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);

  const allCells = session.planned.map((entry, idx) => ({ idx, info: reviewInfo(result, entry.entryId) }));
  // 本轮错题包含首次答错但已被复测纠正的题（仍值得复盘）；只看仍待巩固的题会让人误以为没有错题。
  const wrongCells = allCells.filter((c) => ["wrong", "blank", "unknown", "corrected"].includes(c.info.state));
  const mode = sessionModeLabel(session);

  const gridCellState = (s: string) => s;
  const answerText = (questionId: string, ids: readonly string[], order: readonly string[]) => {
    const q = catalog.questions.get(questionId);
    if (!q) return ids.join("、");
    const map = new Map(q.options.map((o) => [o.id, o.text]));
    if (ids.length === 0) return "未作答";
    return ids.map((id) => `${optionLetter(order.indexOf(id))}. ${map.get(id) ?? id}`).join("；");
  };
  void answerText;

  return (
    <div class="view">
      <div class="view-body">
        <header class="page-head result-head">
          <p class="page-context">
            {session.paperTitle} · {session.scopeLabel} · {mode}
          </p>
          <h1>{summary.kind === "exam" ? "模拟考已批改" : summary.kind === "flip" ? "翻卡结束" : "刷题结束"}</h1>
        </header>

        <div class="result-summary">
          {summary.kind === "practice" ? (
            <>
              <div class="result-main-number">
                <strong>{percent(summary.firstCorrect, summary.answered)}%</strong>
                <span>首答正确率（{summary.firstCorrect} / {summary.answered}）</span>
              </div>
              <dl class="result-facts">
                <div>
                  <dt>复测纠正</dt>
                  <dd>{summary.corrected}</dd>
                </div>
                <div>
                  <dt>待巩固</dt>
                  <dd class={summary.stillWrong > 0 ? "is-warn" : ""}>{summary.stillWrong}</dd>
                </div>
                <div>
                  <dt>用时</dt>
                  <dd>{formatDuration(summary.durationMs)}</dd>
                </div>
              </dl>
            </>
          ) : null}
          {summary.kind === "exam" ? (
            <>
              <div class="result-main-number">
                <strong>{percent(summary.firstCorrect, summary.planned)}</strong>
                <span>分（答对 {summary.firstCorrect} / {summary.planned}）</span>
              </div>
              <dl class="result-facts">
                <div>
                  <dt>答错</dt>
                  <dd class="is-warn">{summary.planned - summary.firstCorrect}</dd>
                </div>
                <div>
                  <dt>未作答</dt>
                  <dd>{summary.unanswered}</dd>
                </div>
                <div>
                  <dt>用时</dt>
                  <dd>{formatDuration(summary.durationMs)}</dd>
                </div>
              </dl>
            </>
          ) : null}
          {summary.kind === "flip" ? (
            <p class="flip-summary-line">
              本轮翻完 {summary.answered} 张，首次自评不会 {summary.unknown} 张
              {summary.corrected > 0 ? `，回看后标记会 ${summary.corrected} 张` : ""}。
              <span class="muted-inline">用时 {formatDuration(summary.durationMs)}</span>
            </p>
          ) : null}
        </div>

        {summary.kind === "practice" ? (
          <p class="result-note">首答正确率只算每轮第一次作答；复测答对会记为「已纠正」，不算首答。</p>
        ) : null}
        {summary.kind === "exam" ? <p class="result-note">未作答按答错处理，错题已收进错题本。</p> : null}
        {summary.kind === "flip" ? <p class="result-note">翻卡自评单独记录，不计入刷题或模拟考的正确率。</p> : null}

        {buttons.length > 0 ? (
          <div class="result-actions">
            {buttons.map((b, idx) => (
              <button
                key={b.label}
                type="button"
                class={`action-row ${b.primary ? "is-primary" : ""}`}
                disabled={b.disabled}
                onClick={b.onClick}
              >
                <span>{b.label}</span>
                {b.primary ? <span class="action-key">下一步</span> : null}
                <Icon name="chevronRight" size={18} />
                {idx === 0 && b.primary ? null : null}
              </button>
            ))}
          </div>
        ) : null}

        <section class="result-wrong">
          <div class="section-head">
            <h2>{summary.kind === "flip" ? "本次不会的卡" : "本轮错题"}</h2>
            <span class="section-count">{wrongCells.length} 题</span>
          </div>
          {wrongCells.length === 0 ? (
            <p class="empty-line">{summary.kind === "flip" ? "本轮没有自评不会的卡片。" : "本轮没有错题。"}</p>
          ) : (
            <div class="compact-list">
              {wrongCells.map(({ idx, info }) => {
                const entry = session.planned[idx];
                const q = catalog.questions.get(entry.questionKey);
                if (!q) return null;
                const first = done.find((d) => d.entryId === entry.entryId && !d.isRetry);
                return (
                  <button key={entry.entryId} type="button" class="compact-row" onClick={() => setReviewIndex(idx)}>
                    <span class="compact-no">{String(idx + 1).padStart(2, "0")}</span>
                    <span class="compact-main">
                      <strong>{q.stem}</strong>
                      <span>
                        {info.label}
                        {summary.kind === "practice" && first && !first.correct ? ` · ${first.selected.length === 0 ? "未作答" : "首次答错"}` : ""}
                      </span>
                    </span>
                    <Icon name="chevronRight" size={18} />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <SoftkeyBar
        left={{ label: "返回试卷", onClick: props.onBackToPaper }}
        center={{ label: "答题卡", onClick: () => setGridOpen(true) }}
      />

      {gridOpen ? (
        <Dialog title="答题卡 · 点击复盘" onClose={() => setGridOpen(false)}>
          <div class="test-grid is-interactive">
            {allCells.map(({ idx, info }) => (
              <button
                key={idx}
                type="button"
                class={`test-cell is-${gridCellState(info.state)}`}
                title={`第 ${idx + 1} 题：${info.label}`}
                onClick={() => {
                  setGridOpen(false);
                  setReviewIndex(idx);
                }}
              >
                {String(idx + 1).padStart(2, "0")}
              </button>
            ))}
          </div>
          <p class="dialog-note">点任意题号查看该题的答案与解析。</p>
          <div class="grid-legend">
            {summary.kind === "flip" ? (
              <>
                <span>
                  <i class="lg is-known" />
                  会
                </span>
                <span>
                  <i class="lg is-unknown" />
                  不会
                </span>
                <span>
                  <i class="lg is-corrected" />
                  回看后会
                </span>
              </>
            ) : (
              <>
                <span>
                  <i class="lg is-correct" />
                  对
                </span>
                <span>
                  <i class="lg is-corrected" />
                  复测纠正
                </span>
                <span>
                  <i class="lg is-wrong" />
                  错
                </span>
                <span>
                  <i class="lg is-blank" />
                  未答
                </span>
              </>
            )}
          </div>
        </Dialog>
      ) : null}

      {reviewIndex !== null ? (
        <ReviewDialog result={result} catalog={catalog} index={reviewIndex} onClose={() => setReviewIndex(null)} />
      ) : null}
    </div>
  );
}
