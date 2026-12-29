import { describe, expect, it } from "vitest";
import { catalog, questionsInScopes } from "./catalog";
import {
  answerPractice,
  commitSession,
  createSession,
  grade,
  optionOrderFor,
  rateFlipCard,
  revealFlip,
  samplePriorityPool,
  setExamAnswer,
  setExamIndex,
  submitExam,
  summarizeSession,
} from "./logic";
import { emptyData, normalizeData } from "./storage";
import { isChoice, isCloze } from "./questions";
import type { CatalogView, Chapter, Paper, Question, RawQuestion, SessionSetup, Subject } from "../types";

function q(id: string, opts = ["甲", "乙", "丙", "丁"], answer = ["o1"], shuffle = true): Question {
  const options = opts.map((text, i) => ({ id: `o${i + 1}`, text }));
  return {
    id,
    sourceNo: id.replace("q", ""),
    type: answer.length > 1 ? "multiple" : "single",
    chapter: "测试章",
    stem: `题干 ${id}`,
    options,
    answer,
    explanation: `解析 ${id}`,
    shuffle,
    tags: [],
    key: `paper::ch::${id}`,
    paperId: "paper",
    paperTitle: "测试卷",
    subjectId: "subject",
    subjectName: "测试学科",
    chapterId: "ch",
    chapterKey: "paper::ch",
    chapterTitle: "测试章",
    order: Number(id.replace("q", "")),
  };
}

function makeView(count: number): CatalogView {
  const questions: Question[] = [];
  for (let i = 1; i <= count; i++) questions.push(q(`q${String(i).padStart(3, "0")}`));
  const chapter: Chapter = {
    key: "paper::ch",
    id: "ch",
    title: "测试卷",
    chapter: "测试章",
    paperId: "paper",
    paperTitle: "测试卷",
    subjectId: "subject",
    subjectName: "测试学科",
    order: 0,
    questions,
  };
  const paper: Paper = { id: "paper", title: "测试卷", subjectId: "subject", subjectName: "测试学科", order: 0, chapters: [chapter], questions };
  const subject: Subject = { id: "subject", name: "测试学科", order: 0, papers: [paper], chapters: [chapter], questions };
  return {
    subjects: [subject],
    papers: [paper],
    chapters: [chapter],
    questions: new Map(questions.map((x) => [x.key, x])),
    subjectsById: new Map([[subject.id, subject]]),
    papersById: new Map([[paper.id, paper]]),
    chaptersByKey: new Map([[chapter.key, chapter]]),
  };
}

const setup: SessionSetup = {
  kind: "practice",
  ordering: "sequential",
  source: "all",
  subjectId: "subject",
  subjectName: "测试学科",
  paperId: "paper",
  paperTitle: "测试卷",
  scopeKeys: ["paper::ch"],
  scopeLabel: "测试卷",
  countSetting: "all",
};
const rng = () => 0.42;

describe("题库目录", () => {
  it("聚合成 3 个学科：中药商品学在前（2 套卷 4 章 131 题），习思想 1 套卷 18 章 233 题，测试学科 2 套卷 12 题", () => {
    expect(catalog.subjects.length).toBe(3);
    const zy = catalog.subjects[0];
    expect(zy.name).toBe("中药商品学");
    expect(zy.papers.length).toBe(2);
    expect(zy.papers[0].title).toBe("期末重点");
    expect(zy.papers[0].chapters.length).toBe(3);
    expect(zy.papers[0].questions.length).toBe(73);
    expect(zy.papers[1].title).toBe("学习通选择题");
    expect(zy.papers[1].chapters.length).toBe(1);
    expect(zy.papers[1].questions.length).toBe(58);
    expect(zy.questions.length).toBe(131);
    const xs = catalog.subjects[1];
    expect(xs.papers.length).toBe(1);
    expect(xs.papers[0].title).toBe("习思想练习题");
    expect(xs.papers[0].chapters.length).toBe(18);
    expect(xs.questions.length).toBe(233);
    const demo = catalog.subjects[2];
    expect(demo.papers.length).toBe(2);
    expect(demo.questions.length).toBe(12);
    expect(catalog.questions.size).toBe(376);
    expect(questionsInScopes([catalog.chapters[0].key]).length).toBe(20);
  });

  it("真实题库的选择题答案都能在选项中命中，选项 id 唯一", () => {
    for (const qq of catalog.questions.values()) {
      if (!isChoice(qq)) continue;
      const ids = qq.options.map((o) => o.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const a of qq.answer) expect(ids).toContain(a);
    }
  });

  it("选词填空的 wordBank 含每空标准答案且词块不重复", () => {
    const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    for (const qq of catalog.questions.values()) {
      if (!isCloze(qq) || !qq.wordBank) continue;
      const pool = qq.wordBank.map(norm);
      expect(new Set(pool).size).toBe(pool.length);
      for (const b of qq.blanks) expect(pool).toContain(norm(b.answers[0]));
    }
  });
});

