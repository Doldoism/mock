import type {
  ActiveSession,
  AppData,
  BaseEntry,
  CatalogView,
  DoneRecord,
  FlipProgress,
  PracticeKind,
  Question,
  QuestionProgress,
  Rating,
  RoundSummary,
  SessionRecord,
  SessionSetup,
} from "../types";
import { questionsInScopes } from "./catalog";
import { shuffle, uid, type Rng } from "./random";
import {
  allBlankIds,
  chooseHiddenBlankIds,
  evaluateCloze,
  evaluateTerm,
  isChoice,
  isCloze,
  isQuestionAnswered,
  isTerm,
  nextTermHint,
} from "./questions";

export const RETRY_GAP = 3;
export const DEFAULT_COUNT = 20;

export function cloneData(data: AppData): AppData {
  return structuredClone(data);
}

export function getQuestionState(data: AppData, key: string): "unseen" | "pending" | "corrected" | "known" {
  return data.progress[key]?.status ?? "unseen";
}

export function getFlipState(data: AppData, key: string): "unseen" | "known" | "unknown" {
  return data.flip[key]?.status ?? "unseen";
}

function ensureProgress(data: AppData, key: string): QuestionProgress {
  let p = data.progress[key];
  if (!p) {
    p = {
      status: "pending",
      practiceAttempts: 0,
      practiceCorrect: 0,
      examAttempts: 0,
      examCorrect: 0,
      retryCorrect: 0,
      retryWrong: 0,
      wrongCount: 0,
      everWrong: false,
      lastAnsweredAt: 0,
    };
    data.progress[key] = p;
  }
  return p;
}

function applyPracticeFirstInPlace(data: AppData, key: string, correct: boolean, now: number): void {
  const p = ensureProgress(data, key);
  p.practiceAttempts += 1;
  p.lastAnsweredAt = now;
  if (correct) {
    p.practiceCorrect += 1;
    p.status = "known";
  } else {
    p.status = "pending";
    p.wrongCount += 1;
    p.everWrong = true;
  }
}

function applyRetryInPlace(data: AppData, key: string, correct: boolean, now: number): void {
  const p = ensureProgress(data, key);
  p.lastAnsweredAt = now;
  if (correct) {
    p.retryCorrect += 1;
    p.status = "corrected";
  } else {
    p.retryWrong += 1;
    p.wrongCount += 1;
    p.everWrong = true;
    p.status = "pending";
  }
}

function applyExamInPlace(data: AppData, key: string, correct: boolean, now: number): void {
  const p = ensureProgress(data, key);
  p.examAttempts += 1;
  p.lastAnsweredAt = now;
  if (correct) {
    p.examCorrect += 1;
    p.status = "known";
  } else {
    p.status = "pending";
    p.wrongCount += 1;
    p.everWrong = true;
  }
}

function applyFlipInPlace(data: AppData, key: string, rating: Rating, now: number): void {
  let f: FlipProgress = data.flip[key];
  if (!f) {
    f = { seen: 0, known: 0, unknown: 0, status: "known", lastSeenAt: 0 };
    data.flip[key] = f;
  }
  f.seen += 1;
  f.lastSeenAt = now;
  if (rating === "known") {
    f.known += 1;
    f.status = "known";
  } else {
    f.unknown += 1;
    f.status = "unknown";
  }
}

export function grade(question: Question, selected: readonly string[], hiddenBlankIds?: readonly string[]): boolean {
  if (isTerm(question)) return evaluateTerm(question, selected[0] ?? "", 0).correct;
  if (isCloze(question)) return evaluateCloze(question, selected, hiddenBlankIds).correct;
  if (!isChoice(question) || selected.length === 0) return false;
  const picked = new Set(selected);
  if (picked.size !== selected.length) return false;
  const answer = new Set(question.answer);
  if (picked.size !== answer.size) return false;
  for (const id of answer) if (!picked.has(id)) return false;
  return true;
}

export function optionOrderFor(question: Question, rng: Rng = Math.random): string[] {
  if (!isChoice(question)) return [];
  const ids = question.options.map((o) => o.id);
  return question.shuffle === false ? ids : shuffle(ids, rng);
}

function hiddenIdsFor(question: Question, rng: Rng): string[] | undefined {
  return isCloze(question) ? chooseHiddenBlankIds(question, rng) : undefined;
}

