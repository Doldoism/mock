import type { AppData, Paper } from "../types";
import { Icon } from "../components/icons";
import { Bar, SoftkeyBar } from "../components/ui";
import { countsForPaper, knownCount } from "../lib/stats";
import { sessionModeLabel } from "../lib/logic";

type Mode = "sequence" | "flip" | "random";

export function PaperView(props: {
  paper: Paper;
  data: AppData;
  onOpenSetup: (mode: Mode) => void;
  onResume: () => void;
  onBack: () => void;
}) {
  const { paper, data } = props;
  const c = countsForPaper(paper, data);
  const active = data.activeSession && data.activeSession.paperId === paper.id ? data.activeSession : null;
  const done = active ? active.done.filter((r) => !r.isRetry).length : 0;

  return (
    <div class="view">
      <div class="view-body">
        <header class="page-head">
          <h1>{paper.title}</h1>
          <p class="page-meta">
            {paper.chapters.length} 章 · {paper.questions.length} 题
          </p>
          <div class="paper-progress">
            <span>
              已会 {knownCount(c)} / {c.total}
            </span>
            <Bar value={knownCount(c)} max={c.total} />
          </div>
        </header>

        {active ? (
          <button type="button" class="resume-row" onClick={props.onResume}>
            <span class="resume-tag">继续上次</span>
            <span class="resume-main">
              <strong>{sessionModeLabel(active)}</strong>
              <span>
                {active.scopeLabel} · 已完成 {done} / {active.plannedTotal}
              </span>
            </span>
            <Icon name="chevronRight" size={20} />
          </button>
        ) : null}

        <div class="mode-grid">
          <button type="button" class="mode-tile" onClick={() => props.onOpenSetup("sequence")}>
            <Icon name="list" size={28} />
            <strong>顺序练习</strong>
            <span>按章节顺序；可切换模拟考</span>
          </button>
          <button type="button" class="mode-tile is-primary" onClick={() => props.onOpenSetup("flip")}>
            <Icon name="cards" size={30} />
            <strong>翻卡速刷</strong>
            <span>看题、翻面、自评会或不会</span>
          </button>
          <button type="button" class="mode-tile" onClick={() => props.onOpenSetup("random")}>
            <Icon name="shuffle" size={28} />
            <strong>随机练习</strong>
            <span>抽题练习；可切换模拟考</span>
          </button>
        </div>
      </div>
      <SoftkeyBar left={{ label: "返回", onClick: props.onBack }} />
    </div>
  );
}
