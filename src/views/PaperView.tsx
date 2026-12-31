import type { AppData, Paper, PracticeKind } from "../types";
import { Icon, type IconName } from "../components/icons";
import { tapActivate, typeLabel } from "../components/ui";
import { countsForPaper, knownCount, needsWorkCount } from "../lib/stats";
import { sessionModeLabel } from "../lib/logic";

type Mode = PracticeKind;

function modeCard(mode: Mode, icon: IconName, title: string, desc: string, num: string) {
  return { mode, icon, title, desc, num };
}

const MODES = [
  modeCard("practice", "practice", "刷题", "即时判分，答错隔 3 题复测", "01"),
  modeCard("flip", "flip", "翻卡速刷", "看题翻面，自评会与不会", "02"),
  modeCard("exam", "exam", "模拟考", "统一交卷判分，可跳题改答案", "03"),
];

const TYPE_ORDER = ["single", "multiple", "cloze", "term"] as const;

export function PaperView(props: {
  paper: Paper;
  data: AppData;
  onOpenSetup: (kind: Mode) => void;
  onOpenPreview: () => void;
  onResume: () => void;
}) {
  const { paper, data } = props;
  const c = countsForPaper(paper, data);
  const known = knownCount(c);
  const needs = needsWorkCount(c);
  const unseen = c.unseen;
  const total = Math.max(1, c.total);
  const active = data.activeSession && data.activeSession.paperId === paper.id ? data.activeSession : null;
  const done = active ? active.done.filter((r) => !r.isRetry).length : 0;
  const typeLabels = TYPE_ORDER.filter((t) => paper.questions.some((q) => q.type === t)).map((t) => typeLabel(t));

  return (
    <section class="view view-paper view-anim">
      <div class="paper-head">
        <div class="grow">
          <p class="kicker">{paper.subjectName} · 练习台</p>
          <h1 class="title">{paper.title}</h1>
          <div class="chips">
            <span class="chip chip-blue">{paper.chapters.length} 章</span>
            <span class="chip chip-blue">{paper.questions.length} 题</span>
            {typeLabels.length > 0 ? <span class="chip chip-coral">{typeLabels.join(" · ")}</span> : null}
          </div>
        </div>
        <button
          type="button"
          class="preview-entry"
          aria-label={`全卷预览：${paper.title}，共 ${paper.questions.length} 题，含答案与解析`}
          onClick={(e) => tapActivate(e.currentTarget as HTMLElement, props.onOpenPreview)}
        >
          <span class="pe-ic">
            <Icon name="eye" />
          </span>
          <span class="pe-text">
            <strong>全卷预览</strong>
            <small>题目 · 答案 · 解析</small>
          </span>
          <span class="pe-go" aria-hidden="true">
            <Icon name="arrow" />
          </span>
        </button>
        <div class="progress-mini" aria-label="练习进度">
          <div class="pm-row">
            <span class="pm-item pm-known">
              <em>
                <i class="pm-dot" />
                已会
              </em>
              <b>{known}</b>
            </span>
            <span class="pm-item pm-warn">
              <em>
                <i class="pm-dot" />
                待巩固
              </em>
              <b>{needs}</b>
            </span>
            <span class="pm-item pm-todo">
              <em>
                <i class="pm-dot" />
                未做
              </em>
              <b>{unseen}</b>
            </span>
          </div>
          <div class="pm-bar">
            <i class="b1" style={{ width: `${(known / total) * 100}%` }} />
            <i class="b2" style={{ width: `${(needs / total) * 100}%` }} />
            <i class="b3" style={{ width: `${(unseen / total) * 100}%` }} />
          </div>
        </div>
      </div>
      <div class="dot-rule" />

      {active ? (
        <button type="button" class="resume-card" onClick={(e) => tapActivate(e.currentTarget as HTMLElement, props.onResume)}>
          <span class="chip chip-coral">继续上次</span>
          <span class="resume-main">
            <strong>{sessionModeLabel(active)}</strong>
            <span>
              {active.scopeLabel} · 已完成 {done} / {active.plannedTotal}
            </span>
          </span>
          <span class="tile tile-go">
            <Icon name="go" />
          </span>
        </button>
      ) : null}

      <div class="mode-grid">
        {MODES.map((m) => (
          <button
            key={m.mode}
            type="button"
            class="mode-card"
            onClick={(e) => tapActivate(e.currentTarget as HTMLElement, () => props.onOpenSetup(m.mode))}
          >
            <span class="mode-top">
              <span class="mode-ic">
                <Icon name={m.icon} />
              </span>
              <span class="mode-arrow">
                <Icon name="arrow" />
              </span>
            </span>
            <span class="mode-info">
              <span class="mode-title">{m.title}</span>
              <span class="mode-desc">{m.desc}</span>
            </span>
            <span class="mode-num slab-dots" aria-hidden="true">
              {m.num}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
