import { useState } from "preact/hooks";
import type { CatalogView, DoneRecord, RoundResult } from "../types";
import { formatDuration, percent, sessionModeLabel } from "../lib/logic";
import { allBlankIds, evaluateTerm, isChoice, isCloze, isTerm } from "../lib/questions";
import { Dialog, optionLetter, pad2, splitExplain, typeLabel } from "../components/ui";
import {
  ClozeAnswerList,
  ClozeFeedbackList,
  ClozePrompt,
  TermTokens,
  plainStem,
} from "../components/QuestionBlocks";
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
  if (session.kind === "exam" && !(first.answered ?? first.selected.length > 0)) return { state: "blank", label: "未作答", wrong: true };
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
  const selected = session.kind === "flip" ? [] : first?.selected ?? [];
  const choice = isChoice(question) ? question : null;
  const correct = choice ? new Set(choice.answer) : new Set<string>();
  const sel = new Set(selected);
  const map = choice ? new Map(choice.options.map((o) => [o.id, o.text])) : new Map<string, string>();

  const answerText = (ids: readonly string[]) =>
    ids.length === 0
      ? "未作答"
      : ids.map((id) => `${optionLetter(order.indexOf(id))}. ${map.get(id) ?? id}`).join("；");
  const termEval = isTerm(question) ? evaluateTerm(question, selected[0] ?? "", first?.hintsUsed ?? 0) : null;
  const clozeHidden = isCloze(question) ? (first?.hiddenBlankIds?.length ? first.hiddenBlankIds : allBlankIds(question)) : [];
  const termScoreText = termEval ? `得分 ${termEval.score}% · 使用提示 ${first?.hintsUsed ?? 0} 次` : "";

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
    note =
      !first || !(first.answered ?? first.selected.length > 0)
        ? "未作答，按答错处理。"
        : first.correct
          ? `模拟考答对。${termScoreText}`
          : `模拟考答错，已记入错题本。${termScoreText}`;
  } else if (!first) {
    note = "本题未作答。";
  } else if (first.correct) {
    note = `首次答对。${termScoreText}`;
  } else if (retry?.correct) {
    note = "首次答错，复测答对：记为已纠正，下一轮仍优先出现。";
  } else if (retry) {
    note = "首次答错，复测又错：记为待巩固。";
  } else {
    note = "首次答错；本轮末尾不足 3 题，未安排复测，记为待巩固。";
  }
  const { lead, detail } = splitExplain(question.explanation);

  return (
    <Dialog title={`复盘 · 第 ${index + 1} 题`} onClose={props.onClose}>
      <div class="review-dialog">
        <div class="q-tags">
          <span class="chip chip-coral">{question.chapterTitle}</span>
          <span class={`chip ${info.wrong ? "chip-coral" : "chip-blue"}`}>{info.label}</span>
        </div>
        {choice ? (
          <>
            <h3 class="review-stem">
              <span class="chip chip-blue stem-type">{typeLabel(question.type)}</span>
              {question.stem}
            </h3>
            <div class="options">
              {order.map((id, idx) => {
                const isSel = sel.has(id);
                const isCorrect = correct.has(id);
                const cls = ["opt"];
                if (isCorrect) cls.push("is-correct");
                else if (session.kind !== "flip" && isSel) cls.push("is-wrong");
                else cls.push("is-dim");
                return (
                  <div key={id} class={cls.join(" ")}>
                    <span class="opt-badge">{optionLetter(idx)}</span>
                    <span class="opt-text">{map.get(id) ?? id}</span>
                    {isCorrect ? (
                      <span class="opt-mark is-ok">
                        <Icon name="tick" />
                      </span>
                    ) : null}
                    {session.kind !== "flip" && isSel && !isCorrect ? (
                      <span class="opt-mark is-bad">
                        <Icon name="cross" />
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
            {session.kind !== "flip" ? (
              <div class="answer-panel">
                <p>
                  <span>你的答案</span>
                  <strong>{answerText(selected)}</strong>
                </p>
                <p>
                  <span>正确答案</span>
                  <strong>{answerText(choice.answer)}</strong>
                </p>
              </div>
            ) : null}
          </>
        ) : isCloze(question) ? (
          <>
            <div class="review-stem cloze-stem">
              <span class="chip chip-blue stem-type">{typeLabel(question.type)}</span>
              <ClozePrompt question={question} hiddenIds={clozeHidden} mode="review" />
            </div>
            {session.kind !== "flip" && first ? (
              <ClozeFeedbackList question={question} inputs={selected} hiddenIds={clozeHidden} />
            ) : (
              <ClozeAnswerList question={question} />
            )}
          </>
        ) : isTerm(question) ? (
          <>
            <h3 class="review-stem">
              <span class="chip chip-blue stem-type">{typeLabel(question.type)}</span>
              {question.stem}
            </h3>
            <div class="term-answer-card">
              <div class="term-answer-head">
                <h4>标准答案</h4>
              </div>
              <TermTokens
                question={question}
                mode={termEval ? "result" : "levels"}
                matchedIndices={termEval?.matchedIndices}
                gradedIndices={termEval?.gradedIndices}
              />
            </div>
            {session.kind !== "flip" && selected[0]?.trim() ? (
              <p class="term-user-answer">
                <span>你的作答</span>
                {selected[0]}
              </p>
            ) : null}
          </>
        ) : null}
        <p class="feedback-hint">{note}</p>
        {lead || detail ? (
          <div class="explain">
            <div class="explain-head">
              <h4>解析</h4>
            </div>
            {lead ? <div class="explain-lead">{lead}</div> : null}
            {detail ? <div class="explain-detail">{detail}</div> : null}
          </div>
        ) : null}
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
  const wrongCells = allCells.filter((c) => ["wrong", "blank", "unknown", "corrected"].includes(c.info.state));
  const mode = sessionModeLabel(session);
  const gridCellState = (s: string) => s;

  return (
    <section class="view view-result view-anim">
      <div class="view-inner">
        <header class="view-head">
          <div class="grow">
            <p class="kicker">
              {session.paperTitle} · {session.scopeLabel} · {mode}
            </p>
            <h1 class="title">{summary.kind === "exam" ? "模拟考已批改" : summary.kind === "flip" ? "翻卡结束" : "刷题结束"}</h1>
          </div>
        </header>
        <div class="dot-rule" />

        <section class="result-card">
          {summary.kind === "practice" ? (
            <>
              <div class="result-hero">
                <strong class="result-score slab-dots">{percent(summary.firstCorrect, summary.answered)}%</strong>
                <div class="result-hero-meta">
                  <span class="kicker">首答正确率</span>
                  <p>
                    答对 {summary.firstCorrect} / {summary.answered}
                  </p>
                </div>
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
              <div class="result-hero">
                <strong class="result-score slab-dots">{percent(summary.firstCorrect, summary.planned)}</strong>
                <div class="result-hero-meta">
                  <span class="kicker">模拟考得分（百分制）</span>
                  <p>
                    答对 {summary.firstCorrect} / {summary.planned}
                  </p>
                </div>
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
            <>
              <div class="result-hero">
                <strong class="result-score slab-dots">{pad2(summary.answered)}</strong>
                <div class="result-hero-meta">
                  <span class="kicker">本轮翻完</span>
                  <p>
                    首次自评不会 {summary.unknown} 张
                    {summary.corrected > 0 ? ` · 回看后标记会 ${summary.corrected} 张` : ""}
                  </p>
                </div>
              </div>
              <dl class="result-facts">
                <div>
                  <dt>翻完</dt>
                  <dd>{summary.answered}</dd>
                </div>
                <div>
                  <dt>不会</dt>
                  <dd class={summary.unknown > 0 ? "is-warn" : ""}>{summary.unknown}</dd>
                </div>
                <div>
                  <dt>用时</dt>
                  <dd>{formatDuration(summary.durationMs)}</dd>
                </div>
              </dl>
            </>
          ) : null}
        </section>

        {summary.kind === "practice" ? (
          <p class="result-note">首答正确率只算每轮第一次作答；复测答对会记为「已纠正」，不算首答。</p>
        ) : null}
        {summary.kind === "exam" ? <p class="result-note">未作答按答错处理，错题已收进错题本。</p> : null}
        {summary.kind === "flip" ? <p class="result-note">翻卡自评单独记录，不计入刷题或模拟考的正确率。</p> : null}

        <div class="result-actions">
          {buttons.map((b) => (
            <button
              key={b.label}
              type="button"
              class={`btn ${b.primary ? "btn-primary" : "btn-ghost"} result-action`}
              disabled={b.disabled}
              onClick={b.onClick}
            >
              <span>{b.label}</span>
              <Icon name="go" size={18} />
            </button>
          ))}
          <button type="button" class="btn btn-ghost result-action" onClick={() => setGridOpen(true)}>
            <Icon name="grid" size={18} />
            <span>答题卡</span>
          </button>
        </div>

        <section class="result-wrong">
          <div class="section-head">
            <h2>{summary.kind === "flip" ? "本次不会的卡" : "本轮错题"}</h2>
            <span class="chip chip-blue">{wrongCells.length} 题</span>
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
                    <span class="compact-no slab-dots" aria-hidden="true">
                      {pad2(idx + 1)}
                    </span>
                    <span class="compact-main">
                      <strong>{plainStem(q)}</strong>
                      <span>
                        {info.label}
                        {summary.kind === "practice" && first && !first.correct
                          ? ` · ${!(first.answered ?? first.selected.length > 0) ? "未作答" : "首次答错"}`
                          : ""}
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

      {gridOpen ? (
        <Dialog title="答题卡 · 点击复盘" onClose={() => setGridOpen(false)}>
          <p class="grid-note">点任意题号查看该题的答案与解析。</p>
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
          <div class="grid-sheet is-interactive">
            {allCells.map(({ idx, info }) => (
              <button
                key={idx}
                type="button"
                class={`grid-cell is-${gridCellState(info.state)}`}
                title={`第 ${idx + 1} 题：${info.label}`}
                onClick={() => {
                  setGridOpen(false);
                  setReviewIndex(idx);
                }}
              >
                {pad2(idx + 1)}
              </button>
            ))}
          </div>
        </Dialog>
      ) : null}

      {reviewIndex !== null ? (
        <ReviewDialog result={result} catalog={catalog} index={reviewIndex} onClose={() => setReviewIndex(null)} />
      ) : null}
    </section>
  );
}
