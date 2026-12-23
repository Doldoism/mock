import { useState } from "preact/hooks";
import type { AppData, CatalogView, Paper, Question } from "../types";
import { Dialog, SoftkeyBar, optionLetter } from "../components/ui";
import { Icon } from "../components/icons";
import { getQuestionState } from "../lib/logic";

function WrongQuestionDialog(props: { question: Question; status: string; onClose: () => void }) {
  const q = props.question;
  const map = new Map(q.options.map((o) => [o.id, o.text]));
  return (
    <Dialog title={`错题 · ${q.sourceNo ? `原题 ${q.sourceNo}` : "详情"}`} onClose={props.onClose}>
      <div class="review-dialog">
        <div class="question-tags">
          <span class="tag is-type">{q.type === "single" ? "单选题" : "多选题"}</span>
          <span class="tag">{q.chapterTitle}</span>
          <span class="tag is-accent">{props.status}</span>
        </div>
        <h3 class="review-stem">{q.stem}</h3>
        <div class="option-list">
          {q.options.map((o, idx) => {
            const ok = q.answer.includes(o.id);
            return (
              <div key={o.id} class={`option-row ${ok ? "is-correct" : ""}`}>
                <span class="option-letter">{optionLetter(idx)}</span>
                <span class="option-text">{map.get(o.id)}</span>
                {ok ? <span class="option-mark">✓</span> : null}
              </div>
            );
          })}
        </div>
        <div class="answer-panel is-no">
          <p>
            <span>正确答案</span>
            <strong>
              {q.answer.map((id) => `${optionLetter(q.options.findIndex((o) => o.id === id))}. ${map.get(id) ?? id}`).join("；")}
            </strong>
          </p>
        </div>
        <section class="explain-box">
          <h2>解析</h2>
          <p>{q.explanation || "这道题暂时没有解析。"}</p>
        </section>
      </div>
    </Dialog>
  );
}

export function WrongbookView(props: {
  data: AppData;
  catalog: CatalogView;
  onOpenPaper: (paperId: string) => void;
}) {
  const { data, catalog } = props;
  const subjects = catalog.subjects
    .map((subject) => ({
      subject,
      papers: subject.papers
        .map((paper) => ({
          paper,
          wrong: paper.questions.filter((q) => ["pending", "corrected"].includes(getQuestionState(data, q.key))).length,
        }))
        .filter((x) => x.wrong > 0),
    }))
    .filter((s) => s.papers.length > 0);

  return (
    <div class="view">
      <div class="view-body">
        <header class="page-head">
          <h1>错题本</h1>
          <p class="page-meta">按学科和试卷整理</p>
        </header>

        {subjects.length === 0 ? (
          <p class="empty-line">还没有错题。刷题或模拟考中答错的题会自动收进来。</p>
        ) : (
          <div class="wrong-subjects">
            {subjects.map(({ subject, papers }) => (
              <section class="wrong-subject" key={subject.id}>
                <h2 class="group-title">{subject.name}</h2>
                <div class="menu-list">
                  {papers.map(({ paper, wrong }) => (
                    <button key={paper.id} type="button" class="menu-row" onClick={() => props.onOpenPaper(paper.id)}>
                      <span class="menu-row-main">
                        <strong class="menu-row-title">{paper.title}</strong>
                        <span class="menu-row-meta">错题 {wrong} 题</span>
                      </span>
                      <Icon name="chevronRight" size={20} />
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function WrongPaperView(props: {
  data: AppData;
  paper: Paper;
  onBack: () => void;
  onPracticeWrong: (scopeKeys: string[]) => void;
}) {
  const { data, paper } = props;
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const [viewing, setViewing] = useState<Question | null>(null);

  const groups = paper.chapters
    .map((ch) => ({
      chapter: ch,
      questions: ch.questions.filter((q) => ["pending", "corrected"].includes(getQuestionState(data, q.key))),
    }))
    .filter((g) => g.questions.length > 0);
  const totalWrong = groups.reduce((n, g) => n + g.questions.length, 0);

  function toggle(key: string) {
    setOpenKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  return (
    <div class="view">
      <div class="view-body">
        <header class="page-head">
          <p class="page-context">{paper.subjectName}</p>
          <h1>{paper.title}</h1>
          <p class="page-meta">错题 {totalWrong} 题 · {groups.length} 个章节有错题</p>
        </header>

        {groups.length === 0 ? (
          <p class="empty-line">这套试卷目前没有错题。</p>
        ) : (
          <div class="wrong-groups">
            {groups.map(({ chapter, questions }) => {
              const open = openKeys.includes(chapter.key);
              return (
                <section class={`wrong-group ${open ? "is-open" : ""}`} key={chapter.key}>
                  <button type="button" class="wrong-group-head" aria-expanded={open} onClick={() => toggle(chapter.key)}>
                    <span class="wrong-group-title">{chapter.title}</span>
                    <span class="wrong-group-count">{questions.length} 题</span>
                    <Icon name={open ? "chevronLeft" : "chevronRight"} size={18} />
                  </button>
                  {open ? (
                    <div class="compact-list">
                      {questions.map((q) => {
                        const status = getQuestionState(data, q.key) === "corrected" ? "已纠正" : "待巩固";
                        return (
                          <button key={q.key} type="button" class="compact-row" onClick={() => setViewing(q)}>
                            <span class="compact-no">{q.sourceNo ? String(q.sourceNo).padStart(2, "0") : "·"}</span>
                            <span class="compact-main">
                              <strong>{q.stem}</strong>
                              <span>
                                {q.type === "single" ? "单选" : "多选"} · {status}
                              </span>
                            </span>
                            <Icon name="chevronRight" size={18} />
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        )}
      </div>

      <SoftkeyBar
        left={{ label: "返回", onClick: props.onBack }}
        right={{
          label: "重练本卷错题",
          disabled: totalWrong === 0,
          onClick: () => props.onPracticeWrong(paper.chapters.map((c) => c.key)),
        }}
      />

      {viewing ? (
        <WrongQuestionDialog
          question={viewing}
          status={getQuestionState(data, viewing.key) === "corrected" ? "已纠正" : "待巩固"}
          onClose={() => setViewing(null)}
        />
      ) : null}
    </div>
  );
}
