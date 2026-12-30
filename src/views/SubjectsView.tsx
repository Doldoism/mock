import type { AppData, CatalogView } from "../types";
import { Icon } from "../components/icons";
import { pad2, tapActivate } from "../components/ui";
import { sessionModeLabel } from "../lib/logic";

export function SubjectsView(props: {
  data: AppData;
  catalog: CatalogView;
  onOpenSubject: (subjectId: string) => void;
  onResume: () => void;
}) {
  const { data, catalog, onResume } = props;
  const active = data.activeSession;
  const done = active ? active.done.filter((r) => !r.isRetry).length : 0;

  return (
    <section class="view view-subjects view-anim">
      <header class="view-head">
        <div>
          <p class="kicker">题库 · {catalog.subjects.length} 个学科</p>
          <h1 class="title">学科</h1>
        </div>
      </header>
      <div class="dot-rule" />

      {active ? (
        <button type="button" class="resume-card" onClick={(e) => tapActivate(e.currentTarget as HTMLElement, onResume)}>
          <span class="chip chip-coral">继续上次</span>
          <span class="resume-main">
            <strong>{active.paperTitle}</strong>
            <span>
              {sessionModeLabel(active)} · {active.scopeLabel} · 已完成 {done} / {active.plannedTotal}
            </span>
          </span>
          <span class="tile tile-go">
            <Icon name="go" />
          </span>
        </button>
      ) : null}

      <div class="subject-list">
        {catalog.subjects.map((subject, i) => {
          const meta =
            subject.papers.length === 1
              ? `${subject.papers.length} 套卷 · ${subject.chapters.length} 章 · ${subject.questions.length} 题`
              : `${subject.papers.length} 套卷 · ${subject.questions.length} 题`;
          return (
            <button
              key={subject.id}
              type="button"
              class="subject-card"
              onClick={(e) => tapActivate(e.currentTarget as HTMLElement, () => props.onOpenSubject(subject.id))}
            >
              <span class="subject-num slab-dots" aria-hidden="true">
                {pad2(i + 1)}
              </span>
              <span class="subject-info">
                <span class="subject-name">{subject.name}</span>
                <span class="subject-meta">{meta}</span>
              </span>
              <span class="tile tile-go">
                <Icon name="arrow" />
              </span>
            </button>
          );
        })}
      </div>
      <p class="footnote">做题记录只保存在本机</p>
    </section>
  );
}