describe("选项、判分", () => {
  it("随机打乱包含全部选项且顺序可变；shuffle=false 保持原顺序", () => {
    const raw = q("q001");
    const orders = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const order = optionOrderFor(raw);
      expect(order.slice().sort()).toEqual(["o1", "o2", "o3", "o4"]);
      orders.add(order.join(","));
    }
    expect(orders.size).toBeGreaterThan(1);
    expect(optionOrderFor(q("q002", ["甲", "乙", "丙", "丁"], ["o1"], false))).toEqual(["o1", "o2", "o3", "o4"]);
    expect(optionOrderFor(raw, rng).slice().sort()).toEqual(["o1", "o2", "o3", "o4"]);
  });

  it("答案按选项 id 判分：单选/多选全对才算对", () => {
    const single = q("q001");
    expect(grade(single, ["o1"])).toBe(true);
    expect(grade(single, ["o2"])).toBe(false);
    expect(grade(single, [])).toBe(false);
    const multi = q("q002", ["甲", "乙", "丙", "丁"], ["o1", "o3"]);
    expect(grade(multi, ["o1", "o3"])).toBe(true);
    expect(grade(multi, ["o3", "o1"])).toBe(true);
    expect(grade(multi, ["o1"])).toBe(false);
    expect(grade(multi, ["o1", "o3", "o4"])).toBe(false);
  });
});

