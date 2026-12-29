import { describe, expect, it } from "vitest";
import type { ClozeQuestionData, TermQuestionData } from "../types";
import {
  chooseHiddenBlankIds,
  evaluateCloze,
  evaluateTerm,
  nextTermHint,
  normalizeText,
  seededRng,
  shuffledWordBank,
} from "./questions";

const cloze = (patch: Partial<ClozeQuestionData> = {}): ClozeQuestionData => ({
  id: "c1",
  sourceNo: "1",
  type: "cloze",
  chapter: "填空",
  stem: "中药商品养护手段：{{b1}}、{{b2}}、{{b3}}、{{b4}}",
  blanks: [
    { id: "b1", answers: ["埋藏法"] },
    { id: "b2", answers: ["对抗养护法", "对抗法"] },
    { id: "b3", answers: ["药剂熏蒸法"] },
    { id: "b4", answers: ["气调法", "气调养护法"] },
  ],
  unordered: true,
  randomHide: 0,
  ...patch,
});

const term = (): TermQuestionData => ({
  id: "t1",
  sourceNo: "1",
  type: "term",
  chapter: "名词解释",
  stem: "蚯蚓头",
  answer: "防风根头部有明显密集的环纹，有的环纹上残存棕褐色毛状叶基",
  tokens: [
    { text: "防风", level: 2 },
    { text: "根头部", level: 2, aliases: ["根头"] },
    { text: "有", level: 0 },
    { text: "明显", level: 1 },
    { text: "密集", level: 2 },
    { text: "的", level: 0 },
    { text: "环纹", level: 2 },
    { text: "，", level: 0 },
    { text: "有的", level: 0 },
    { text: "环纹", level: 0 },
    { text: "上", level: 0 },
    { text: "残存", level: 1 },
    { text: "棕褐色", level: 1 },
    { text: "毛状叶基", level: 2 },
  ],
});

describe("文本归一化", () => {
  it("忽略空白、标点、全半角和大小写差异", () => {
    expect(normalizeText(" Ａ、Ｂ。 c ")).toBe("abc");
    expect(normalizeText("《药品经营质量管理规范》")).toBe("药品经营质量管理规范");
  });
});

describe("填空题判分", () => {
  it("无序多空与别名可任意顺序命中", () => {
    const q = cloze();
    const res = evaluateCloze(q, ["气调养护法", "埋藏法", "药剂熏蒸法", "对抗法"]);
    expect(res.correct).toBe(true);
    expect(res.details.every((d) => d.ok)).toBe(true);
  });

  it("有序空按位置匹配，缺空判错", () => {
    const q = cloze({
      stem: "血竭的来源：{{b1}}植物{{b2}}果实渗出的{{b3}}经加工制成",
      blanks: [
        { id: "b1", answers: ["棕榈科"] },
        { id: "b2", answers: ["麒麟竭"] },
        { id: "b3", answers: ["树脂"] },
      ],
      unordered: false,
    });
    expect(evaluateCloze(q, ["棕榈科", "麒麟竭", "树脂"]).correct).toBe(true);
    const partial = evaluateCloze(q, ["棕榈科", "", "树脂"]);
    expect(partial.correct).toBe(false);
    expect(partial.details.map((d) => d.ok)).toEqual([true, false, true]);
  });

  it("randomHide 只抽取指定数量的隐藏空位，结果保持原顺序", () => {
    const q = cloze({ randomHide: 2 });
    const ids = chooseHiddenBlankIds(q, () => 0.3);
    expect(ids.length).toBe(2);
    expect(ids.every((id) => ["b1", "b2", "b3", "b4"].includes(id))).toBe(true);
    expect(ids).toEqual(q.blanks.map((b) => b.id).filter((id) => ids.includes(id)));
  });
});

describe("选词填空词池", () => {
  it("整题词池按种子确定性打乱，保持原词块集合且不改动源数组", () => {
    const bank = ["冬麻", "春麻", "秋麻", "夏麻", "早麻", "晚麻"];
    const a = shuffledWordBank(bank, "entry-1");
    const b = shuffledWordBank(bank, "entry-1");
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual([...bank].sort());
    expect(bank).toEqual(["冬麻", "春麻", "秋麻", "夏麻", "早麻", "晚麻"]);
    const varied = Array.from({ length: 8 }, (_, i) => shuffledWordBank(bank, `entry-${i + 10}`));
    expect(varied.some((x) => JSON.stringify(x) !== JSON.stringify(a))).toBe(true);
  });

  it("同一种子生成的随机序列稳定", () => {
    const r1 = seededRng("mock-seed");
    const r2 = seededRng("mock-seed");
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);
  });
});

describe("名词解释判分与提示", () => {
  it("按词元权重算分，提示次数按倍率折减", () => {
    const q = term();
    const full = q.answer;
    expect(evaluateTerm(q, full, 0).correct).toBe(true);
    expect(evaluateTerm(q, full, 0).score).toBe(100);
    expect(evaluateTerm(q, full, 1).score).toBe(80);
    expect(evaluateTerm(q, full, 2).score).toBe(60);
    expect(evaluateTerm(q, full, 3).score).toBe(0);
    expect(evaluateTerm(q, full, 3).correct).toBe(false);
    expect(evaluateTerm(q, "防风 根头 密集 环纹 毛状叶基", 0).correct).toBe(true);
    expect(evaluateTerm(q, "防风", 0).correct).toBe(false);
  });

  it("提示随机抽取含文字词元，过滤标点，数量按候选池一半且最多 3 个", () => {
    const q = term();
    const first = nextTermHint(q, { count: 0, revealed: [] }, () => 0.1);
    expect(first.count).toBe(1);
    expect(first.revealed.length).toBeGreaterThanOrEqual(1);
    expect(first.revealed.length).toBeLessThanOrEqual(3);
    for (const i of first.revealed) {
      expect(q.tokens[i].level).toBe(0);
      expect(normalizeText(q.tokens[i].text)).not.toBe("");
    }
    const second = nextTermHint(q, first, () => 0.2);
    expect(second.count).toBe(2);
    expect(second.revealed.length).toBeGreaterThan(first.revealed.length);
    for (const i of second.revealed.slice(first.revealed.length)) {
      expect(q.tokens[i].level).toBe(1);
    }
    const third = nextTermHint(q, second, () => 0.3);
    expect(third.count).toBe(3);
    expect(evaluateTerm(q, q.answer, 3).correct).toBe(false);
  });

  it("没有 level 1 时第 2 次提示会从剩余 level 0 补齐", () => {
    const q = term();
    q.tokens = q.tokens.map((t) => (t.level === 1 ? { ...t, level: 0 } : t));
    const first = nextTermHint(q, { count: 0, revealed: [] }, () => 0.2);
    const second = nextTermHint(q, first, () => 0.4);
    expect(second.count).toBe(2);
    expect(second.revealed.length).toBeGreaterThan(first.revealed.length);
    for (const i of second.revealed) expect(q.tokens[i].level).toBe(0);
  });
});
