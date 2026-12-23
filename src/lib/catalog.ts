import rawCatalog from "../generated/catalog.json";
import type { CatalogView, Chapter, Paper, Question, RawCatalog, Subject } from "../types";

export function buildCatalog(input: RawCatalog): CatalogView {
  const subjects: Subject[] = [];
  const papers: Paper[] = [];
  const chapters: Chapter[] = [];
  const questions = new Map<string, Question>();
  const subjectsById = new Map<string, Subject>();
  const papersById = new Map<string, Paper>();
  const chaptersByKey = new Map<string, Chapter>();
  let globalOrder = 0;

  for (const rawSubject of input.subjects) {
    const subject: Subject = {
      id: rawSubject.id,
      name: rawSubject.name,
      order: subjects.length,
      papers: [],
      chapters: [],
      questions: [],
    };
    subjects.push(subject);
    subjectsById.set(subject.id, subject);

    for (const rawPaper of rawSubject.papers) {
      const paper: Paper = {
        id: rawPaper.id,
        title: rawPaper.title,
        subjectId: subject.id,
        subjectName: subject.name,
        order: papers.length,
        chapters: [],
        questions: [],
      };
      papers.push(paper);
      papersById.set(paper.id, paper);
      subject.papers.push(paper);

      for (const rawChapter of rawPaper.chapters) {
        const key = `${paper.id}::${rawChapter.id}`;
        const chapter: Chapter = {
          key,
          id: rawChapter.id,
          title: rawChapter.title,
          chapter: rawChapter.chapter,
          paperId: paper.id,
          paperTitle: paper.title,
          subjectId: subject.id,
          subjectName: subject.name,
          order: chapters.length,
          questions: [],
        };
        chapters.push(chapter);
        chaptersByKey.set(key, chapter);
        subject.chapters.push(chapter);
        paper.chapters.push(chapter);

        for (const raw of rawChapter.questions) {
          const question: Question = {
            ...raw,
            key: `${key}::${raw.id}`,
            paperId: paper.id,
            paperTitle: paper.title,
            subjectId: subject.id,
            subjectName: subject.name,
            chapterId: chapter.id,
            chapterKey: key,
            chapterTitle: chapter.title,
            order: globalOrder++,
          };
          chapter.questions.push(question);
          paper.questions.push(question);
          subject.questions.push(question);
          questions.set(question.key, question);
        }
      }
    }
  }

  return { subjects, papers, chapters, questions, subjectsById, papersById, chaptersByKey };
}

export const catalog: CatalogView = buildCatalog(rawCatalog as unknown as RawCatalog);

/** 按传入的章节 key 顺序取出题目（同一章节内保持题库原顺序）。 */
export function questionsInScopes(scopeKeys: readonly string[], view: CatalogView = catalog): Question[] {
  const result: Question[] = [];
  for (const key of scopeKeys) {
    const ch = view.chaptersByKey.get(key);
    if (ch) result.push(...ch.questions);
  }
  return result;
}

export function scopeLabels(scopeKeys: readonly string[], view: CatalogView = catalog): string {
  if (scopeKeys.length === 0) return "";
  const chs = scopeKeys.map((k) => view.chaptersByKey.get(k)).filter((c): c is Chapter => Boolean(c));
  if (chs.length === 0) return "";
  if (chs.length === 1) return chs[0].title;
  if (chs.every((c) => c.paperId === chs[0].paperId)) return "全部章节";
  return `${chs.length} 个章节`;
}

export function questionByKey(key: string, view: CatalogView = catalog): Question | undefined {
  return view.questions.get(key);
}

export function subjectStats(subject: Subject, data: { progress: Record<string, any>; flip: Record<string, any> }) {
  const keys = subject.questions.map((q) => q.key);
  let known = 0;
  let pending = 0;
  let corrected = 0;
  let unseen = 0;
  let practiceAttempts = 0;
  let practiceCorrect = 0;
  for (const key of keys) {
    const p = data.progress[key];
    if (!p) unseen++;
    else {
      if (p.status === "known") known++;
      else if (p.status === "corrected") corrected++;
      else pending++;
      practiceAttempts += p.practiceAttempts;
      practiceCorrect += p.practiceCorrect;
    }
  }
  return { total: keys.length, known, pending, corrected, unseen, practiceAttempts, practiceCorrect };
}
