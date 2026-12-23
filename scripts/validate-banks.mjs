// 校验题库 JSON 是否符合 docs/题库处理规则.md。
// 用法：node scripts/validate-banks.mjs "Xi Thought mocks"
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2] || "Xi Thought mocks";
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .sort();

let errors = 0;
let warnings = 0;
const paperIds = new Set();
const globalStems = new Map();
const summary = [];

const letterPrefix = /^[A-HＡ-Ｈ]\s*[.．、:：)）]/u;
const letterRef = /(?:选|答案(?:是|为)?|正确(?:选项|答案)?(?:是|为)?)\s*[A-H](?![A-Za-z])|[A-H]\s*(?:项|选项)|[A-H]\s*[.．、]/u;
const allOfAbove = /(以上|上述|以上各项|以上全部).{0,6}(都|均|全)?(对|正确|错|不正确|不对|不是)|以上(都|均|全)?[是对错]/u;

function checkFile(file) {
  const full = path.join(dir, file);
  const rel = file;
  const err = (m) => {
    errors++;
    console.log(`  [ERROR] ${rel}: ${m}`);
  };
  const warn = (m) => {
    warnings++;
    console.log(`  [WARN ] ${rel}: ${m}`);
  };

  let data;
  try {
    data = JSON.parse(fs.readFileSync(full, "utf8").replace(/^\uFEFF/, ""));
  } catch (e) {
    err(`JSON 解析失败: ${e.message}`);
    return null;
  }

  if (data.schemaVersion !== 1) warn(`schemaVersion 不是 1: ${JSON.stringify(data.schemaVersion)}`);
  if (!data.paperId || !/^[a-z0-9-]+$/.test(data.paperId)) err(`paperId 不合规: ${JSON.stringify(data.paperId)}`);
  if (paperIds.has(data.paperId)) err(`paperId 重复: ${data.paperId}`);
  paperIds.add(data.paperId);
  if (!data.subject) err("缺少 subject");
  if (!data.title) err("缺少 title");
  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    err("questions 为空或不是数组");
    return null;
  }
  if (data.issues !== undefined && !Array.isArray(data.issues)) err("issues 不是数组");

  const qIds = new Set();
  const sourceKeys = new Set();
  const types = { single: 0, multiple: 0 };
  const chapters = new Map();
  const issues = Array.isArray(data.issues) ? data.issues : [];

  for (const [i, q] of data.questions.entries()) {
    const where = `第 ${i + 1} 题 (${q.id || "无 id"})`;
    if (!q.id || !/^q\d{3,}$/.test(q.id)) err(`${where}: id 不合规`);
    if (qIds.has(q.id)) err(`${where}: id 重复`);
    qIds.add(q.id);

    if (typeof q.sourceNo !== "string") warn(`${where}: sourceNo 不是字符串`);
    const sk = `${q.type}#${q.sourceNo}`;
    if (sourceKeys.has(sk)) err(`${where}: 同一题型下 sourceNo 重复 (${q.sourceNo})`);
    sourceKeys.add(sk);

    if (!["single", "multiple"].includes(q.type)) {
      err(`${where}: type 不合规 (${q.type})`);
    } else {
      types[q.type]++;
    }

    if (typeof q.chapter !== "string" || !q.chapter.trim()) err(`${where}: 缺少 chapter`);
    else chapters.set(q.chapter, (chapters.get(q.chapter) || 0) + 1);

    if (typeof q.stem !== "string" || !q.stem.trim()) err(`${where}: stem 为空`);
    else {
      if (/^\s*\(?\d+\s*[).、．]/u.test(q.stem)) warn(`${where}: stem 可能残留题号前缀`);
      const norm = q.stem.replace(/\s+/g, "");
      if (globalStems.has(norm)) warn(`${where}: 题干疑似重复 (与 ${globalStems.get(norm)} 相同)`);
      else globalStems.set(norm, `${data.paperId}/${q.id}`);
    }

    if (!Array.isArray(q.options) || q.options.length < 2) {
      err(`${where}: options 少于 2 个`);
      continue;
    }
    const optIds = new Set();
    const optTexts = new Set();
    for (const [j, o] of q.options.entries()) {
      if (!o || typeof o.id !== "string") err(`${where}: 第 ${j + 1} 个选项缺少 id`);
      if (optIds.has(o?.id)) err(`${where}: 选项 id 重复 (${o?.id})`);
      optIds.add(o?.id);
      if (typeof o?.text !== "string" || !o.text.trim()) err(`${where}: 选项 ${o?.id} text 为空`);
      else {
        if (letterPrefix.test(o.text.trim())) warn(`${where}: 选项 ${o.id} 可能带字母前缀: ${o.text.trim().slice(0, 24)}`);
        const ot = o.text.trim();
        if (optTexts.has(ot)) warn(`${where}: 选项文本重复: ${ot.slice(0, 24)}`);
        optTexts.add(ot);
      }
    }

    if (!Array.isArray(q.answer)) {
      err(`${where}: answer 不是数组`);
    } else {
      if (q.type === "single" && q.answer.length !== 1) err(`${where}: 单选 answer 数量为 ${q.answer.length}`);
      if (q.type === "multiple" && q.answer.length < 2) err(`${where}: 多选 answer 数量为 ${q.answer.length}`);
      if (new Set(q.answer).size !== q.answer.length) err(`${where}: answer 有重复选项`);
      for (const a of q.answer) if (!optIds.has(a)) err(`${where}: answer 含不存在的选项 id ${a}`);
    }

    if (typeof q.explanation !== "string" || !q.explanation.trim()) {
      warn(`${where}: explanation 为空`);
    } else {
      if (letterRef.test(q.explanation)) {
        warn(`${where}: explanation 疑似用字母指代选项，需要人工确认: ${q.explanation.slice(0, 50)}…`);
      }
      if (/\b(?:A|B|C|D)\b/.test(q.explanation)) {
        // 只提示，不拦；解析中可能正常出现英文缩写。
      }
    }

    if (typeof q.shuffle !== "boolean") err(`${where}: shuffle 不是布尔值`);
    if (q.shuffle !== false) {
      const joined = q.options.map((o) => o.text || "").join(" ");
      if (allOfAbove.test(joined) || /选项\s*[A-H]|A\s*[和与、,，]\s*B/u.test(q.stem || "")) {
        warn(`${where}: 含“以上都对/选项字母引用”类内容，但 shuffle 不是 false`);
      }
    }
    if (q.tags !== undefined && !Array.isArray(q.tags)) err(`${where}: tags 不是数组`);
  }

  for (const iss of issues) {
    if (!iss || typeof iss !== "object" || !iss.type || !iss.detail) warn(`issues 条目缺少 type/detail: ${JSON.stringify(iss).slice(0, 60)}`);
  }

  return { file, paperId: data.paperId, title: data.title, version: data.version, count: data.questions.length, types, chapters: [...chapters], issues: issues.length, shuffleFalse: data.questions.filter((q) => q.shuffle === false).length };
}

console.log(`校验目录: ${path.resolve(dir)}\n`);
for (const file of files) {
  const s = checkFile(file);
  if (s) summary.push(s);
}

console.log("\n=== 汇总 ===");
let total = 0;
for (const s of summary) {
  total += s.count;
  console.log(
    `${s.file} | ${s.paperId} | ${s.title} | ${s.count} 题 (单 ${s.types.single} / 多 ${s.types.multiple}) | 章节: ${s.chapters.map(([c, n]) => `${c}(${n})`).join("、")} | shuffle=false ${s.shuffleFalse} | issues ${s.issues}`,
  );
}
console.log(`\n共 ${summary.length} 份 / ${total} 题；错误 ${errors} 条，警告 ${warnings} 条。`);
process.exitCode = errors > 0 ? 1 : 0;
