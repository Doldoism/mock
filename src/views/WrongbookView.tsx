import { useState } from "preact/hooks";
import type { AppData, CatalogView, Paper, Question } from "../types";
import { Dialog, optionLetter, splitExplain, tapActivate, typeLabel } from "../components/ui";
import { ClozeAnswerList, ClozePrompt, TermTokens, plainStem } from "../components/QuestionBlocks";
import { Icon } from "../components/icons";
import { getQuestionState } from "../lib/logic";
import { evaluateTerm, isChoice, isCloze, isTerm } from "../lib/questions";

function WrongQuestionDialog(props: { question: Question; status: string; onClose: () => void }) {
  const q = props.question;
  const { lead, detail } = splitExplain(q.explanation);
  const choice = isChoice(q) ? q : null;
  const map = choice ? new Map(choice.options.map((o) => [o.id, o.text])) : new Map<string, string>();
  const termEval = isTerm(q) ? evaluateTerm(q, "", 0) : null;
  return (
    <Dialog title={`错题 · ${q.sourceNo ? `原题 ${q.sourceNo}` : "详情"}`} onClose={props.onClose}>
      <div class="review-dialog">
        <div class="q-tags">
          <span class="chip chip-coral">{q.chapterTitle}</span>
          <span class="chip chip-coral">{props.status}</span>
        </div>
        {choice ? (
          <>
            <h3 class="review-stem">
              <span class="chip chip-blue stem-type">{typeLabel(q.type)}</span>
              {q.stem}
            </h3>
            <div class="options">
              {choice.options.map((o, idx) => {
                const ok = choice.answer.includes(o.id);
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
                  {choice.answer
                    .map((id) => `${optionLetter(choice.options.findIndex((o) => o.id === id))}. ${map.get(id) ?? id}`)
                    .join("；")}
                </strong>
              </p>
            </div>
          </>
        ) : isCloze(q) ? (
          <>
            <h3 class="review-stem cloze-stem">
              <span class="chip chip-blue stem-type">{typeLabel(q.type)}</span>
              <ClozePrompt question={q} mode="blank" />
            </h3>
            <ClozeAnswerList question={q} />
          </>
        ) : isTerm(q) ? (
          <>
            <h3 class="review-stem">
              <span class="chip chip-blue stem-type">{typeLabel(q.type)}</span>
              {q.stem}
            </h3>
            <div class="term-answer-card">
              <div class="term-answer-head">
                <h4>标准答案</h4>
              </div>
              <TermTokens question={q} mode="levels" />
            </div>
          </>
        ) : null}
        {lead || detail ? (
          <div class="explain">
            <div class="explain-head">
              <h4>解析</h4>
            </div>
            {lead ? <div class="explain-lead">{lead}</div> : null}
            {detail ? <div class="explain-detail">{detail}</div> : null}
          </div>
        ) : null}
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
    <section class="view view-wrongbook view-anim">
      <header class="view-head">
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
                  <button
                    key={paper.id}
                    type="button"
                    class="menu-row"
                    onClick={(e) => tapActivate(e.currentTarget as HTMLElement, () => props.onOpenPaper(paper.id))}
                  >
                    <Icon name="wrongbook" class="row-ic" />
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
    </section>
  );
}

export function WrongPaperView(props: {
  data: AppData;
  paper: Paper;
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
                        <button
                          key={q.key}
                          type="button"
                          class="compact-row"
                          onClick={(e) => tapActivate(e.currentTarget as HTMLElement, () => setViewing(q))}
                        >
                          <span class="compact-no slab-dots" aria-hidden="true">
                            {q.sourceNo ? String(q.sourceNo).padStart(2, "0") : "·"}
                          </span>
                          <span class="compact-main">
                            <strong>{plainStem(q)}</strong>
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

      {totalWrong > 0 ? (
        <div class="page-actions">
          <button
            type="button"
            class="btn btn-primary"
            onClick={() => props.onPracticeWrong(paper.chapters.map((c) => c.key))}
          >
            <span>重练本卷错题</span>
            <Icon name="go" size={18} />
          </button>
        </div>
      ) : null}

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