describe("刷题与复测", () => {
  it("答错后隔 3 道其他题再出现；复测答对记为已纠正", () => {
    const view = makeView(6);
    const data = emptyData();
    let session = createSession(view, data, setup, rng, 1000)!;
    expect(session.pending.length).toBe(6);

    const r1 = answerPractice(view, data, session, ["o2"], rng, 1100);
    session = r1.session;
    let cur = r1.data;
    expect(session.pending.length).toBe(6);
    expect(session.pending[3].isRetry).toBe(true);
    expect(session.pending[3].optionOrder.slice().sort()).toEqual(["o1", "o2", "o3", "o4"]);
    expect(cur.progress["paper::ch::q001"].status).toBe("pending");

    for (let i = 0; i < 3; i++) {
      expect(session.pending[0].isRetry).toBe(false);
      const r = answerPractice(view, cur, session, ["o1"], rng, 1200 + i);
      cur = r.data;
      session = r.session;
    }
    expect(session.pending[0].isRetry).toBe(true);
    expect(session.pending[0].questionKey).toBe("paper::ch::q001");
    const retry = answerPractice(view, cur, session, ["o1"], rng, 1300);
    expect(retry.record.isRetry).toBe(true);
    expect(retry.record.correct).toBe(true);
    expect(retry.data.progress["paper::ch::q001"].status).toBe("corrected");
  });

  it("末尾不足 3 题不触发复测，记为待巩固", () => {
    const view = makeView(3);
    const data = emptyData();
    const session = createSession(view, data, setup, rng, 1000)!;
    const res = answerPractice(view, data, session, ["o2"], rng, 1100);
    expect(res.session.pending.length).toBe(2);
    expect(res.session.pending.some((e) => e.isRetry)).toBe(false);
    expect(res.data.progress["paper::ch::q001"].status).toBe("pending");
  });

  it("复测再次答错仍待巩固，且不会再追第三次", () => {
    const view = makeView(6);
    let data = emptyData();
    let session = createSession(view, data, setup, rng, 1000)!;
    let res = answerPractice(view, data, session, ["o2"], rng, 1100);
    data = res.data;
    session = res.session;
    for (let i = 0; i < 3; i++) {
      res = answerPractice(view, data, session, ["o1"], rng, 1200 + i);
      data = res.data;
      session = res.session;
    }
    expect(session.pending[0].isRetry).toBe(true);
    res = answerPractice(view, data, session, ["o2"], rng, 1400);
    expect(res.record.correct).toBe(false);
    expect(res.data.progress["paper::ch::q001"].status).toBe("pending");
    expect(res.session.pending.some((e) => e.isRetry && e.retryOf === "e1")).toBe(false);
  });

  it("一轮完成后的汇总区分首答、纠正与仍错", () => {
    const view = makeView(5);
    let data = emptyData();
    let session = createSession(view, data, setup, rng, 1000)!;
    let res = answerPractice(view, data, session, ["o2"], rng, 1100);
    data = res.data;
    session = res.session;
    const answers: Record<string, string[]> = {
      "paper::ch::q002": ["o1"],
      "paper::ch::q003": ["o1"],
      "paper::ch::q004": ["o1"],
      "paper::ch::q001": ["o1"],
      "paper::ch::q005": ["o1"],
    };
    for (let i = 0; i < 5; i++) {
      const key = session.pending[0].questionKey;
      res = answerPractice(view, data, session, answers[key], rng, 1200 + i);
      data = res.data;
      session = res.session;
    }
    expect(session.pending.length).toBe(0);
    const summary = summarizeSession(session, session.done, 2000);
    expect(summary.planned).toBe(5);
    expect(summary.answered).toBe(5);
    expect(summary.firstCorrect).toBe(4);
    expect(summary.corrected).toBe(1);
    expect(summary.stillWrong).toBe(0);
    expect(summary.firstCorrectRate).toBeCloseTo(0.8);
    const committed = commitSession(data, session, summary);
    expect(committed.data.history.length).toBe(1);
    expect(committed.data.history[0].paperId).toBe("paper");
    expect(committed.data.history[0].paperTitle).toBe("测试卷");
    expect(committed.data.activeSession).toBeUndefined();
  });
});

describe("随机抽题的优先级", () => {
  const pending = {
    status: "pending" as const,
    practiceAttempts: 1,
    practiceCorrect: 0,
    examAttempts: 0,
    examCorrect: 0,
    retryCorrect: 0,
    retryWrong: 0,
    wrongCount: 1,
    everWrong: true,
    lastAnsweredAt: 1,
  };
  const known = { ...pending, status: "known" as const, practiceCorrect: 1, wrongCount: 0, everWrong: false };

  it("错题最多占一半，其余优先未做", () => {
    const view = makeView(30);
    const data = emptyData();
    const pool = view.subjects[0].questions;
    pool.slice(0, 10).forEach((qq) => (data.progress[qq.key] = { ...pending }));
    const picked = samplePriorityPool(pool, 10, data, "practice", rng);
    expect(picked.length).toBe(10);
    expect(picked.filter((x) => data.progress[x.key]?.status === "pending").length).toBe(5);
    expect(picked.filter((x) => !data.progress[x.key]).length).toBe(5);
  });

  it("未做不足时用剩余错题补；未做清空后优先错题", () => {
    const view = makeView(20);
    const data = emptyData();
    const pool = view.subjects[0].questions;
    pool.slice(0, 8).forEach((qq) => (data.progress[qq.key] = { ...pending }));
    pool.slice(8, 18).forEach((qq) => (data.progress[qq.key] = { ...known }));
    const picked = samplePriorityPool(pool, 10, data, "practice", rng);
    expect(picked.length).toBe(10);
    expect(picked.filter((x) => data.progress[x.key]?.status === "pending").length).toBe(8);
    expect(picked.filter((x) => !data.progress[x.key]).length).toBe(2);

    const data2 = emptyData();
    pool.slice(0, 4).forEach((qq) => (data2.progress[qq.key] = { ...pending }));
    pool.slice(4).forEach((qq) => (data2.progress[qq.key] = { ...known }));
    const picked2 = samplePriorityPool(pool, 10, data2, "practice", rng);
    expect(picked2.length).toBe(10);
    expect(picked2.filter((x) => data2.progress[x.key].status === "pending").length).toBe(4);
  });

  it("题量选全部时包含范围内所有题", () => {
    const view = makeView(12);
    const picked = samplePriorityPool(view.subjects[0].questions, "all", emptyData(), "practice", rng);
    expect(picked.length).toBe(12);
    expect(new Set(picked.map((x) => x.key)).size).toBe(12);
  });
});

