// 把题库源文件按 manifest 聚合成 学科 → 试卷 → 章节 的 src/generated/catalog.json。
// 用法：node scripts/build-banks.mjs
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const manifestFile = path.join(root, "scripts", "bank-sources.json");
const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8"));
const outFile = path.join(root, "src", "generated", "catalog.json");

const errors = [];
const subjects = [];
const subjectIds = new Set();
const paperIds = new Set();
const chapterIds = new Set();

function expandSources(patterns) {
  const files = [];
  for (const pattern of patterns) {
    if (pattern.includes("*")) {
      const dir = path.dirname(pattern);
      const absDir = path.resolve(root, dir);
      if (!fs.existsSync(absDir)) {
        errors.push(`题库目录不存在: ${dir}`);
        continue;
      }
      const matched = fs
        .readdirSync(absDir)
        .filter((f) => f.endsWith(".json"))
        .sort((a, b) => a.localeCompare(b, "en"))
        .map((f) => path.posix.join(dir.replace(/\\/g, "/"), f));
      if (matched.length === 0) errors.push(`目录下没有 JSON: ${dir}`);
      files.push(...matched);
    } else {
      if (!fs.existsSync(path.resolve(root, pattern))) errors.push(`题库文件不存在: ${pattern}`);
      else files.push(pattern);
    }
  }
  return files;
}

function validateChapterSource(data, rel) {
  if (data.schemaVersion !== 1) errors.push(`${rel}: schemaVersion 应为 1`);
  if (!data.paperId || !/^[a-z0-9-]+$/.test(data.paperId)) errors.push(`${rel}: paperId 不合规`);
  if (!data.subject || !data.title) errors.push(`${rel}: 缺少 subject 或 title`);
  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    errors.push(`${rel}: questions 为空`);
    return;
  }
  const qIds = new Set();
  for (const q of data.questions) {
    if (!q.id || qIds.has(q.id)) errors.push(`${rel}: 题目 id 缺失或重复 (${q.id})`);
    qIds.add(q.id);
    if (!["single", "multiple", "cloze", "term"].includes(q.type)) errors.push(`${rel}/${q.id}: type 不合规`);
    if (!q.chapter || !q.stem) errors.push(`${rel}/${q.id}: 缺少 chapter 或 stem`);

    if (q.type === "single" || q.type === "multiple") {
      if (!Array.isArray(q.options) || q.options.length < 2) errors.push(`${rel}/${q.id}: options 少于 2 个`);
      const optIds = new Set((q.options || []).map((o) => o.id));
      if (!Array.isArray(q.answer) || q.answer.length === 0) errors.push(`${rel}/${q.id}: answer 为空`);
      for (const a of q.answer || []) if (!optIds.has(a)) errors.push(`${rel}/${q.id}: answer 含未知选项 ${a}`);
      if (q.type === "single" && q.answer?.length !== 1) errors.push(`${rel}/${q.id}: 单选答案数量不为 1`);
      if (q.type === "multiple" && (q.answer?.length || 0) < 2) errors.push(`${rel}/${q.id}: 多选答案少于 2 个`);
    } else if (q.type === "cloze") {
      if (!Array.isArray(q.blanks) || q.blanks.length === 0) {
        errors.push(`${rel}/${q.id}: blanks 为空`);
        continue;
      }
      const ids = q.blanks.map((b) => b.id);
      if (new Set(ids).size !== ids.length) errors.push(`${rel}/${q.id}: blank id 重复`);
      const placeholders = [...String(q.stem || "").matchAll(/\{\{([^}]+)\}\}/g)].map((m) => m[1]);
      if (placeholders.join(",") !== ids.join(",")) errors.push(`${rel}/${q.id}: stem 占位符与 blanks 不一致`);
      for (const b of q.blanks) {
        if (!b.id || !Array.isArray(b.answers) || b.answers.length === 0 || b.answers.some((a) => typeof a !== "string" || !a.trim())) {
          errors.push(`${rel}/${q.id}: blank ${b.id} 的 answers 不合规`);
        }
        const extra = Object.keys(b).filter((k) => !["id", "answers"].includes(k));
        if (extra.length) errors.push(`${rel}/${q.id}: blank ${b.id} 含多余字段 ${extra.join(",")}`);
      }
      if (q.unordered !== undefined && typeof q.unordered !== "boolean") errors.push(`${rel}/${q.id}: unordered 不是布尔值`);
      const hide = q.randomHide ?? 0;
      if (!Number.isInteger(hide) || hide < 0 || hide >= q.blanks.length) errors.push(`${rel}/${q.id}: randomHide 不合规`);
      if (hide > 0 && q.unordered !== true) errors.push(`${rel}/${q.id}: randomHide 仅限 unordered 题`);
      if (q.wordBank !== undefined) {
        const norm = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
        if (!Array.isArray(q.wordBank) || q.wordBank.length === 0) {
          errors.push(`${rel}/${q.id}: wordBank 为空或不是数组`);
        } else {
          if (q.wordBank.some((x) => typeof x !== "string" || !x.trim())) errors.push(`${rel}/${q.id}: wordBank 含空项`);
          const norms = q.wordBank.map(norm);
          if (new Set(norms).size !== norms.length) errors.push(`${rel}/${q.id}: wordBank 归一化后有重复`);
          const std = new Set(q.blanks.map((b) => norm(b.answers?.[0])));
          const anyAnswer = new Set(q.blanks.flatMap((b) => (b.answers || []).map(norm)));
          for (const b of q.blanks) {
            if (!norms.includes(norm(b.answers?.[0]))) errors.push(`${rel}/${q.id}: wordBank 缺少空 ${b.id} 的标准答案「${b.answers?.[0]}」`);
          }
          for (const item of q.wordBank) {
            const n = norm(item);
            if (anyAnswer.has(n) && !std.has(n)) errors.push(`${rel}/${q.id}: wordBank 项「${item}」只匹配别名，应使用标准写法`);
          }
        }
      }
    } else if (q.type === "term") {
      if (typeof q.answer !== "string" || !q.answer.trim()) errors.push(`${rel}/${q.id}: term answer 为空`);
      if (!Array.isArray(q.tokens) || q.tokens.length === 0) {
        errors.push(`${rel}/${q.id}: term tokens 为空`);
        continue;
      }
      for (const t of q.tokens) {
        if (!t || typeof t.text !== "string" || !t.text) errors.push(`${rel}/${q.id}: token text 不合规`);
        if (![0, 1, 2].includes(t.level)) errors.push(`${rel}/${q.id}: token level 不合规`);
        if (t.aliases !== undefined && (!Array.isArray(t.aliases) || t.aliases.some((a) => typeof a !== "string" || !a.trim()))) {
          errors.push(`${rel}/${q.id}: token aliases 不合规`);
        }
      }
      if (q.tokens.map((t) => t.text).join("") !== q.answer) errors.push(`${rel}/${q.id}: tokens 拼接不等于 answer`);
      if (!q.tokens.some((t) => t.level === 2)) errors.push(`${rel}/${q.id}: 缺少 level 2 词元`);
    }
  }
}