function blankIdsOfEntry(question: Question, entry: BaseEntry): string[] | undefined {
  if (!isCloze(question)) return undefined;
  return entry.hiddenBlankIds?.length ? entry.hiddenBlankIds : allBlankIds(question);
}

/** 随机刷题 / 翻卡速刷的优先抽样：错题类最多占一半；未做优先补位；未做耗尽后错题优先。 */
export function samplePriorityPool(
  pool: readonly Question[],
  count: number | "all",
  data: AppData,
  kind: "practice" | "flip",
  rng: Rng = Math.random,
): Question[] {
  const all = pool.slice();
  if (count === "all" || count >= all.length) return shuffle(all, rng);
  const n = Math.max(0, count);
  if (n === 0) return [];

  const unseen: Question[] = [];
  const wrong: Question[] = [];
  const known: Question[] = [];
  for (const q of all) {
    const state = kind === "practice" ? getQuestionState(data, q.key) : getFlipState(data, q.key);
    if (state === "unseen") unseen.push(q);
    else if (state === "pending" || state === "corrected" || state === "unknown") wrong.push(q);
    else known.push(q);
  }

  const U = shuffle(unseen, rng);
  const W = shuffle(wrong, rng);
  const K = shuffle(known, rng);
  const chosen: Question[] = [];

  if (U.length === 0) {
    chosen.push(...W.slice(0, Math.min(n, W.length)));
    if (chosen.length < n) chosen.push(...K.slice(0, n - chosen.length));
    return chosen;
  }

  const wrongCap = Math.floor(n / 2);
  chosen.push(...W.slice(0, Math.min(wrongCap, W.length)));
  const W2 = W.slice(Math.min(wrongCap, W.length));
  const needUnseen = n - chosen.length;
  chosen.push(...U.slice(0, Math.min(needUnseen, U.length)));
  const U2 = U.slice(Math.min(needUnseen, U.length));
  if (chosen.length < n) chosen.push(...W2.slice(0, n - chosen.length));
  if (chosen.length < n) chosen.push(...K.slice(0, n - chosen.length));
  if (chosen.length < n) chosen.push(...U2.slice(0, n - chosen.length));
  return shuffle(chosen, rng);
}

function sampleExamPool(pool: readonly Question[], count: number | "all", rng: Rng = Math.random): Question[] {
  const shuffled = shuffle(pool, rng);
  if (count === "all" || count >= shuffled.length) return shuffled;
  return shuffled.slice(0, Math.max(0, count));
}

export function createSession(
  view: CatalogView,
  data: AppData,
  setup: SessionSetup,
  rng: Rng = Math.random,
  now = Date.now(),
): ActiveSession | null {
  const scopeQuestions = questionsInScopes(setup.scopeKeys, view);
  let pool: Question[];

  if (setup.source === "wrong") {
    pool = shuffle(
      scopeQuestions.filter((q) => {
        const s = getQuestionState(data, q.key);
        return s === "pending" || s === "corrected";
      }),
      rng,
    );
  } else if (setup.kind === "exam") {
    const ordered = setup.ordering === "sequential" ? scopeQuestions.slice() : shuffle(scopeQuestions, rng);
    if (setup.countSetting === "all" || setup.countSetting >= ordered.length) pool = ordered;
    else pool = ordered.slice(0, Math.max(0, setup.countSetting));
  } else if (setup.ordering === "sequential") {
    pool = scopeQuestions.slice();
  } else if (setup.kind === "flip") {
    pool = samplePriorityPool(scopeQuestions, setup.countSetting, data, "flip", rng);
  } else {
    pool = samplePriorityPool(scopeQuestions, setup.countSetting, data, "practice", rng);
  }

  if (pool.length === 0) return null;

  const planned: BaseEntry[] = pool.map((q, i) => {
    const hidden = hiddenIdsFor(q, rng);
    return {
      entryId: `e${i + 1}`,
      questionKey: q.key,
      optionOrder: optionOrderFor(q, rng),
      isRetry: false,
      ...(hidden ? { hiddenBlankIds: hidden } : {}),
    };
  });

  const base = {
    id: uid("s", now, rng),
    kind: setup.kind,
    ordering: setup.ordering,
    source: setup.source,
    subjectId: setup.subjectId,
    subjectName: setup.subjectName,
    paperId: setup.paperId,
    paperTitle: setup.paperTitle,
    scopeKeys: setup.scopeKeys.slice(),
    scopeLabel: setup.scopeLabel,
    countSetting: setup.countSetting,
    createdAt: now,
    planned,
    plannedTotal: planned.length,
    done: [] as DoneRecord[],
  };

  if (setup.kind === "exam") {
    return { ...base, pending: [], currentIndex: 0, answers: {} };
  }
  return {
    ...base,
    pending: planned.map((e) => ({ ...e })),
    ...(setup.kind === "flip" ? { phase: "ask" as const } : {}),
  };
}

