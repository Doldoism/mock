import type { ClozeQuestion, TermHintState, TermQuestion } from "../types";
import { evaluateCloze, isTokenRevealed, shuffledWordBank } from "../lib/questions";
import { Icon } from "./icons";

export function plainStem(question: { type: string; stem: string }): string {
  return question.type === "cloze" ? question.stem.replace(/\{\{[^}]+\}\}/g, "____") : question.stem;
}

function splitClozeStem(stem: string): Array<{ kind: "text"; text: string } | { kind: "blank"; id: string }> {
  const parts: Array<{ kind: "text"; text: string } | { kind: "blank"; id: string }> = [];
  const re = /\{\{([^}]+)\}\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(stem))) {
    if (m.index > last) parts.push({ kind: "text", text: stem.slice(last, m.index) });
    parts.push({ kind: "blank", id: m[1] });
    last = m.index + m[0].length;
  }
  if (last < stem.length) parts.push({ kind: "text", text: stem.slice(last) });
  return parts;
}

export function ClozePrompt(props: {
  question: ClozeQuestion;
  hiddenIds?: readonly string[];
  values?: Record<string, string>;
  onChange?: (id: string, value: string) => void;
  mode: "input" | "review" | "blank";
  /** 词块池打乱顺序的稳定种子（默认题目 key；传入 entryId 可在复测时重新打乱） */
  poolSeed?: string;
}) {
  const { question, mode } = props;
  const blanks = new Map(question.blanks.map((b, i) => [b.id, { blank: b, index: i }]));
  const hidden = new Set(props.hiddenIds ?? question.blanks.map((b) => b.id));
  const pool =
    mode === "input" && question.wordBank?.length
      ? shuffledWordBank(question.wordBank, props.poolSeed ?? question.key ?? question.id)
      : null;
  const usedWords = new Set(
    question.blanks
      .filter((b) => hidden.has(b.id))
      .map((b) => (props.values?.[b.id] ?? "").trim())
      .filter(Boolean),
  );
  function fillWord(word: string) {
    if (!props.onChange || usedWords.has(word)) return;
    const next = question.blanks.find((b) => hidden.has(b.id) && !(props.values?.[b.id] ?? "").trim());
    if (next) props.onChange(next.id, word);
  }
  return (
    <>
      <span class="cloze-prompt">
        {splitClozeStem(question.stem).map((part, i) => {
          if (part.kind === "text") return <span key={`t${i}`}>{part.text}</span>;
          const found = blanks.get(part.id);
          if (!found) return <span key={`b${i}`}>____</span>;
          const { blank, index } = found;
          if (mode === "review") return <span key={blank.id} class="cloze-given is-review">{blank.answers[0]}</span>;
          if (mode === "blank" || !hidden.has(blank.id)) {
            if (mode === "blank") {
              return (
                <span key={blank.id} class="cloze-gap" aria-label={`第 ${index + 1} 空`}>
                  ＿＿
                </span>
              );
            }
            return (
              <span key={blank.id} class="cloze-given">
                {blank.answers[0]}
              </span>
            );
          }
          if (pool) {
            const value = props.values?.[blank.id] ?? "";
            return (
              <button
                key={blank.id}
                type="button"
                class={`cloze-word-slot${value ? "" : " is-empty"}`}
                aria-label={value ? `第 ${index + 1} 空：${value}，点击取消` : `第 ${index + 1} 空`}
                onClick={() => {
                  if (value) props.onChange?.(blank.id, "");
                }}
              >
                {value || `第 ${index + 1} 空`}
              </button>
            );
          }
          return (
            <input
              key={blank.id}
              type="text"
              class="cloze-input"
              value={props.values?.[blank.id] ?? ""}
              placeholder={`第 ${index + 1} 空`}
              aria-label={`第 ${index + 1} 空`}
              autocomplete="off"
              spellcheck={false}
              onInput={(e) => props.onChange?.(blank.id, (e.currentTarget as HTMLInputElement).value)}
            />
          );
        })}
      </span>
      {pool ? (
        <div class="cloze-pool" role="group" aria-label="词块">
          {pool.map((word) => (
            <button
              key={word}
              type="button"
              class="cloze-word"
              disabled={usedWords.has(word)}
              onClick={() => fillWord(word)}
            >
              {word}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}

export function ClozeAnswerList(props: { question: ClozeQuestion; hiddenIds?: readonly string[] }) {
  const { question } = props;
  const hidden = props.hiddenIds ? new Set(props.hiddenIds) : null;
  const rows = question.blanks.filter((b) => !hidden || hidden.has(b.id));
  if (rows.length === 0) return null;
  return (
    <div class="cloze-answer-list">
      {rows.map((blank) => {
        const index = question.blanks.findIndex((b) => b.id === blank.id);
        return (
          <div class="cloze-answer-row" key={blank.id}>
            <span class="cloze-no">{index + 1}</span>
            <span class="cloze-answer-main">
              <strong>{blank.answers[0]}</strong>
              {blank.answers.length > 1 ? <small>也可：{blank.answers.slice(1).join(" / ")}</small> : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ClozeFeedbackList(props: {
  question: ClozeQuestion;
  inputs: readonly string[];
  hiddenIds?: readonly string[];
}) {
  const { question } = props;
  const hidden = question.blanks.filter((b) => !props.hiddenIds || props.hiddenIds.includes(b.id));
  const details = evaluateCloze(question, props.inputs, props.hiddenIds).details;
  return (
    <div class="cloze-answer-list is-feedback">
      {hidden.map((blank, i) => {
        const detail = details[i];
        const index = question.blanks.findIndex((b) => b.id === blank.id);
        return (
          <div class={`cloze-answer-row ${detail?.ok ? "is-ok" : "is-bad"}`} key={blank.id}>
            <span class="cloze-no">{index + 1}</span>
            <span class="cloze-answer-main">
              <strong>
                {blank.answers[0]}
                {blank.answers.length > 1 ? <small>（也可：{blank.answers.slice(1).join(" / ")}）</small> : null}
              </strong>
              <small class="cloze-user-line">
                你的答案：{detail?.input?.trim() ? detail.input : "未填写"}
              </small>
            </span>
            <span class="opt-mark">
              <Icon name={detail?.ok ? "tick" : "cross"} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function TermTokens(props: {
  question: TermQuestion;
  mode: "hint" | "levels" | "result";
  hint?: TermHintState;
  matchedIndices?: readonly number[];
  gradedIndices?: readonly number[];
}) {
  const matched = new Set(props.matchedIndices ?? []);
  const graded = new Set(props.gradedIndices ?? []);
  return (
    <span class={`term-tokens is-${props.mode}`}>
      {props.question.tokens.map((token, index) => {
        if (props.mode === "hint") {
          const visible = props.hint ? isTokenRevealed(props.hint, index) : false;
          if (!visible) {
            return (
              <span key={index} class="term-mask">
                ＿＿
              </span>
            );
          }
        }
        let cls = `term-token lvl-${token.level}`;
        if (props.mode === "result" && graded.has(index) && !matched.has(index)) cls += " is-miss";
        return (
          <span key={index} class={cls}>
            {token.text}
          </span>
        );
      })}
    </span>
  );
}

export function TermComposer(props: {
  question: TermQuestion;
  value: string;
  onInput: (value: string) => void;
  hint: TermHintState;
  onHint: () => void;
}) {
  const { hint } = props;
  return (
    <div class="term-composer">
      <label class="term-field">
        <span class="term-field-label">写出你的理解（可写关键词）</span>
        <textarea
          class="term-textarea"
          value={props.value}
          placeholder="先默背，再尽量写出要点……"
          rows={4}
          spellcheck={false}
          onInput={(e) => props.onInput((e.currentTarget as HTMLTextAreaElement).value)}
        />
      </label>
      <div class="term-hint-row">
        <button type="button" class="btn btn-ghost term-hint-btn" disabled={hint.count >= 3} onClick={props.onHint}>
          <Icon name="eye" size={18} />
          <span>{hint.count >= 3 ? "已显示全文" : `提示${hint.count > 0 ? ` ${hint.count}/3` : ""}`}</span>
        </button>
        <span class="term-hint-note">使用提示会降低本题得分；第 3 次提示直接判错。</span>
      </div>
      {hint.count > 0 ? (
        <div class="term-hint-box">
          <div class="term-hint-head">
            <span>第 {hint.count} 次提示</span>
            {hint.count >= 3 ? <em>已判错</em> : null}
          </div>
          <TermTokens question={props.question} mode="hint" hint={hint} />
        </div>
      ) : null}
    </div>
  );
}
