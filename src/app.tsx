import { Fragment } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { AppData, CatalogView, RoundResult, SessionSetup } from "./types";
import { catalog, questionsInScopes } from "./lib/catalog";
import {
  answerPractice as answerPracticeLogic,
  cloneData,
  commitSession,
  createSession,
  getQuestionState,
  rateFlipCard,
  revealFlip as revealFlipLogic,
  sessionModeLabel,
  setExamAnswer as setExamAnswerLogic,
  setExamIndex as setExamIndexLogic,
  submitExam as submitExamLogic,
  summarizeSession,
} from "./lib/logic";
import { emptyData, loadData, normalizeData, saveData } from "./lib/storage";
import { Icon, IconSprite, type IconName } from "./components/icons";
import { Dialog, SoftkeyBar } from "./components/ui";
import { MusicPlayer } from "./components/MusicPlayer";
import { FeedbackDialog } from "./components/FeedbackDialog";
import { SubjectsView } from "./views/SubjectsView";
import { SubjectView } from "./views/SubjectView";
import { PaperView } from "./views/PaperView";
import { SetupView } from "./views/SetupView";
import { SessionView, type SessionActions } from "./views/SessionView";
import { ResultView, type ResultButton } from "./views/ResultView";
import { WrongbookView, WrongPaperView } from "./views/WrongbookView";
import { StatsView } from "./views/StatsView";
import { HistoryView } from "./views/HistoryView";
import { SettingsView } from "./views/SettingsView";

type Mode = "sequence" | "random" | "flip";

type View =
  | { name: "subjects" }
  | { name: "subject"; subjectId: string }
  | { name: "paper"; paperId: string }
  | { name: "setup"; paperId: string; mode: Mode; chapterKey?: string }
  | { name: "session" }
  | { name: "result" }
  | { name: "wrongbook" }
  | { name: "wrongPaper"; paperId: string }
  | { name: "stats"; subjectId?: string; paperId?: string }
  | { name: "history"; paperId?: string }
  | { name: "settings" };

type NavKey = "subjects" | "wrongbook" | "stats" | "settings";

function countWrong(data: AppData, scopeKeys: string[]): number {
  let n = 0;
  for (const q of questionsInScopes(scopeKeys, catalog)) {
    const s = getQuestionState(data, q.key);
    if (s === "pending" || s === "corrected") n += 1;
  }
  return n;
}

function modeTitle(mode: Mode): string {
  return mode === "sequence" ? "顺序练习" : mode === "random" ? "随机练习" : "翻卡速刷";
}

function navKeyFor(view: View): NavKey {
  if (view.name === "wrongbook" || view.name === "wrongPaper") return "wrongbook";
  if (view.name === "stats" || view.name === "history") return "stats";
  if (view.name === "settings") return "settings";
  return "subjects";
}

