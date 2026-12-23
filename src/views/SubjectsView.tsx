import type { AppData, CatalogView } from "../types";
import { Icon } from "../components/icons";
import { sessionModeLabel } from "../lib/logic";

export function SubjectsView(props: {
  data: AppData;
  catalog: CatalogView;
  onOpenSubject: (subjectId: string) => void;
  onResume: () => void;
}) {
  const { data, catalog } = props;
  const active = data.activeSession;
  const done = active ? active.done.filter((r) => !r.isRetry).length : 0;

  return (
    <div class="view">
      <div class="view-body">
        {active ? (
          <button type="button" class="resume-row" onClick={props.onResume}>
            <span class="resume-tag">继续上次</span>
            <span class="resume-main">
              <strong>{active.paperTitle}</strong>
              <span>
                {sessionModeLabel(active)} · {active.scopeLabel} · 已完成 {done} / {active.plannedTotal}
              </span>
            </span>
            <Icon name="chevronRight" size={20} />
          </button>
        ) : null}

        <header class="page-head">
          <h1>学科</h1>
          <p class="page-meta">共 {catalog.subjects.length} 个学科</p>
        </header>

        <div class="menu-list">
          {catalog.subjects.map((subject) => (
            <button
              key={subject.id}
              type="button"
              class="menu-row"
              onClick={() => props.onOpenSubject(subject.id)}
            >
              <span class="menu-row-main">
                <strong class="menu-row-title">{subject.name}</strong>
                <span class="menu-row-meta">
                  {subject.papers.length} 套卷 · {subject.questions.length} 题
                </span>
              </span>
              <Icon name="chevronRight" size={20} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
