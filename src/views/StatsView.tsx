import { useState } from "preact/hooks";
import type { AppData, CatalogView } from "../types";
import { Bar, SoftkeyBar } from "../components/ui";
import { Icon } from "../components/icons";
import { accuracyText, countsForChapter, countsForPaper, knownCount, needsWorkCount } from "../lib/stats";

export function StatsView(props: {
  data: AppData;
  catalog: CatalogView;
  initialSubjectId?: string;
  initialPaperId?: string;
  onOpenHistory: (paperId: string) => void;
  onBack: () => void;
  onMenu: () => void;
}) {
  const { data, catalog } = props;
  const firstSubject = catalog.subjects.find((s) => s.id === props.initialSubjectId) ?? catalog.subjects[0];
  const [subjectId, setSubjectId] = useState(firstSubject?.id ?? "");
  const subject = catalog.subjects.find((s) => s.id === subjectId) ?? firstSubject;
  const initialPaper = subject?.papers.find((p) => p.id === props.initialPaperId) ?? subject?.papers[0];
  const [paperId, setPaperId] = useState(initialPaper?.id ?? "");
  const paper = subject?.papers.find((p) => p.id === paperId) ?? subject?.papers[0];
  if (!subject || !paper) return null;

  const c = countsForPaper(paper, data);
  const known = knownCount(c);
  const needs = needsWorkCount(c);
  const total = Math.max(1, c.total || 1);

  function changeSubject(id: string) {
    setSubjectId(id);
    const s = catalog.subjects.find((x) => x.id === id);
    setPaperId(s?.papers[0]?.id ?? "");
  }

  return (
    <section class="view view-stats view-anim">
      <header class="view-head">
        <button type="button" class="tile tile-back m-only" aria-label="返回" onClick={props.onBack}>
          <Icon name="back" />
        </button>
        <div class="grow">
          <p class="kicker">学习情况 · 统计</p>
          <h1 class="title">统计</h1>
          <div class="chips">
            <span class="chip chip-blue">已会 · 待巩固 · 未做</span>
            <span class="chip chip-coral">刷题首答正确率</span>
          </div>
        </div>
      </header>
      <div class="dot-rule" />

      <div class="scope-row">
        <label class="select-field">
          <span>学科</span>
          <select value={subject.id} onChange={(e) => changeSubject((e.currentTarget as HTMLSelectElement).value)}>
            {catalog.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label class="select-field">
          <span>试卷</span>
          <select value={paper.id} onChange={(e) => setPaperId((e.currentTarget as HTMLSelectElement).value)}>
            {subject.papers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section class="stats-overview">
        <div class="mastery-bar" aria-hidden="true">
          <span class="seg-known" style={{ width: `${(known / total) * 100}%` }} />
          <span class="seg-needs" style={{ width: `${(needs / total) * 100}%` }} />
          <span class="seg-unseen" style={{ width: `${(c.unseen / total) * 100}%` }} />
        </div>
        <div class="mastery-legend">
          <span>
            <i class="lg is-known" />
            已会 <strong>{known}</strong>
          </span>
          <span>
            <i class="lg is-wrong" />
            待巩固 <strong>{needs}</strong>
          </span>
          <span>
            <i class="lg is-todo" />
            未做 <strong>{c.unseen}</strong>
          </span>
          <span class="mastery-total">共 {c.total} 题</span>
        </div>
        <div class="accuracy-line">
          <span>刷题首答正确率</span>
          <strong>{accuracyText(c.practiceCorrect, c.practiceAttempts)}</strong>
          <small>
            {c.practiceAttempts > 0 ? `${c.practiceCorrect} / ${c.practiceAttempts} 次首答，复测不算首答` : "还没有刷题记录"}
          </small>
        </div>
      </section>

      <section class="chapter-stats">
        <div class="section-head">
          <h2>章节进度</h2>
          <span class="chip chip-blue">{paper.chapters.length} 章</span>
        </div>
        <div class="chapter-stat-list">
          {paper.chapters.map((ch) => {
            const cc = countsForChapter(ch, data);
            const ck = knownCount(cc);
            const cn = needsWorkCount(cc);
            return (
              <div class="chapter-stat-row" key={ch.key}>
                <div class="chapter-stat-main">
                  <strong>{ch.title}</strong>
                  <span>
                    已会 {ck} / {cc.total}
                    {cn > 0 ? ` · 待巩固 ${cn}` : ""}
                  </span>
                </div>
                <Bar value={ck} max={cc.total} />
              </div>
            );
          })}
        </div>
      </section>

      <button type="button" class="menu-row history-entry" onClick={() => props.onOpenHistory(paper.id)}>
        <span class="tile tile-row">
          <Icon name="order" />
        </span>
        <span class="menu-row-main">
          <strong class="menu-row-title">练习记录</strong>
          <span class="menu-row-meta">{data.history.filter((h) => h.paperId === paper.id).length} 轮</span>
        </span>
        <Icon name="chevronRight" size={20} />
      </button>

      <SoftkeyBar left={{ label: "返回", onClick: props.onBack }} right={{ label: "菜单", onClick: props.onMenu }} />
    </section>
  );
}
