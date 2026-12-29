import type {
  ChoiceQuestionData,
  ClozeQuestionData,
  RawQuestion,
  TermHintState,
  TermQuestionData,
} from "../types";
import { shuffle, type Rng } from "./random";

export function isChoice(q: RawQuestion): q is ChoiceQuestionData {
  return q.type === "single" || q.type === "multiple";
}

export function isCloze(q: RawQuestion): q is ClozeQuestionData {
  return q.type === "cloze";
}

export function isTerm(q: RawQuestion): q is TermQuestionData {
  return q.type === "term";
}

/** 比较用归一化：NFKC、小写、去掉空白与标点，只保留文字/数字。 */
export function normalizeText(text: string): string {
  return String(text || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function allBlankIds(q: ClozeQuestionData): string[] {
  return q.blanks.map((b) => b.id);
}

/** 由字符串种子生成确定性随机数（同一题/同一次作答内词池顺序稳定，复测换种子重新打乱） */
export function seededRng(seed: string): Rng {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let t = (h >>> 0) || 1;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** 生成整题混在一起打乱后的词块池 */
export function shuffledWordBank(items: readonly string[], seed: string): string[] {
  return shuffle(items, seededRng(seed));
}

/** 为一道填空题生成本次会话要填写的空位；randomHide>0 时随机隐藏指定数量。 */
export function chooseHiddenBlankIds(q: ClozeQuestionData, rng: Rng = Math.random): string[] {
  const ids = allBlankIds(q);
  const hide = q.randomHide ?? 0;
  if (!q.unordered || hide <= 0 || hide >= ids.length) return ids;
  const picked = new Set(shuffle(ids, rng).slice(0, hide));
  return ids.filter((id) => picked.has(id));
}

export interface ClozeBlankResult {
  blankId: string;
  input: string;
  expected: string[];
  ok: boolean;
}

export function evaluateCloze(
  q: ClozeQuestionData,
  inputs: readonly string[],
  hiddenIds?: readonly string[],
  _rng?: Rng,
): { correct: boolean; details: ClozeBlankResult[] } {
  const hidden = hiddenIds ? q.blanks.filter((b) => hiddenIds.includes(b.id)) : q.blanks;
  const details: ClozeBlankResult[] = [];

  if (q.unordered) {
    const remaining = inputs.map((raw) => ({ raw, norm: normalizeText(raw), used: false }));
    for (const blank of hidden) {
      const accepted = new Set(blank.answers.map(normalizeText).filter(Boolean));
      const found = remaining.find((item) => !item.used && item.norm && accepted.has(item.norm));
      if (found) found.used = true;
      details.push({
        blankId: blank.id,
        input: found?.raw ?? "",
        expected: blank.answers,
        ok: Boolean(found),
      });
    }
  } else {
    hidden.forEach((blank, index) => {
      const raw = inputs[index] ?? "";
      const value = normalizeText(raw);
      const ok = value.length > 0 && blank.answers.some((a) => normalizeText(a) === value);
      details.push({ blankId: blank.id, input: raw, expected: blank.answers, ok });
    });
  }

  return { correct: details.length > 0 && details.every((d) => d.ok), details };
}

export const TERM_HINT_MULTIPLIERS = [1, 0.8, 0.6, 0] as const;
export const TERM_PASS_SCORE = 60;

export interface TermEvalResult {
  correct: boolean;
  raw: number;
  score: number;
  hintsUsed: number;
  matchedIndices: number[];
  gradedIndices: number[];
}

export function evaluateTerm(q: TermQuestionData, text: string, hintsUsed: number): TermEvalResult {
  const answer = normalizeText(text);
  let matchedWeight = 0;
  let totalWeight = 0;
  const matchedIndices: number[] = [];
  const gradedIndices: number[] = [];

  q.tokens.forEach((token, index) => {
    if (token.level === 0) return;
    gradedIndices.push(index);
    const weight = token.level === 2 ? 2 : 1;
    totalWeight += weight;
    if (!answer) return;
    const forms = [token.text, ...(token.aliases ?? [])].map(normalizeText).filter(Boolean);
    const hit = forms.some((form) => answer.includes(form));
    if (hit) {
      matchedWeight += weight;
      matchedIndices.push(index);
    }
  });

  const raw = totalWeight > 0 ? matchedWeight / totalWeight : 0;
  const safeHints = Math.max(0, Math.min(3, Math.floor(hintsUsed)));
  const multiplier = TERM_HINT_MULTIPLIERS[safeHints] ?? 0;
  const score = safeHints >= 3 ? 0 : Math.round(raw * multiplier * 100);
  return {
    correct: safeHints < 3 && score >= TERM_PASS_SCORE,
    raw,
    score,
    hintsUsed: safeHints,
    matchedIndices,
    gradedIndices,
  };
}

/** 生成下一次提示状态：每次只露出少量非标点词元（最多 3，且不超过候选池的一半向上取整）。 */
export function nextTermHint(q: TermQuestionData, state: TermHintState, rng: Rng = Math.random): TermHintState {
  if (state.count >= 2) return { count: 3, revealed: state.revealed.slice() };
  const revealed = new Set(state.revealed);
  const pickCandidates = (level: 0 | 1) =>
    q.tokens
      .map((token, index) => ({ token, index }))
      .filter(({ token, index }) => token.level === level && normalizeText(token.text) && !revealed.has(index))
      .map(({ index }) => index);

  let candidates = pickCandidates(state.count === 0 ? 0 : 1);
  if (state.count === 1 && candidates.length === 0) candidates = pickCandidates(0);
  if (candidates.length === 0) return { count: state.count + 1, revealed: state.revealed.slice() };
  const count = Math.min(3, Math.ceil(candidates.length / 2));
  const chosen = shuffle(candidates, rng).slice(0, count);
  return { count: state.count + 1, revealed: [...state.revealed, ...chosen] };
}

/** 提示视图：是否显示某个词元；第 3 次提示显示全文。 */
export function isTokenRevealed(hint: TermHintState, index: number): boolean {
  return hint.count >= 3 || hint.revealed.includes(index);
}

export function isQuestionAnswered(q: RawQuestion, selected: readonly string[]): boolean {
  if (isChoice(q)) return selected.length > 0;
  if (isCloze(q)) return selected.some((s) => String(s).trim().length > 0);
  return (selected[0] ?? "").trim().length > 0;
}

export function blankValuesFromInputs(ids: readonly string[], inputs: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  ids.forEach((id, i) => {
    out[id] = inputs[i] ?? "";
  });
  return out;
}

export function inputsFromBlankValues(ids: readonly string[], values: Record<string, string>): string[] {
  return ids.map((id) => values[id] ?? "");
}
