export interface LyricLine {
  time: number;
  original: string;
  translation: string;
}

/** 解析 LRC：保留空文本时间戳（表示该时段明确无歌词），同一时间的第二行作为翻译。 */
export function parseLrc(text: string): LyricLine[] {
  const out: LyricLine[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\](.*)$/.exec(raw.trim());
    if (!m) continue;
    const line = m[3].trim();
    const time = Number(m[1]) * 60 + Number(m[2]);
    const last = out[out.length - 1];
    if (last && Math.abs(last.time - time) < 0.01) {
      if (!last.translation) last.translation = line;
    } else {
      out.push({ time, original: line, translation: "" });
    }
  }
  return out;
}

/** 取当前时间对应的歌词行；首句时间之前返回 undefined，空文本行也会覆盖前一句。 */
export function lyricAt(lines: readonly LyricLine[], current: number, lead = 0.15): LyricLine | undefined {
  let entry: LyricLine | undefined;
  for (const line of lines) {
    if (line.time <= current + lead) entry = line;
    else break;
  }
  return entry;
}
