import type { AppData, CatalogView } from "../types";
import { Icon } from "../components/icons";
import { SoftkeyBar, pad2 } from "../components/ui";
import { sessionModeLabel } from "../lib/logic";

export function SubjectsView(props: {
  data: AppData;
  catalog: CatalogView;
  onOpenSubject: (subjectId: string) => void;
  onResume: () => void;
  onContinue: () => void;
  onMenu: () => void;
  onWrongbook: () => void;
}) {
  const { data, catalog, onResume, onContinue, onMenu, onWrongbook } = props;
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
        <button type="button" class="resume-card" onClick={onResume}>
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
              onClick={() => props.onOpenSubject(subject.id)}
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
      <p class="footnote">记录只保存在这台设备上</p>

      <SoftkeyBar
        left={{ label: "菜单", onClick: onMenu }}
        center={{ label: "错题本", onClick: onWrongbook }}
        right={{ label: "继续做题", onClick: onContinue, primary: true }}
      />
    </section>
  );
}
