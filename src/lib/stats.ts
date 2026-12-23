import type { AppData, Chapter, Paper, Question } from "../types";

export interface Counts {
  total: number;
  known: number;
  pending: number;
  corrected: number;
  unseen: number;
  practiceAttempts: number;
  practiceCorrect: number;
}

export function emptyCounts(): Counts {
  return { total: 0, known: 0, pending: 0, corrected: 0, unseen: 0, practiceAttempts: 0, practiceCorrect: 0 };
}

export function countsForQuestions(questions: readonly Question[], data: AppData): Counts {
  const c = emptyCounts();
  c.total = questions.length;
  for (const q of questions) {
    const p = data.progress[q.key];
    if (!p) {
      c.unseen += 1;
      continue;
    }
    if (p.status === "known") c.known += 1;
    else if (p.status === "corrected") c.corrected += 1;
    else c.pending += 1;
    c.practiceAttempts += p.practiceAttempts;
    c.practiceCorrect += p.practiceCorrect;
  }
  return c;
}

export function countsForPaper(paper: Paper, data: AppData): Counts {
  return countsForQuestions(paper.questions, data);
}

export function countsForChapter(chapter: Chapter, data: AppData): Counts {
  return countsForQuestions(chapter.questions, data);
}

export function wrongQuestionsIn(questions: readonly Question[], data: AppData): Question[] {
  return questions.filter((q) => {
    const s = data.progress[q.key]?.status;
    return s === "pending" || s === "corrected";
  });
}

export function wrongCountIn(questions: readonly Question[], data: AppData): number {
  return wrongQuestionsIn(questions, data).length;
}

/** 页面上展示的“已会”：独立答对；已纠正与待巩固都视作仍需巩固（内部状态仍保留）。 */
export function knownCount(counts: Counts): number {
  return counts.known;
}

export function needsWorkCount(counts: Counts): number {
  return counts.pending + counts.corrected;
}

export function accuracyText(correct: number, attempts: number): string {
  if (attempts <= 0) return "—";
  return `${Math.round((correct / attempts) * 100)}%`;
}
