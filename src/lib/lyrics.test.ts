import { describe, expect, it } from "vitest";
import { lyricAt, parseLrc } from "./lyrics";

const sample = [
  "[00:02.00]作词：易家扬",
  "[00:08.00]作曲：刘沁",
  "[00:14.00]",
  "[00:16.29]十二月最后几天",
  "[00:16.29]The last days of December",
  "[00:21.51]没有一片雪",
].join("\n");

describe("LRC lyrics", () => {
  it("保留空文本时间戳，并把同时间第二行作为翻译", () => {
    const lines = parseLrc(sample);
    expect(lines.map((l) => [l.time, l.original, l.translation])).toEqual([
      [2, "作词：易家扬", ""],
      [8, "作曲：刘沁", ""],
      [14, "", ""],
      [16.29, "十二月最后几天", "The last days of December"],
      [21.51, "没有一片雪", ""],
    ]);
  });

  it("第一句时间之前没有当前歌词", () => {
    const lines = parseLrc(sample);
    expect(lyricAt(lines, 0)).toBeUndefined();
    expect(lyricAt(lines, 1.8)).toBeUndefined();
  });

  it("进入空文本时间戳后清空歌词，直到下一句出现", () => {
    const lines = parseLrc(sample);
    expect(lyricAt(lines, 8)?.original).toBe("作曲：刘沁");
    expect(lyricAt(lines, 13.7)?.original).toBe("作曲：刘沁");
    expect(lyricAt(lines, 14)?.original).toBe("");
    expect(lyricAt(lines, 16.0)?.original).toBe("");
    expect(lyricAt(lines, 16.2)?.original).toBe("十二月最后几天");
    expect(lyricAt(lines, 16.2)?.translation).toBe("The last days of December");
  });

  it("支持 150ms 提前容差", () => {
    const lines = parseLrc(sample);
    expect(lyricAt(lines, 1.85)?.original).toBe("作词：易家扬");
    expect(lyricAt(lines, 1.84)).toBeUndefined();
  });

  it("没有时间戳的纯空行不会产生歌词", () => {
    expect(parseLrc("\n\n[00:05.00]\n\n[00:06.00]测试\n")).toHaveLength(2);
  });
});