export interface PracticeAnswerResult {
  data: AppData;
  session: ActiveSession;
  record: DoneRecord;
}

export function answerPractice(
  view: CatalogView,
  data: AppData,
  session: ActiveSession,
  selected: readonly string[],
  rng: Rng = Math.random,
  now = Date.now(),
  hintsUsed = 0,
): PracticeAnswerResult {
  const entry = session.pending[0];
  if (!entry) throw new Error("当前没有待作答的题目");
  const question = view.questions.get(entry.questionKey);
  if (!question) throw new Error("题目不存在: " + entry.questionKey);

  const hiddenIds = blankIdsOfEntry(question, entry);
  const termEval = isTerm(question) ? evaluateTerm(question, selected[0] ?? "", hintsUsed) : null;
  const correct =
    termEval?.correct ?? (isCloze(question) ? evaluateCloze(question, selected, hiddenIds).correct : grade(question, selected));
  const record: DoneRecord = {
    entryId: entry.entryId,
    questionKey: entry.questionKey,
    isRetry: entry.isRetry,
    ...(entry.retryOf ? { retryOf: entry.retryOf } : {}),
    optionOrder: entry.optionOrder.slice(),
    selected: selected.slice(),
    correct,
    answered: true,
    answeredAt: now,
    ...(entry.hiddenBlankIds ? { hiddenBlankIds: entry.hiddenBlankIds.slice() } : {}),
    ...(termEval ? { hintsUsed: termEval.hintsUsed, score: termEval.score } : {}),
  };

  const nextData = cloneData(data);
  if (entry.isRetry) applyRetryInPlace(nextData, entry.questionKey, correct, now);
  else applyPracticeFirstInPlace(nextData, entry.questionKey, correct, now);

  let pending = session.pending.slice(1);
  if (!correct && !entry.isRetry && pending.length >= RETRY_GAP) {
    const hidden = hiddenIdsFor(question, rng);
    const retry: BaseEntry = {
      entryId: `r-${entry.entryId}`,
      questionKey: entry.questionKey,
      optionOrder: optionOrderFor(question, rng),
      isRetry: true,
      retryOf: entry.entryId,
      ...(hidden ? { hiddenBlankIds: hidden } : {}),
    };
    pending = [...pending.slice(0, RETRY_GAP), retry, ...pending.slice(RETRY_GAP)];
  }

  return {
    data: nextData,
    session: { ...session, pending, done: [...session.done, record] },
    record,
  };
}

export function revealFlip(session: ActiveSession): ActiveSession {
  if (session.kind !== "flip" || session.phase === "answer") return session;
  return { ...session, phase: "answer" };
}

export interface FlipRateResult {
  data: AppData;
  session: ActiveSession;
  record: DoneRecord;
}

export function rateFlipCard(
  view: CatalogView,
  data: AppData,
  session: ActiveSession,
  rating: Rating,
  rng: Rng = Math.random,
  now = Date.now(),
): FlipRateResult {
  const entry = session.pending[0];
  if (!entry) throw new Error("当前没有待翻的卡片");
  const question = view.questions.get(entry.questionKey);
  if (!question) throw new Error("题目不存在: " + entry.questionKey);

  const record: DoneRecord = {
    entryId: entry.entryId,
    questionKey: entry.questionKey,
    isRetry: entry.isRetry,
    ...(entry.retryOf ? { retryOf: entry.retryOf } : {}),
    optionOrder: entry.optionOrder.slice(),
    selected: [],
    correct: false,
    rating,
    answeredAt: now,
    ...(entry.hiddenBlankIds ? { hiddenBlankIds: entry.hiddenBlankIds.slice() } : {}),
  };

  const nextData = cloneData(data);
  applyFlipInPlace(nextData, entry.questionKey, rating, now);

  let pending = session.pending.slice(1);
  if (rating === "unknown" && !entry.isRetry && pending.length >= RETRY_GAP) {
    const hidden = hiddenIdsFor(question, rng);
    const retry: BaseEntry = {
      entryId: `r-${entry.entryId}`,
      questionKey: entry.questionKey,
      optionOrder: optionOrderFor(question, rng),
      isRetry: true,
      retryOf: entry.entryId,
      ...(hidden ? { hiddenBlankIds: hidden } : {}),
    };
    pending = [...pending.slice(0, RETRY_GAP), retry, ...pending.slice(RETRY_GAP)];
  }

  return {
    data: nextData,
    session: { ...session, pending, done: [...session.done, record], phase: "ask" },
    record,
  };
}

