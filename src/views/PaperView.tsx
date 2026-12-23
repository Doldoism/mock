import type { AppData, Paper } from "../types";
import { Icon } from "../components/icons";
import { SoftkeyBar } from "../components/ui";
import { countsForPaper, knownCount, needsWorkCount } from "../lib/stats";
import { sessionModeLabel } from "../lib/logic";

type Mode = "sequence" | "flip" | "random";

function modeCard(mode: Mode, icon: "order" | "flip" | "shuffle", title: string, desc: string, num: string) {
  return { mode, icon, title, desc, num };
}

const MODES = [
  modeCard("sequence", "order", "顺序练习", "逐题作答，答错隔 3 题复测", "01"),
  modeCard("flip", "flip", "翻卡速刷", "看题翻面，自评会与不会", "02"),
  modeCard("random", "shuffle", "随机练习", "抽题乱序，待巩固优先", "03"),
];

export function PaperView(props: {
  paper: Paper;
  data: AppData;
  onOpenSetup: (mode: Mode) => void;
  onResume: () => void;
  onBack: () => void;
}) {
  const { paper, data } = props;
  const c = countsForPaper(paper, data);
  const known = knownCount(c);
  const needs = needsWorkCount(c);
  const unseen = c.unseen;
  const total = Math.max(1, c.total);
  const active = data.activeSession && data.activeSession.paperId === paper.id ? data.activeSession : null;
  const done = active ? active.done.filter((r) => !r.isRetry).length : 0;

  return (
    <section class="view view-paper view-anim">
      <div class="paper-head">
        <button type="button" class="tile tile-back m-only" aria-label="返回" onClick={props.onBack}>
          <Icon name="back" />
        </button>
        <div class="grow">
          <p class="kicker">{paper.subjectName} · 练习台</p>
          <h1 class="title">{paper.title}</h1>
          <div class="chips">
            <span class="chip chip-blue">{paper.chapters.length} 章</span>
            <span class="chip chip-blue">{paper.questions.length} 题</span>
            <span class="chip chip-coral">单选 · 多选</span>
          </div>
        </div>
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
        <button type="button" class="resume-card" onClick={props.onResume}>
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
            onClick={() => props.onOpenSetup(m.mode)}
          >
            <span class="mode-top">
              <span class="tile">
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

      <SoftkeyBar
        left={{ label: "返回", onClick: props.onBack }}
        center={{ label: "翻卡速刷", onClick: () => props.onOpenSetup("flip") }}
        right={{ label: "开始练习", onClick: () => props.onOpenSetup("sequence"), primary: true }}
      />
    </section>
  );
}