for (const subject of manifest) {
  if (!subject.id || subjectIds.has(subject.id)) errors.push(`subject id 缺失或重复: ${subject.id}`);
  subjectIds.add(subject.id);
  const builtSubject = { id: subject.id, name: subject.name, papers: [] };

  for (const paper of subject.papers || []) {
    if (!paper.id || paperIds.has(paper.id)) errors.push(`paper id 缺失或重复: ${paper.id}`);
    paperIds.add(paper.id);
    const builtPaper = { id: paper.id, title: paper.title, chapters: [] };

    for (const rel of expandSources(paper.sources || [])) {
      const abs = path.resolve(root, rel);
      if (!fs.existsSync(abs)) continue;
      let data;
      try {
        data = JSON.parse(fs.readFileSync(abs, "utf8").replace(/^\uFEFF/, ""));
      } catch (e) {
        errors.push(`${rel}: JSON 解析失败: ${e.message}`);
        continue;
      }
      validateChapterSource(data, rel);
      if (data.subject && subject.name && data.subject !== subject.name) {
        errors.push(`${rel}: subject「${data.subject}」与所属学科「${subject.name}」不一致`);
      }
      if (!data.paperId || chapterIds.has(data.paperId)) errors.push(`${rel}: 章节目录 id 缺失或重复 (${data.paperId})`);
      chapterIds.add(data.paperId);
      if (!Array.isArray(data.questions)) continue;
      builtPaper.chapters.push({
        id: data.paperId,
        title: data.title,
        chapter: data.questions[0]?.chapter || "",
        sourceFile: rel,
        questions: data.questions,
      });
    }
    builtSubject.papers.push(builtPaper);
  }
  subjects.push(builtSubject);
}

if (errors.length) {
  console.error("题库构建失败：");
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}

const catalog = { schemaVersion: 2, subjects };
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(catalog, null, 2) + "\n", "utf8");

console.log(`已生成 ${path.relative(root, outFile)}`);
for (const subject of subjects) {
  const qCount = subject.papers.reduce((n, p) => n + p.chapters.reduce((m, c) => m + c.questions.length, 0), 0);
  const chapterCount = subject.papers.reduce((n, p) => n + p.chapters.length, 0);
  console.log(`- ${subject.name}: ${subject.papers.length} 套卷 / ${chapterCount} 章 / ${qCount} 题`);
}