export function setExamAnswer(session: ActiveSession, entryId: string, selected: readonly string[]): ActiveSession {
  if (session.kind !== "exam") return session;
  const answers = { ...(session.answers ?? {}), [entryId]: selected.slice() };
  return { ...session, answers };
}

export function setExamTermHint(
  session: ActiveSession,
  entryId: string,
  question: Question,
  rng: Rng = Math.random,
): ActiveSession {
  if (session.kind !== "exam" || !isTerm(question)) return session;
  const prev = session.termHints?.[entryId] ?? { count: 0, revealed: [] };
  const next = nextTermHint(question, prev, rng);
  return { ...session, termHints: { ...(session.termHints ?? {}), [entryId]: next } };
}

export function setExamIndex(session: ActiveSession, index: number): ActiveSession {
  if (session.kind !== "exam") return session;
  const max = Math.max(0, session.planned.length - 1);
  return { ...session, currentIndex: Math.min(max, Math.max(0, index)) };
}

export interface ExamSubmitResult {
  data: AppData;
  session: ActiveSession;
  done: DoneRecord[];
  summary: RoundSummary;
}

export function submitExam(view: CatalogView, data: AppData, session: ActiveSession, now = Date.now()): ExamSubmitResult {
  if (session.kind !== "exam") throw new Error("不是模拟考");
  const nextData = cloneData(data);
  const done: DoneRecord[] = [];
  for (const entry of session.planned) {
    const question = view.questions.get(entry.questionKey);
    if (!question) throw new Error("题目不存在: " + entry.questionKey);
    const selected = (session.answers?.[entry.entryId] ?? []).slice();
    const hiddenIds = blankIdsOfEntry(question, entry);
    const hintsUsed = session.termHints?.[entry.entryId]?.count ?? 0;
    const termEval = isTerm(question) ? evaluateTerm(question, selected[0] ?? "", hintsUsed) : null;
    const correct =
      termEval?.correct ??
      (isCloze(question)
        ? evaluateCloze(question, selected, hiddenIds).correct
        : selected.length > 0 && grade(question, selected));
    const answered = isQuestionAnswered(question, selected);
    done.push({
      entryId: entry.entryId,
      questionKey: entry.questionKey,
      isRetry: false,
      optionOrder: entry.optionOrder.slice(),
      selected,
      correct,
      answeredAt: now,
      answered,
      ...(entry.hiddenBlankIds ? { hiddenBlankIds: entry.hiddenBlankIds.slice() } : {}),
      ...(termEval ? { hintsUsed: termEval.hintsUsed, score: termEval.score } : {}),
    });
    applyExamInPlace(nextData, entry.questionKey, correct, now);
  }
  const finished: ActiveSession = { ...session, done };
  const summary = summarizeSession(finished, done, now);
  return { data: nextData, session: finished, done, summary };
}

