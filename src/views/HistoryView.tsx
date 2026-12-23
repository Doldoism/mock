import type { AppData, CatalogView, SessionRecord } from "../types";
import { SoftkeyBar } from "../components/ui";
import { Icon } from "../components/icons";
import { formatDuration, percent } from "../lib/logic";

function modeLabel(r: SessionRecord): string {
  if (r.kind === "flip") return "翻卡速刷";
  if (r.kind === "exam") return `${r.ordering === "sequential" ? "顺序" : "随机"}模拟考`;
  if (r.source === "wrong") return "错题重练";
  return `${r.ordering === "sequential" ? "顺序" : "随机"}刷题`;
}

function resultLine(r: SessionRecord): string {
  if (r.kind === "flip") return `翻完 ${r.planned} 张 · 不会 ${r.unknown ?? 0} 张`;
  if (r.kind === "exam") return `${percent(r.firstCorrect, r.planned)} 分 · 答对 ${r.firstCorrect}/${r.planned} · 未答 ${r.unanswered}`;
  return `首答 ${percent(r.firstCorrect, r.answered)}% · 复测纠正 ${r.corrected} · 待巩固 ${r.stillWrong}`;
}

export function HistoryView(props: {
  data: AppData;
  catalog: CatalogView;
  paperId?: string;
  onBack: () => void;
  onMenu: () => void;
}) {
  const paper = props.paperId ? props.catalog.papersById.get(props.paperId) : undefined;
  const records = props.data.history
    .filter((r) => !props.paperId || r.paperId === props.paperId)
    .slice()
    .sort((a, b) => b.finishedAt - a.finishedAt);
  const fmtDate = (ts: number) =>
    new Date(ts).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

  return (
    <section class="view view-history view-anim">
      <header class="view-head">
        <button type="button" class="tile tile-back m-only" aria-label="返回" onClick={props.onBack}>
          <Icon name="back" />
        </button>
        <div class="grow">
          <p class="kicker">统计 · 练习记录</p>
          <h1 class="title">练习记录</h1>
          <div class="chips">
            <span class="chip chip-blue">{paper ? paper.title : "全部试卷"}</span>
            <span class="chip chip-coral">共 {records.length} 轮</span>
          </div>
        </div>
      </header>
      <div class="dot-rule" />

      {records.length === 0 ? (
        <div class="empty-block">
          <p class="empty-line">还没有完成的练习。做完一轮后会记在这里。</p>
        </div>
      ) : (
        <div class="history-list">
          {records.map((r) => (
            <article class="history-row" key={r.id}>
              <div class="history-when">
                <strong>{fmtDate(r.finishedAt)}</strong>
                <span>{formatDuration(r.durationMs)}</span>
              </div>
              <div class="history-main">
                <p class="history-title">
                  {modeLabel(r)}
                  <span>{paper ? r.scopeLabel : `${r.paperTitle} · ${r.scopeLabel}`}</span>
                </p>
                <p class="history-result">{resultLine(r)}</p>
              </div>
            </article>
          ))}
        </div>
      )}

      <SoftkeyBar left={{ label: "返回", onClick: props.onBack }} right={{ label: "菜单", onClick: props.onMenu }} />
    </section>
  );
}
