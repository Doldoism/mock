import { describe, expect, it } from "vitest";
import { catalog } from "./catalog";
import { parseView, viewPath, type View } from "./routes";

const ctx = (hasActiveSession = false) => ({ catalog, hasActiveSession });

describe("视图路径", () => {
  it("生成可分享的学科与试卷路径", () => {
    expect(viewPath({ name: "subjects" })).toBe("/");
    expect(viewPath({ name: "subject", subjectId: "zhongyao-shangpin" })).toBe("/subject/zhongyao-shangpin");
    expect(viewPath({ name: "paper", paperId: "zhongyao-shangpin-final" })).toBe("/paper/zhongyao-shangpin-final");
    expect(viewPath({ name: "preview", paperId: "zhongyao-shangpin-final" })).toBe(
      "/paper/zhongyao-shangpin-final/preview",
    );
    expect(viewPath({ name: "session" })).toBe("/practice");
    expect(viewPath({ name: "settings" })).toBe("/settings");
    expect(viewPath({ name: "setup", paperId: "demo-paper-1", kind: "exam" })).toBe("/paper/demo-paper-1/setup/exam");
    expect(
      viewPath({ name: "setup", paperId: "demo-paper-1", kind: "practice", chapterKey: "demo-paper-1::demo-chapter-1" }),
    ).toContain("?chapter=");
  });

  it("解析路径并拒绝不存在的资源", () => {
    expect(parseView("/", "", ctx())).toEqual({ name: "subjects" });
    expect(parseView("/subject/zhongyao-shangpin/", "", ctx())).toEqual({
      name: "subject",
      subjectId: "zhongyao-shangpin",
    });
    expect(parseView("/paper/zhongyao-shangpin-final", "", ctx())).toEqual({
      name: "paper",
      paperId: "zhongyao-shangpin-final",
    });
    expect(parseView("/paper/zhongyao-shangpin-final/preview", "", ctx())).toEqual({
      name: "preview",
      paperId: "zhongyao-shangpin-final",
    });
    expect(parseView("/subject/not-exist", "", ctx())).toBeNull();
    expect(parseView("/paper/not-exist", "", ctx())).toBeNull();
    expect(parseView("/paper/not-exist/preview", "", ctx())).toBeNull();
    expect(parseView("/unknown/path", "", ctx())).toBeNull();
  });

  it("做题深链只在本机有未完成会话时可进入", () => {
    expect(parseView("/practice", "", ctx(false))).toBeNull();
    expect(parseView("/practice", "", ctx(true))).toEqual({ name: "session" });
  });

  it("配置页与统计页参数往返一致", () => {
    const setup: View = {
      name: "setup",
      paperId: "zhongyao-shangpin-final",
      kind: "practice",
      chapterKey: "zhongyao-shangpin-final::zhongyao-shangpin-choices",
    };
    const setupUrl = viewPath(setup);
    expect(parseView(setupUrl.split("?")[0], `?${setupUrl.split("?")[1]}`, ctx())).toEqual(setup);

    const stats: View = { name: "stats", subjectId: "zhongyao-shangpin", paperId: "zhongyao-shangpin-final" };
    const statsUrl = viewPath(stats);
    expect(parseView(statsUrl.split("?")[0], `?${statsUrl.split("?")[1]}`, ctx())).toEqual(stats);
  });
});