export function summarizeSession(session: ActiveSession, done: DoneRecord[], finishedAt = Date.now()): RoundSummary {
  const finished = finishedAt;
  const durationMs = Math.max(0, finished - session.createdAt);
  const plannedTotal = session.planned.length;

  if (session.kind === "flip") {
    const firstByEntry = new Map<string, DoneRecord>();
    const retryRecords: DoneRecord[] = [];
    for (const r of done) {
      if (r.isRetry) retryRecords.push(r);
      else if (!firstByEntry.has(r.entryId)) firstByEntry.set(r.entryId, r);
    }
    const firsts = [...firstByEntry.values()];
    const known = firsts.filter((r) => r.rating === "known").length;
    const unknown = firsts.filter((r) => r.rating === "unknown").length;
    const correctedCards = new Set(
      retryRecords.filter((r) => r.rating === "known" && r.retryOf).map((r) => r.retryOf as string),
    );
    return {
      kind: "flip",
      planned: plannedTotal,
      answered: firsts.length,
      firstAttempts: firsts.length,
      firstCorrect: known,
      corrected: correctedCards.size,
      stillWrong: Math.max(0, unknown - correctedCards.size),
      retriesShown: retryRecords.length,
      retriesCorrect: retryRecords.filter((r) => r.rating === "known").length,
      retriesWrong: retryRecords.filter((r) => r.rating === "unknown").length,
      unanswered: plannedTotal - firsts.length,
      score: null,
      firstCorrectRate: null,
      durationMs,
      known,
      unknown,
      retriedCards: retryRecords.length,
      finishedAt: finished,
    };
  }

  const firsts = done.filter((r) => !r.isRetry);
  const firstCorrect = firsts.filter((r) => r.correct).length;
  const retryRecords = done.filter((r) => r.isRetry);
  const correctedSet = new Set(
    retryRecords.filter((r) => r.correct && r.retryOf).map((r) => r.retryOf as string),
  );
  const corrected = correctedSet.size;
  const chosen = firsts.filter((r) => r.answered ?? r.selected.length > 0).length;
  const answered = session.kind === "exam" ? chosen : firsts.length;
  const stillWrong = Math.max(0, firsts.length - firstCorrect - corrected);
  const unanswered = session.kind === "exam" ? Math.max(0, plannedTotal - chosen) : 0;
  const firstCorrectRate = session.kind === "practice" && firsts.length > 0 ? firstCorrect / firsts.length : null;
  const score = session.kind === "exam" && plannedTotal > 0 ? firstCorrect / plannedTotal : null;

  return {
    kind: session.kind,
    planned: plannedTotal,
    answered,
    firstAttempts: answered,
    firstCorrect,
    corrected,
    stillWrong: session.kind === "practice" ? stillWrong : Math.max(0, plannedTotal - firstCorrect),
    retriesShown: retryRecords.length,
    retriesCorrect: retryRecords.filter((r) => r.correct).length,
    retriesWrong: retryRecords.filter((r) => !r.correct).length,
    unanswered,
    score,
    firstCorrectRate,
    durationMs,
    known: firstCorrect,
    unknown: 0,
    retriedCards: retryRecords.length,
    finishedAt: finished,
  };
}

export function makeSessionRecord(session: ActiveSession, summary: RoundSummary): SessionRecord {
  return {
    id: session.id,
    finishedAt: summary.finishedAt,
    kind: session.kind,
    ordering: session.ordering,
    source: session.source,
    subjectId: session.subjectId,
    subjectName: session.subjectName,
    paperId: session.paperId,
    paperTitle: session.paperTitle,
    scopeLabel: session.scopeLabel,
    planned: summary.planned,
    answered: summary.answered,
    firstCorrect: summary.firstCorrect,
    corrected: summary.corrected,
    stillWrong: summary.stillWrong,
    unanswered: summary.unanswered,
    score: summary.score,
    durationMs: summary.durationMs,
    known: summary.kind === "flip" ? summary.known : null,
    unknown: summary.kind === "flip" ? summary.unknown : null,
  };
}

/** 结算后把结果写入历史，并清除进行中的练习；返回新数据和记录。 */
export function commitSession(
  data: AppData,
  session: ActiveSession,
  summary: RoundSummary,
): { data: AppData; record: SessionRecord } {
  const nextData = cloneData(data);
  const record = makeSessionRecord(session, summary);
  nextData.history = [...nextData.history, record];
  delete nextData.activeSession;
  return { data: nextData, record };
}

export function sessionModeLabel(session: Pick<ActiveSession, "kind" | "ordering" | "source">): string {
  if (session.kind === "flip") return "翻卡速刷";
  if (session.kind === "exam") return `${session.ordering === "sequential" ? "顺序" : "随机"}模拟考`;
  if (session.source === "wrong") return "错题重练";
  return `${session.ordering === "sequential" ? "顺序" : "随机"}刷题`;
}

/** 页面显示用的短标签：复测。 */

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function percent(n: number, d: number): number {
  if (d <= 0) return 0;
  return Math.round((n / d) * 100);
}

export function kindLabel(kind: PracticeKind): string {
  return kind === "practice" ? "刷题" : kind === "exam" ? "模拟考" : "翻卡速刷";
}