describe("模拟考", () => {
  it("可以改答案、跳题；交卷统一判分；未答算错且无复测", () => {
    const view = makeView(4);
    const data = emptyData();
    let session = createSession(view, data, { ...setup, kind: "exam", ordering: "random", countSetting: "all" }, rng, 1000)!;
    expect(session.pending.length).toBe(0);
    expect(session.currentIndex).toBe(0);
    const e = session.planned;
    session = setExamAnswer(session, e[0].entryId, ["o1"]);
    session = setExamAnswer(session, e[1].entryId, ["o2"]);
    session = setExamAnswer(session, e[1].entryId, ["o1"]);
    session = setExamAnswer(session, e[3].entryId, ["o2"]);
    session = setExamIndex(session, 1);
    expect(session.currentIndex).toBe(1);
    const res = submitExam(view, data, session, 2000);
    expect(Object.keys(session.answers ?? {}).length).toBe(3);
    expect(session.answers?.[e[2].entryId]).toBeUndefined();
    expect(res.summary.planned).toBe(4);
    expect(res.summary.answered).toBe(3);
    expect(res.summary.firstCorrect).toBe(2);
    expect(res.summary.unanswered).toBe(1);
    expect(res.summary.stillWrong).toBe(2);
    expect(res.summary.score).toBeCloseTo(0.5);
    expect(res.data.progress[e[2].questionKey].status).toBe("pending");
    expect(res.data.progress[e[3].questionKey].status).toBe("pending");
    expect(res.data.progress[e[0].questionKey].status).toBe("known");
    expect(res.done.length).toBe(4);
  });
});

describe("翻卡速刷", () => {
  it("不会的卡隔 3 张回来；自评单独记录且不进入做题进度", () => {
    const view = makeView(5);
    let data = emptyData();
    let session = createSession(view, data, { ...setup, kind: "flip", ordering: "random", countSetting: "all" }, rng, 1000)!;
    const firstKey = session.pending[0].questionKey;
    session = revealFlip(session);
    expect(session.phase).toBe("answer");
    let res = rateFlipCard(view, data, session, "unknown", rng, 1100);
    data = res.data;
    session = res.session;
    expect(session.pending.length).toBe(5);
    expect(session.pending[3].isRetry).toBe(true);
    expect(data.progress[firstKey]).toBeUndefined();
    expect(data.flip[firstKey].status).toBe("unknown");
    for (let i = 0; i < 3; i++) {
      session = revealFlip(session);
      res = rateFlipCard(view, data, session, "known", rng, 1200 + i);
      data = res.data;
      session = res.session;
    }
    expect(session.pending[0].isRetry).toBe(true);
    session = revealFlip(session);
    res = rateFlipCard(view, data, session, "known", rng, 1300);
    data = res.data;
    session = res.session;
    expect(data.flip[firstKey].status).toBe("known");
    expect(session.pending.some((e) => e.isRetry)).toBe(false);
  });
});

describe("数据规范化", () => {
  it("拒绝坏数据，接受备份", () => {
    expect(normalizeData(null)).toBeNull();
    expect(normalizeData({ schemaVersion: 2, progress: {}, flip: {}, history: [] })).toBeNull();
    const data = emptyData();
    data.progress["a"] = {
      status: "pending",
      practiceAttempts: 1,
      practiceCorrect: 0,
      examAttempts: 0,
      examCorrect: 0,
      retryCorrect: 0,
      retryWrong: 0,
      wrongCount: 1,
      everWrong: true,
      lastAnsweredAt: 1,
    };
    const restored = normalizeData(JSON.parse(JSON.stringify(data)))!;
    expect(restored.progress["a"].status).toBe("pending");
  });
});

const _typecheck: RawQuestion | null = null;
void _typecheck;
