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
    if (!["single", "multiple"].includes(q.type)) errors.push(`${rel}/${q.id}: type 不合规`);
    if (!Array.isArray(q.options) || q.options.length < 2) errors.push(`${rel}/${q.id}: options 少于 2 个`);
    const optIds = new Set((q.options || []).map((o) => o.id));
    if (!Array.isArray(q.answer) || q.answer.length === 0) errors.push(`${rel}/${q.id}: answer 为空`);
    for (const a of q.answer || []) if (!optIds.has(a)) errors.push(`${rel}/${q.id}: answer 含未知选项 ${a}`);
    if (q.type === "single" && q.answer?.length !== 1) errors.push(`${rel}/${q.id}: 单选答案数量不为 1`);
    if (q.type === "multiple" && (q.answer?.length || 0) < 2) errors.push(`${rel}/${q.id}: 多选答案少于 2 个`);
    if (!q.chapter || !q.stem) errors.push(`${rel}/${q.id}: 缺少 chapter 或 stem`);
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
