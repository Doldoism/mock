import type { AppData, Subject } from "../types";
import { Icon } from "../components/icons";
import { SoftkeyBar, pad2 } from "../components/ui";
import { countsForPaper, knownCount, needsWorkCount } from "../lib/stats";
import { sessionModeLabel } from "../lib/logic";

export function SubjectView(props: {
  subject: Subject;
  data: AppData;
  onOpenPaper: (paperId: string) => void;
  onResume: () => void;
  onBack: () => void;
  onMenu: () => void;
}) {
  const { subject, data } = props;
  return (
    <section class="view view-subject view-anim">
      <header class="view-head">
        <button type="button" class="tile tile-back m-only" aria-label="返回" onClick={props.onBack}>
          <Icon name="back" />
        </button>
        <div class="grow">
          <p class="kicker">学科 · 试卷列表</p>
          <h1 class="title">{subject.name}</h1>
          <div class="chips">
            <span class="chip chip-blue">{subject.papers.length} 套卷</span>
            <span class="chip chip-blue">{subject.chapters.length} 章</span>
            <span class="chip chip-coral">{subject.questions.length} 题</span>
          </div>
        </div>
      </header>
      <div class="dot-rule" />

      <div class="subject-list">
        {subject.papers.map((paper, i) => {
          const c = countsForPaper(paper, data);
          const active = data.activeSession && data.activeSession.paperId === paper.id ? data.activeSession : null;
          const meta = `${paper.chapters.length} 章 · ${paper.questions.length} 题 · 已会 ${knownCount(c)} / ${c.total}`;
          return (
            <button
              key={paper.id}
              type="button"
              class="subject-card paper-card"
              onClick={() => (active ? props.onResume() : props.onOpenPaper(paper.id))}
            >
              <span class="subject-num slab-dots" aria-hidden="true">
                {pad2(i + 1)}
              </span>
              <span class="subject-info">
                <span class="subject-name">{paper.title}</span>
                <span class="subject-meta">
                  {meta}
                  {needsWorkCount(c) > 0 ? ` · 待巩固 ${needsWorkCount(c)}` : ""}
                  {active ? ` · 继续${sessionModeLabel(active)}` : ""}
                </span>
              </span>
              <span class="tile tile-go">
                <Icon name="arrow" />
              </span>
            </button>
          );
        })}
      </div>

      <SoftkeyBar left={{ label: "返回", onClick: props.onBack }} right={{ label: "菜单", onClick: props.onMenu }} />
    </section>
  );
}
