import type { AppData, Subject } from "../types";
import { Icon } from "../components/icons";
import { Bar } from "../components/ui";
import { countsForPaper, knownCount, needsWorkCount } from "../lib/stats";
import { sessionModeLabel } from "../lib/logic";

export function SubjectView(props: {
  subject: Subject;
  data: AppData;
  onOpenPaper: (paperId: string) => void;
  onResume: () => void;
}) {
  const { subject, data } = props;
  return (
    <div class="view">
      <div class="view-body">
        <header class="page-head">
          <h1>{subject.name}</h1>
          <p class="page-meta">
            {subject.papers.length} 套卷 · {subject.questions.length} 题
          </p>
        </header>

        <div class="menu-list">
          {subject.papers.map((paper) => {
            const c = countsForPaper(paper, data);
            const active = data.activeSession && data.activeSession.paperId === paper.id ? data.activeSession : null;
            return (
              <button
                key={paper.id}
                type="button"
                class="menu-row is-paper-row"
                onClick={() => (active ? props.onResume() : props.onOpenPaper(paper.id))}
              >
                <span class="menu-row-main">
                  <strong class="menu-row-title">{paper.title}</strong>
                  <span class="menu-row-meta">
                    {paper.chapters.length} 章 · {paper.questions.length} 题
                    {needsWorkCount(c) > 0 ? ` · 待巩固 ${needsWorkCount(c)}` : ""}
                    {active ? ` · 继续${sessionModeLabel(active)}` : ""}
                  </span>
                </span>
                <span class="row-progress">
                  <span class="row-progress-text">
                    已会 {knownCount(c)} / {c.total}
                  </span>
                  <Bar value={knownCount(c)} max={c.total} />
                </span>
                <Icon name="chevronRight" size={20} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
