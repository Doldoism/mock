// 在每道题的解析里，把“定位”第一句与后面的详解用空行隔开（幂等）。
// 用法：node scripts/split-explanations.mjs
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve("Xi Thought mocks");
let changed = 0;
let skipped = 0;
const anomalies = [];

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
  const full = path.join(dir, file);
  const data = JSON.parse(fs.readFileSync(full, "utf8"));
  let fileChanged = false;
  for (const q of data.questions || []) {
    const e = String(q.explanation || "");
    if (!e) {
      anomalies.push(`${file}/${q.id}: 空解析`);
      continue;
    }
    if (e.includes("\n\n")) {
      skipped++;
      continue;
    }
    const stop = e.indexOf("。");
    if (stop < 0) {
      anomalies.push(`${file}/${q.id}: 找不到首个句号`);
      continue;
    }
    const pos = e.slice(0, stop + 1).trim();
    const rest = e.slice(stop + 1).trim();
    if (!pos.startsWith("定位：")) anomalies.push(`${file}/${q.id}: 首句不是定位：${pos.slice(0, 30)}`);
    if (!rest) {
      anomalies.push(`${file}/${q.id}: 定位后没有详解`);
      continue;
    }
    q.explanation = `${pos}\n\n${rest}`;
    changed++;
    fileChanged = true;
  }
  if (fileChanged) fs.writeFileSync(full, JSON.stringify(data, null, 2) + "\n", "utf8");
}

console.log(`解析拆分完成：修改 ${changed} 条，已拆分跳过 ${skipped} 条，异常 ${anomalies.length} 条。`);
if (anomalies.length) for (const a of anomalies.slice(0, 30)) console.log("  - " + a);
