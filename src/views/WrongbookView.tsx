import { useState } from "preact/hooks";
import type { AppData, CatalogView, Paper, Question } from "../types";
import { Dialog, SoftkeyBar, optionLetter, splitExplain, typeLabel } from "../components/ui";
import { Icon } from "../components/icons";
import { getQuestionState } from "../lib/logic";

function WrongQuestionDialog(props: { question: Question; status: string; onClose: () => void }) {
  const q = props.question;
  const map = new Map(q.options.map((o) => [o.id, o.text]));
  const { lead, detail } = splitExplain(q.explanation);
  return (
    <Dialog title={`错题 · ${q.sourceNo ? `原题 ${q.sourceNo}` : "详情"}`} onClose={props.onClose}>
      <div class="review-dialog">
        <div class="q-tags">
          <span class="chip chip-blue">{typeLabel(q.type)}</span>
          <span class="chip chip-coral">{q.chapterTitle}</span>
          <span class="chip chip-coral">{props.status}</span>
        </div>
        <h3 class="review-stem">{q.stem}</h3>
        <div class="options">
          {q.options.map((o, idx) => {
            const ok = q.answer.includes(o.id);
            return (
              <div key={o.id} class={`opt ${ok ? "is-correct" : "is-dim"}`}>
                <span class="opt-badge">{optionLetter(idx)}</span>
                <span class="opt-text">{map.get(o.id)}</span>
                {ok ? (
                  <span class="opt-mark is-ok">
                    <Icon name="tick" />
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
        <div class="answer-panel">
          <p>
            <span>正确答案</span>
            <strong>
              {q.answer
                .map((id) => `${optionLetter(q.options.findIndex((o) => o.id === id))}. ${map.get(id) ?? id}`)
                .join("；")}
            </strong>
          </p>
        </div>
        <div class="explain">
          <div class="explain-head">
            <h4>解析</h4>
          </div>
          {lead ? <div class="explain-lead">{lead}</div> : null}
          {detail ? <div class="explain-detail">{detail}</div> : null}
          {!lead && !detail ? <div class="explain-detail">这道题暂时没有解析。</div> : null}
        </div>
      </div>
    </Dialog>
  );
}

export function WrongbookView(props: {
  data: AppData;
  catalog: CatalogView;
  onOpenPaper: (paperId: string) => void;
  onBack: () => void;
  onMenu: () => void;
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
    <section class="view view-wrongbook view-anim">
      <header class="view-head">
        <button type="button" class="tile tile-back m-only" aria-label="返回" onClick={props.onBack}>
          <Icon name="back" />
        </button>
        <div class="grow">
          <p class="kicker">复习 · 错题整理</p>
          <h1 class="title">错题本</h1>
          <div class="chips">
            <span class="chip chip-blue">按学科和试卷整理</span>
          </div>
        </div>
      </header>
      <div class="dot-rule" />

      {subjects.length === 0 ? (
        <div class="empty-block">
          <p class="empty-line">还没有错题。刷题或模拟考中答错的题会自动收进来。</p>
        </div>
      ) : (
        <div class="wrong-subjects">
          {subjects.map(({ subject, papers }) => (
            <section class="wrong-subject" key={subject.id}>
              <h2 class="group-title">{subject.name}</h2>
              <div class="menu-list">
                {papers.map(({ paper, wrong }) => (
                  <button key={paper.id} type="button" class="menu-row" onClick={() => props.onOpenPaper(paper.id)}>
                    <span class="tile tile-row">
                      <Icon name="wrongbook" />
                    </span>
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

      <SoftkeyBar left={{ label: "返回", onClick: props.onBack }} right={{ label: "菜单", onClick: props.onMenu }} />
    </section>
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
    <section class="view view-wrongpaper view-anim">
      <header class="view-head">
        <button type="button" class="tile tile-back m-only" aria-label="返回" onClick={props.onBack}>
          <Icon name="back" />
        </button>
        <div class="grow">
          <p class="kicker">{paper.subjectName} · 错题本</p>
          <h1 class="title">{paper.title}</h1>
          <div class="chips">
            <span class="chip chip-coral">错题 {totalWrong} 题</span>
            <span class="chip chip-blue">{groups.length} 个章节有错题</span>
          </div>
        </div>
      </header>
      <div class="dot-rule" />

      {groups.length === 0 ? (
        <div class="empty-block">
          <p class="empty-line">这套试卷目前没有错题。</p>
        </div>
      ) : (
        <div class="wrong-groups">
          {groups.map(({ chapter, questions }) => {
            const open = openKeys.includes(chapter.key);
            return (
              <section class={`wrong-group ${open ? "is-open" : ""}`} key={chapter.key}>
                <button
                  type="button"
                  class="wrong-group-head"
                  aria-expanded={open}
                  onClick={() => toggle(chapter.key)}
                >
                  <span class="wrong-group-title">{chapter.title}</span>
                  <span class="chip chip-coral">{questions.length} 题</span>
                  <span class="wrong-group-chev">
                    <Icon name={open ? "chevronDown" : "chevronRight"} size={18} />
                  </span>
                </button>
                {open ? (
                  <div class="compact-list">
                    {questions.map((q) => {
                      const status = getQuestionState(data, q.key) === "corrected" ? "已纠正" : "待巩固";
                      return (
                        <button key={q.key} type="button" class="compact-row" onClick={() => setViewing(q)}>
                          <span class="compact-no slab-dots" aria-hidden="true">
                            {q.sourceNo ? String(q.sourceNo).padStart(2, "0") : "·"}
                          </span>
                          <span class="compact-main">
                            <strong>{q.stem}</strong>
                            <span>
                              {typeLabel(q.type)} · {status}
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

      <SoftkeyBar
        left={{ label: "返回", onClick: props.onBack }}
        right={{
          label: "重练本卷错题",
          disabled: totalWrong === 0,
          onClick: () => props.onPracticeWrong(paper.chapters.map((c) => c.key)),
          primary: true,
        }}
      />
      {viewing ? (
        <WrongQuestionDialog
          question={viewing}
          status={getQuestionState(data, viewing.key) === "corrected" ? "已纠正" : "待巩固"}
          onClose={() => setViewing(null)}
        />
      ) : null}
    </section>
  );
}
