export type QuestionType = "single" | "multiple" | "cloze" | "term";

export interface RawOption {
  id: string;
  text: string;
}

export interface RawClozeBlank {
  id: string;
  answers: string[];
}

export interface RawToken {
  text: string;
  level: 0 | 1 | 2;
  aliases?: string[];
}

interface BaseQuestionData {
  id: string;
  sourceNo: string;
  type: QuestionType;
  chapter: string;
  stem: string;
  explanation?: string;
  tags?: string[];
}

export interface ChoiceQuestionData extends BaseQuestionData {
  type: "single" | "multiple";
  options: RawOption[];
  answer: string[];
  explanation: string;
  shuffle: boolean;
}

export interface ClozeQuestionData extends BaseQuestionData {
  type: "cloze";
  blanks: RawClozeBlank[];
  unordered?: boolean;
  randomHide?: number;
  /** 词块候选池（点选填空）；缺省时仍为打字填空 */
  wordBank?: string[];
}

export interface TermQuestionData extends BaseQuestionData {
  type: "term";
  answer: string;
  tokens: RawToken[];
}

export type RawQuestion = ChoiceQuestionData | ClozeQuestionData | TermQuestionData;

export interface RawChapterData {
  id: string;
  title: string;
  chapter: string;
  sourceFile: string;
  questions: RawQuestion[];
}

export interface RawPaperData {
  id: string;
  title: string;
  chapters: RawChapterData[];
}

export interface RawSubjectData {
  id: string;
  name: string;
  papers: RawPaperData[];
}

export interface RawCatalog {
  schemaVersion: number;
  subjects: RawSubjectData[];
}

interface QuestionLocation {
  key: string;
  paperId: string;
  paperTitle: string;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterKey: string;
  chapterTitle: string;
  order: number;
}

export type Question = RawQuestion & QuestionLocation;
export type ChoiceQuestion = ChoiceQuestionData & QuestionLocation;
export type ClozeQuestion = ClozeQuestionData & QuestionLocation;
export type TermQuestion = TermQuestionData & QuestionLocation;

export interface Chapter {
  key: string;
  id: string;
  title: string;
  chapter: string;
  paperId: string;
  paperTitle: string;
  subjectId: string;
  subjectName: string;
  order: number;
  questions: Question[];
}

export interface Paper {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  order: number;
  chapters: Chapter[];
  questions: Question[];
}

export interface Subject {
  id: string;
  name: string;
  order: number;
  papers: Paper[];
  chapters: Chapter[];
  questions: Question[];
}

export interface CatalogView {
  subjects: Subject[];
  papers: Paper[];
  chapters: Chapter[];
  questions: Map<string, Question>;
  subjectsById: Map<string, Subject>;
  papersById: Map<string, Paper>;
  chaptersByKey: Map<string, Chapter>;
}

export type QuestionState = "unseen" | "pending" | "corrected" | "known";
export type StoredQuestionState = Exclude<QuestionState, "unseen">;

export interface QuestionProgress {
  status: StoredQuestionState;
  practiceAttempts: number;
  practiceCorrect: number;
  examAttempts: number;
  examCorrect: number;
  retryCorrect: number;
  retryWrong: number;
  wrongCount: number;
  everWrong: boolean;
  lastAnsweredAt: number;
}

export interface FlipProgress {
  seen: number;
  known: number;
  unknown: number;
  status: "known" | "unknown";
  lastSeenAt: number;
}

export type PracticeKind = "practice" | "exam" | "flip";
export type Ordering = "sequential" | "random";
export type Rating = "known" | "unknown";

export interface BaseEntry {
  entryId: string;
  questionKey: string;
  optionOrder: string[];
  isRetry: boolean;
  retryOf?: string;
  /** cloze：本次实际要求填写的空位 id（按 blanks 原顺序）；randomHide 时是随机隐藏的子集 */
  hiddenBlankIds?: string[];
}

export interface DoneRecord {
  entryId: string;
  questionKey: string;
  isRetry: boolean;
  retryOf?: string;
  optionOrder: string[];
  selected: string[];
  correct: boolean;
  rating?: Rating;
  answeredAt: number;
  answered?: boolean;
  hintsUsed?: number;
  score?: number;
  hiddenBlankIds?: string[];
}

export interface TermHintState {
  count: number;
  revealed: number[];
}

export interface ActiveSession {
  id: string;
  kind: PracticeKind;
  ordering: Ordering;
  source: "all" | "wrong";
  subjectId: string;
  subjectName: string;
  paperId: string;
  paperTitle: string;
  scopeKeys: string[];
  scopeLabel: string;
  countSetting: number | "all";
  createdAt: number;
  planned: BaseEntry[];
  plannedTotal: number;
  /** practice / flip：待完成队列，队首是当前题；复测会插入队列 */
  pending: BaseEntry[];
  /** practice / flip：已作答记录（含复测） */
  done: DoneRecord[];
  /** exam */
  currentIndex?: number;
  answers?: Record<string, string[]>;
  /** exam：名词解释的提示使用情况 */
  termHints?: Record<string, TermHintState>;
  /** flip：当前卡是否已翻开 */
  phase?: "ask" | "answer";
}

export interface SessionRecord {
  id: string;
  finishedAt: number;
  kind: PracticeKind;
  ordering: Ordering;
  source: "all" | "wrong";
  subjectId: string;
  subjectName: string;
  paperId: string;
  paperTitle: string;
  scopeLabel: string;
  planned: number;
  answered: number;
  firstCorrect: number;
  corrected: number;
  stillWrong: number;
  unanswered: number;
  score: number | null;
  durationMs: number;
  known: number | null;
  unknown: number | null;
}

export interface AppData {
  schemaVersion: 1;
  progress: Record<string, QuestionProgress>;
  flip: Record<string, FlipProgress>;
  history: SessionRecord[];
  activeSession?: ActiveSession;
}

export interface RoundSummary {
  kind: PracticeKind;
  planned: number;
  answered: number;
  firstAttempts: number;
  firstCorrect: number;
  corrected: number;
  stillWrong: number;
  retriesShown: number;
  retriesCorrect: number;
  retriesWrong: number;
  unanswered: number;
  score: number | null;
  firstCorrectRate: number | null;
  durationMs: number;
  known: number;
  unknown: number;
  retriedCards: number;
  finishedAt: number;
}

export interface RoundResult {
  session: ActiveSession;
  done: DoneRecord[];
  summary: RoundSummary;
}

export interface SessionSetup {
  kind: PracticeKind;
  ordering: Ordering;
  source: "all" | "wrong";
  subjectId: string;
  subjectName: string;
  paperId: string;
  paperTitle: string;
  scopeKeys: string[];
  scopeLabel: string;
  countSetting: number | "all";
}