export function App() {
  const [initial] = useState<AppData>(() => loadData());
  const [data, setData] = useState<AppData>(initial);
  const [view, setView] = useState<View>(() => (initial.activeSession ? { name: "session" } : { name: "subjects" }));
  const [result, setResult] = useState<RoundResult | null>(null);
  const [toast, setToast] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [playerHidden, setPlayerHidden] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const lastScrollY = useRef(0);
  const scrollCooldown = useRef(0);

  useEffect(() => {
    if (!saveData(data)) {
      // 存储失败时仍让当前页继续工作；提示一次即可。
      setToast("本机存储写入失败，请导出备份。");
    }
  }, [data]);

  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0 });
    lastScrollY.current = 0;
    scrollCooldown.current = 0;
    setPlayerHidden(false);
  }, [view]);

  // 手机播放条：下滚隐藏、上滚显示，回到顶部一定显示。
  // 切换后进入冷却并重置基准，避免折叠播放条引起的 scrollTop 抖动来回翻转。
  function handleStageScroll(e: Event) {
    const el = e.currentTarget as HTMLElement;
    const now = window.performance.now();
    const y = el.scrollTop;
    const dy = y - lastScrollY.current;
    lastScrollY.current = y;
    if (now < scrollCooldown.current) return;
    if (Math.abs(dy) < 8) return;
    const settle = () => {
      lastScrollY.current = el.scrollTop;
    };
    const toggle = (hide: boolean) => {
      setPlayerHidden(hide);
      scrollCooldown.current = now + 420;
      window.setTimeout(settle, 90);
      window.setTimeout(settle, 280);
    };
    if (y < 24) {
      if (playerHidden) toggle(false);
      return;
    }
    if (dy > 0 && !playerHidden) toggle(true);
    else if (dy < 0 && playerHidden) toggle(false);
  }

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? "" : cur)), 3000);
  }

  function go(next: View) {
    setMenuOpen(false);
    setView(next);
  }

  function goHome() {
    go({ name: "subjects" });
  }

  function startSession(setup: SessionSetup) {
    if (data.activeSession) {
      const ok = window.confirm("还有一轮没做完。开始新的一轮会放弃它（已作答的进度会保留），继续吗？");
      if (!ok) return;
    }
    const session = createSession(catalog, data, setup);
    if (!session) {
      notify(setup.source === "wrong" ? "这套试卷目前没有错题可练。" : "没有可用的题目。");
      return;
    }
    const next = cloneData(data);
    next.activeSession = session;
    setData(next);
    setResult(null);
    setView({ name: "session" });
  }

  function startWrongPractice(scopeKeys: string[]) {
    const first = scopeKeys.map((k) => catalog.chaptersByKey.get(k)).find(Boolean);
    const paper = first ? catalog.papersById.get(first.paperId) : undefined;
    if (!paper) return;
    startSession({
      kind: "practice",
      ordering: "random",
      source: "wrong",
      subjectId: paper.subjectId,
      subjectName: paper.subjectName,
      paperId: paper.id,
      paperTitle: paper.title,
      scopeKeys,
      scopeLabel: "错题重练",
      countSetting: "all",
    });
  }

  const sessionActions: SessionActions = {
    answerPractice(selected) {
      const s = data.activeSession;
      if (!s || s.kind !== "practice") return null;
      const res = answerPracticeLogic(catalog, data, s, selected);
      const next = cloneData(res.data);
      next.activeSession = res.session;
      setData(next);
      return { record: res.record, question: catalog.questions.get(res.record.questionKey)!, session: res.session };
    },
    finishPractice() {
      const s = data.activeSession;
      if (!s || s.kind === "exam") return;
      if (s.kind === "practice" && s.pending.length > 0) return;
      const summary = summarizeSession(s, s.done, Date.now());
      const { data: nd } = commitSession(data, s, summary);
      setData(nd);
      setResult({ session: s, done: s.done, summary });
      setView({ name: "result" });
    },
    revealFlip() {
      const s = data.activeSession;
      if (!s || s.kind !== "flip") return;
      const ns = revealFlipLogic(s);
      const next = cloneData(data);
      next.activeSession = ns;
      setData(next);
    },
    rateFlip(rating) {
      const s = data.activeSession;
      if (!s || s.kind !== "flip") return;
      const res = rateFlipCard(catalog, data, s, rating);
      if (res.session.pending.length === 0) {
        const summary = summarizeSession(res.session, res.session.done, Date.now());
        const { data: nd } = commitSession(res.data, res.session, summary);
        setData(nd);
        setResult({ session: res.session, done: res.session.done, summary });
        setView({ name: "result" });
      } else {
        const next = cloneData(res.data);
        next.activeSession = res.session;
        setData(next);
      }
    },
    setExamAnswer(entryId, selected) {
      const s = data.activeSession;
      if (!s || s.kind !== "exam") return;
      const ns = setExamAnswerLogic(s, entryId, selected);
      const next = cloneData(data);
      next.activeSession = ns;
      setData(next);
    },
    setExamIndex(index) {
      const s = data.activeSession;
      if (!s || s.kind !== "exam") return;
      const ns = setExamIndexLogic(s, index);
      const next = cloneData(data);
      next.activeSession = ns;
      setData(next);
    },
    submitExam() {
      const s = data.activeSession;
      if (!s || s.kind !== "exam") return;
      const res = submitExamLogic(catalog, data, s, Date.now());
      const { data: nd } = commitSession(res.data, res.session, res.summary);
      setData(nd);
      setResult({ session: res.session, done: res.done, summary: res.summary });
      setView({ name: "result" });
    },
    exitSession() {
      const s = data.activeSession;
      if (s) setView({ name: "paper", paperId: s.paperId });
      else setView({ name: "subjects" });
    },
  };

  function resultButtons(): ResultButton[] {
    if (!result) return [];
    const s = result.session;
    const scopeWrong = countWrong(data, s.scopeKeys);
    const paper = catalog.papersById.get(s.paperId);
    const buttons: ResultButton[] = [];

    if (s.kind === "practice") {
      if (s.source === "wrong") {
        const remain = countWrong(data, s.scopeKeys);
        buttons.push({
          label: `再练错题（${remain} 题）`,
          primary: true,
          disabled: remain === 0,
          onClick: () => startWrongPractice(s.scopeKeys),
        });
      } else if (s.ordering === "random") {
        buttons.push({
          label: "下一轮（未做 + 错题优先）",
          primary: true,
          onClick: () =>
            startSession({
              kind: "practice",
              ordering: "random",
              source: "all",
              subjectId: s.subjectId,
              subjectName: s.subjectName,
              paperId: s.paperId,
              paperTitle: s.paperTitle,
              scopeKeys: s.scopeKeys,
              scopeLabel: s.scopeLabel,
              countSetting: s.countSetting,
            }),
        });
        if (scopeWrong > 0) {
          buttons.push({ label: `重练错题（${scopeWrong} 题）`, onClick: () => startWrongPractice(s.scopeKeys) });
        }
      } else {
        const ch = s.scopeKeys.length === 1 ? catalog.chaptersByKey.get(s.scopeKeys[0]) : undefined;
        const nextCh = ch && paper ? paper.chapters.find((c) => c.order > ch.order) : undefined;
        if (nextCh) {
          buttons.push({
            label: `下一章：${nextCh.title}`,
            primary: true,
            onClick: () =>
              startSession({
                kind: "practice",
                ordering: "sequential",
                source: "all",
                subjectId: nextCh.subjectId,
                subjectName: nextCh.subjectName,
                paperId: nextCh.paperId,
                paperTitle: nextCh.paperTitle,
                scopeKeys: [nextCh.key],
                scopeLabel: nextCh.title,
                countSetting: "all",
              }),
          });
        }
        if (scopeWrong > 0) {
          buttons.push({
            label: `重练错题（${scopeWrong} 题）`,
            primary: !nextCh,
            onClick: () => startWrongPractice(s.scopeKeys),
          });
        }
        buttons.push({
          label: "重刷本轮",
          onClick: () =>
            startSession({
              kind: "practice",
              ordering: "sequential",
              source: "all",
              subjectId: s.subjectId,
              subjectName: s.subjectName,
              paperId: s.paperId,
              paperTitle: s.paperTitle,
              scopeKeys: s.scopeKeys,
              scopeLabel: s.scopeLabel,
              countSetting: "all",
            }),
        });
      }
    } else if (s.kind === "exam") {
      buttons.push({
        label: s.ordering === "random" ? "再来一套" : "重做本卷",
        primary: true,
        onClick: () =>
          startSession({
            kind: "exam",
            ordering: s.ordering,
            source: "all",
            subjectId: s.subjectId,
            subjectName: s.subjectName,
            paperId: s.paperId,
            paperTitle: s.paperTitle,
            scopeKeys: s.scopeKeys,
            scopeLabel: s.scopeLabel,
            countSetting: s.countSetting,
          }),
      });
      if (scopeWrong > 0) {
        buttons.push({ label: `重练错题（${scopeWrong} 题）`, onClick: () => startWrongPractice(s.scopeKeys) });
      }
    } else {
      buttons.push({
        label: "再翻一轮（不会优先）",
        primary: true,
        onClick: () =>
          startSession({
            kind: "flip",
            ordering: "random",
            source: "all",
            subjectId: s.subjectId,
            subjectName: s.subjectName,
            paperId: s.paperId,
            paperTitle: s.paperTitle,
            scopeKeys: s.scopeKeys,
            scopeLabel: s.scopeLabel,
            countSetting: s.countSetting,
          }),
      });
    }
    return buttons;
  }

  function goBack() {
    switch (view.name) {
      case "subject":
        go({ name: "subjects" });
        break;
      case "paper": {
        const subjectId = catalog.papersById.get(view.paperId)?.subjectId ?? catalog.subjects[0]?.id ?? "";
        go({ name: "subject", subjectId });
        break;
      }
      case "setup":
        go({ name: "paper", paperId: view.paperId });
        break;
      case "session": {
        const s = data.activeSession;
        if (s) go({ name: "paper", paperId: s.paperId });
        else goHome();
        break;
      }
      case "result":
        if (result) go({ name: "paper", paperId: result.session.paperId });
        else goHome();
        break;
      case "wrongPaper":
        go({ name: "wrongbook" });
        break;
      case "history": {
        const paper = view.paperId ? catalog.papersById.get(view.paperId) : undefined;
        go({ name: "stats", subjectId: paper?.subjectId, paperId: view.paperId });
        break;
      }
      case "wrongbook":
      case "stats":
      case "settings":
        goHome();
        break;
      default:
        break;
    }
  }

  function crumbItems(): Array<{ label: string; bold?: boolean }> {
    switch (view.name) {
      case "subjects":
        return [{ label: "学科", bold: true }];
      case "subject":
        return [{ label: "学科" }, { label: catalog.subjectsById.get(view.subjectId)?.name ?? "学科", bold: true }];
      case "paper": {
        const paper = catalog.papersById.get(view.paperId);
        return [{ label: "学科" }, { label: paper?.subjectName ?? "学科" }, { label: "练习台", bold: true }];
      }
      case "setup": {
        const paper = catalog.papersById.get(view.paperId);
        return [{ label: "练习台" }, { label: paper?.title ?? "试卷" }, { label: modeTitle(view.mode), bold: true }];
      }
      case "session": {
        const s = data.activeSession;
        if (s?.kind === "flip") return [{ label: "练习台" }, { label: "翻卡速刷", bold: true }];
        return [
          { label: "练习台" },
          { label: s ? sessionModeLabel(s) : "练习" },
          { label: s?.kind === "exam" ? "模拟考" : "做题", bold: true },
        ];
      }
      case "result":
        return [{ label: result?.session.paperTitle ?? "练习" }, { label: "结算", bold: true }];
      case "wrongbook":
        return [{ label: "错题本", bold: true }];
      case "wrongPaper":
        return [{ label: "错题本" }, { label: catalog.papersById.get(view.paperId)?.title ?? "试卷", bold: true }];
      case "stats":
        return [{ label: "统计", bold: true }];
      case "history":
        return [{ label: "统计" }, { label: "练习记录", bold: true }];
      case "settings":
        return [{ label: "设置", bold: true }];
      default:
        return [];
    }
  }

  function ribbonText(): string {
    switch (view.name) {
      case "subjects":
      case "subject":
        return "学科";
      case "paper":
        return "练习台";
      case "setup":
        return modeTitle(view.mode);
      case "session": {
        const s = data.activeSession;
        if (!s) return "练习";
        if (s.kind === "flip") return "翻卡速刷";
        if (s.kind === "exam") return "模拟考";
        return s.pending[0]?.isRetry ? "复测" : "做题";
      }
      case "result":
        return "结算";
      case "wrongbook":
      case "wrongPaper":
        return "错题本";
      case "stats":
        return "统计";
      case "history":
        return "练习记录";
      case "settings":
        return "设置";
      default:
        return "";
    }
  }

  function resetAll() {
    setData(emptyData());
    setResult(null);
    setView({ name: "subjects" });
    notify("已清空本站全部记录。");
  }

  function resetPaper(paperId: string) {
    const paper = catalog.papersById.get(paperId);
    const next = cloneData(data);
    if (paper) {
      for (const q of paper.questions) {
        delete next.progress[q.key];
        delete next.flip[q.key];
      }
    }
    next.history = next.history.filter((h) => h.paperId !== paperId);
    if (next.activeSession && next.activeSession.paperId === paperId) delete next.activeSession;
    setData(next);
    setResult(null);
  }

  function importData(raw: unknown): boolean {
    const nd = normalizeData(raw);
    if (!nd) return false;
    setData(nd);
    setResult(null);
    setView({ name: "subjects" });
    notify("备份已导入，记录已恢复。");
    return true;
  }

  const navItems: Array<{ key: NavKey | "feedback"; label: string; icon: IconName; view?: View }> = [
    { key: "subjects", label: "学科", icon: "subjects", view: { name: "subjects" } },
    { key: "wrongbook", label: "错题本", icon: "wrongbook", view: { name: "wrongbook" } },
    { key: "stats", label: "统计", icon: "stats", view: { name: "stats" } },
    { key: "feedback", label: "反馈", icon: "feedback" },
    { key: "settings", label: "设置", icon: "settings", view: { name: "settings" } },
  ];

  const activeNav = navKeyFor(view);
  const openMenu = () => setMenuOpen(true);
  const openNavItem = (item: (typeof navItems)[number]) => {
    if (item.view) go(item.view);
    else setFeedbackOpen(true);
  };
  const isFlipSession = view.name === "session" && data.activeSession?.kind === "flip";

  const subjectsProps = {
    data,
    catalog,
    onOpenSubject: (subjectId: string) => go({ name: "subject", subjectId }),
    onResume: () => setView({ name: "session" }),
  };

  function renderView() {
    switch (view.name) {
      case "subjects":
        return <SubjectsView {...subjectsProps} />;
      case "subject": {
        const subject = catalog.subjectsById.get(view.subjectId);
        if (!subject) return null;
        return (
          <SubjectView
            subject={subject}
            data={data}
            onOpenPaper={(paperId) => go({ name: "paper", paperId })}
          />
        );
      }
      case "paper": {
        const paper = catalog.papersById.get(view.paperId);
        if (!paper) return null;
        return (
          <PaperView
            paper={paper}
            data={data}
            onOpenSetup={(mode) => go({ name: "setup", paperId: paper.id, mode })}
            onResume={() => setView({ name: "session" })}
          />
        );
      }
      case "setup": {
        const paper = catalog.papersById.get(view.paperId);
        if (!paper) return null;
        return (
          <SetupView
            key={`${paper.id}-${view.mode}-${view.chapterKey ?? ""}`}
            mode={view.mode}
            paper={paper}
            initialChapterKey={view.chapterKey}
            onStart={startSession}
          />
        );
      }
      case "session":
        if (!data.activeSession) return <SubjectsView {...subjectsProps} />;
        return <SessionView session={data.activeSession} catalog={catalog} actions={sessionActions} onMenu={openMenu} />;
      case "result":
        if (!result) {
          return (
            <section class="view view-result view-anim">
              <div class="view-inner">
                <header class="view-head">
                  <div class="grow">
                    <p class="kicker">结算</p>
                    <h1 class="title">结算</h1>
                  </div>
                </header>
                <div class="dot-rule" />
                <div class="empty-block">
                  <p class="empty-line">结算数据只在刚做完时显示；成绩已经记入练习记录。</p>
                  <div class="btn-row">
                    <button type="button" class="btn btn-primary" onClick={goHome}>
                      返回学科
                    </button>
                  </div>
                </div>
              </div>
            </section>
          );
        }
        return (
          <ResultView
            result={result}
            catalog={catalog}
            buttons={resultButtons()}
            onBackToPaper={() => go({ name: "paper", paperId: result.session.paperId })}
          />
        );
      case "wrongbook":
        return (
          <WrongbookView
            data={data}
            catalog={catalog}
            onOpenPaper={(paperId) => go({ name: "wrongPaper", paperId })}
          />
        );
      case "wrongPaper": {
        const paper = catalog.papersById.get(view.paperId);
        if (!paper) return null;
        return (
          <WrongPaperView
            data={data}
            paper={paper}
            onPracticeWrong={(scopeKeys) => startWrongPractice(scopeKeys)}
          />
        );
      }
      case "stats":
        return (
          <StatsView
            key={`${view.subjectId ?? ""}-${view.paperId ?? ""}`}
            data={data}
            catalog={catalog}
            initialSubjectId={view.subjectId}
            initialPaperId={view.paperId}
            onOpenHistory={(paperId) => go({ name: "history", paperId })}
          />
        );
      case "history":
        return (
          <HistoryView
            data={data}
            catalog={catalog}
            paperId={view.paperId}
          />
        );
      case "settings":
        return (
          <SettingsView
            data={data}
            catalog={catalog}
            onResetAll={resetAll}
            onResetPaper={resetPaper}
            onImport={importData}
          />
        );
      default:
        return null;
    }
  }

  const softRight =
    view.name === "subjects"
      ? undefined
      : { label: view.name === "session" ? "退出" : "返回", onClick: goBack };

  return (
    <div class={`app app-${view.name}`} data-view={view.name}>
      <IconSprite />
      <aside class="rail" aria-label="侧栏">
        <button type="button" class="brand-card" onClick={goHome} aria-label="回到学科首页">
          <span class="mark" aria-hidden="true">
            <span class="mark-d">D</span>
          </span>
          <span class="brand-name">Doldo mocks</span>
        </button>

        <nav class="rail-nav" aria-label="主导航">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              class={`rail-item${activeNav === item.key ? " is-active" : ""}`}
              title={item.label}
              onClick={() => openNavItem(item)}
            >
              <Icon name={item.icon} class="rail-ic" />
              <span class="nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div class="rail-foot">
          <MusicPlayer variant="rail" />
          <p class="rail-note">记录只保存在这台设备上</p>
        </div>
      </aside>

      <div class="stage" id="stage" ref={stageRef} onScroll={handleStageScroll}>
        <div class="tab-ribbon" aria-hidden="true">
          <span>{ribbonText()}</span>
        </div>

        <header class={`topbar${playerHidden ? " is-player-hidden" : ""}`}>
          <div class="top-left">
            <button
              type="button"
              class={`tile tile-back desk-back${view.name === "subjects" ? " is-hidden" : ""}`}
              id="backBtn"
              aria-label="返回"
              onClick={goBack}
            >
              <Icon name="back" />
            </button>
            <div class="crumb">
              {crumbItems().map((it, i) => (
                <Fragment key={`${it.label}-${i}`}>
                  {i > 0 ? <i /> : null}
                  {it.bold ? <b>{it.label}</b> : <span>{it.label}</span>}
                </Fragment>
              ))}
            </div>
          </div>

          <div class="m-head">
            <div class="m-brand">
              <span class="mark mark-sm" aria-hidden="true">
                <span class="mark-d">D</span>
              </span>
              <span class="brand-name">Doldo mocks</span>
            </div>
            <span class="m-page">{ribbonText()}</span>
          </div>

          <MusicPlayer variant="mobile" />
        </header>

        <main class="content" id="viewRoot">
          {renderView()}
        </main>
      </div>

      {isFlipSession ? null : <SoftkeyBar left={{ label: "菜单", onClick: openMenu }} right={softRight} />}

      {menuOpen ? (
        <Dialog title="菜单" onClose={() => setMenuOpen(false)}>
          <div class="menu-sheet">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                class="menu-row"
                onClick={() => {
                  setMenuOpen(false);
                  openNavItem(item);
                }}
              >
                <Icon name={item.icon} class="menu-ic" />
                <span class="menu-label">{item.label}</span>
                <Icon name="chevronRight" size={20} />
              </button>
            ))}
          </div>
        </Dialog>
      ) : null}

      <FeedbackDialog
        open={feedbackOpen}
        context={ribbonText() || "Doldo mocks"}
        onClose={() => setFeedbackOpen(false)}
      />

      {toast ? (
        <div class="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
