import { Fragment } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { AppData, CatalogView, PracticeKind, RoundResult, SessionSetup } from "./types";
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
  setExamTermHint as setExamTermHintLogic,
  submitExam as submitExamLogic,
  summarizeSession,
} from "./lib/logic";
import { emptyData, loadData, normalizeData, saveData } from "./lib/storage";
import { Icon, IconSprite, type IconName } from "./components/icons";
import { Dialog, SoftkeyBar, tapActivate } from "./components/ui";
import { MusicPlayer } from "./components/MusicPlayer";
import { FeedbackDialog } from "./components/FeedbackDialog";
import { AnnouncementDialog } from "./components/AnnouncementDialog";
import { LikeButton } from "./components/LikeButton";
import { parseView, viewPath, type View } from "./lib/routes";
import { MocksWord } from "./components/BrandWordmark";
import { SubjectsView } from "./views/SubjectsView";
import { SubjectView } from "./views/SubjectView";
import { PaperView } from "./views/PaperView";
import { PaperPreviewView } from "./views/PaperPreviewView";
import { SetupView } from "./views/SetupView";
import { SessionView, type SessionActions } from "./views/SessionView";
import { ResultView, type ResultButton } from "./views/ResultView";
import { WrongbookView, WrongPaperView } from "./views/WrongbookView";
import { StatsView } from "./views/StatsView";
import { HistoryView } from "./views/HistoryView";
import { SettingsView } from "./views/SettingsView";

type NavKey = "subjects" | "wrongbook" | "stats" | "history" | "settings";
type RouteHistoryState = { mock?: boolean; prev?: string | null };

function countWrong(data: AppData, scopeKeys: string[]): number {
  let n = 0;
  for (const q of questionsInScopes(scopeKeys, catalog)) {
    const s = getQuestionState(data, q.key);
    if (s === "pending" || s === "corrected") n += 1;
  }
  return n;
}

function kindTitle(kind: PracticeKind): string {
  return kind === "practice" ? "刷题" : kind === "exam" ? "模拟考" : "翻卡速刷";
}

function navKeyFor(view: View): NavKey {
  if (view.name === "wrongbook" || view.name === "wrongPaper") return "wrongbook";
  if (view.name === "stats") return "stats";
  if (view.name === "history") return "history";
  if (view.name === "settings") return "settings";
  return "subjects";
}

export function App() {
  const [initial] = useState<AppData>(() => loadData());
  const [data, setData] = useState<AppData>(initial);
  const [view, setView] = useState<View>(() => {
    const parsed = parseView(window.location.pathname, window.location.search, {
      catalog,
      hasActiveSession: Boolean(initial.activeSession),
    });
    return parsed ?? { name: "subjects" };
  });
  const [result, setResult] = useState<RoundResult | null>(null);
  const [toast, setToast] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [playerCollapsed, setPlayerCollapsed] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    if (!saveData(data)) {
      // 存储失败时仍让当前页继续工作；提示一次即可。
      setToast("本机存储写入失败，请导出备份。");
    }
  }, [data]);

  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0 });
  }, [view]);

  useEffect(() => {
    const initialState: RouteHistoryState = { mock: true, prev: null };
    window.history.replaceState(initialState, "", viewPath(view));
    const onPop = () => {
      setMenuOpen(false);
      const parsed = parseView(window.location.pathname, window.location.search, {
        catalog,
        hasActiveSession: Boolean(dataRef.current.activeSession),
      });
      if (parsed) {
        setView(parsed);
      } else {
        window.history.replaceState(initialState, "", "/");
        setView({ name: "subjects" });
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // 只在首次挂载时绑定一次；初始 view 用于把地址栏规范成对应路径
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? "" : cur)), 3000);
  }

  function navigate(next: View, options?: { replace?: boolean }) {
    setMenuOpen(false);
    const nextPath = viewPath(next);
    const currentPath = window.location.pathname + window.location.search;
    const historyState = window.history.state as RouteHistoryState | null;
    if (options?.replace) {
      window.history.replaceState(
        { mock: true, prev: historyState?.prev ?? null } satisfies RouteHistoryState,
        "",
        nextPath,
      );
    } else if (nextPath !== currentPath) {
      window.history.pushState({ mock: true, prev: currentPath } satisfies RouteHistoryState, "", nextPath);
    }
    setView(next);
  }

  function go(next: View) {
    navigate(next);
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
    navigate({ name: "session" });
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
    answerPractice(selected, hintsUsed) {
      const s = data.activeSession;
      if (!s || s.kind !== "practice") return null;
      const res = answerPracticeLogic(catalog, data, s, selected, Math.random, Date.now(), hintsUsed);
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
      navigate({ name: "result" }, { replace: true });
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
        navigate({ name: "result" }, { replace: true });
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
    useExamTermHint(entryId) {
      const s = data.activeSession;
      if (!s || s.kind !== "exam") return;
      const entry = s.planned.find((e) => e.entryId === entryId);
      const question = entry ? catalog.questions.get(entry.questionKey) : undefined;
      if (!question) return;
      const ns = setExamTermHintLogic(s, entryId, question);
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
      navigate({ name: "result" }, { replace: true });
    },
    exitSession() {
      const s = data.activeSession;
      if (s) navigate({ name: "paper", paperId: s.paperId }, { replace: true });
      else navigate({ name: "subjects" }, { replace: true });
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
    let target: View;
    switch (view.name) {
      case "subject":
        target = { name: "subjects" };
        break;
      case "paper": {
        const subjectId = catalog.papersById.get(view.paperId)?.subjectId ?? catalog.subjects[0]?.id ?? "";
        target = { name: "subject", subjectId };
        break;
      }
      case "preview":
        target = { name: "paper", paperId: view.paperId };
        break;
      case "setup":
        target = { name: "paper", paperId: view.paperId };
        break;
      case "session": {
        const s = data.activeSession;
        target = s ? { name: "paper", paperId: s.paperId } : { name: "subjects" };
        break;
      }
      case "result":
        target = result ? { name: "paper", paperId: result.session.paperId } : { name: "subjects" };
        break;
      case "wrongPaper":
        target = { name: "wrongbook" };
        break;
      case "wrongbook":
      case "stats":
      case "history":
      case "settings":
        target = { name: "subjects" };
        break;
      default:
        return;
    }
    const historyState = window.history.state as RouteHistoryState | null;
    if (historyState?.mock && historyState.prev === viewPath(target) && window.history.length > 1) {
      window.history.back();
      return;
    }
    navigate(target, { replace: true });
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
      case "preview": {
        const paper = catalog.papersById.get(view.paperId);
        return [{ label: "练习台" }, { label: paper?.title ?? "试卷" }, { label: "全卷预览", bold: true }];
      }
      case "setup": {
        const paper = catalog.papersById.get(view.paperId);
        return [{ label: "练习台" }, { label: paper?.title ?? "试卷" }, { label: kindTitle(view.kind), bold: true }];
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
        return [{ label: "练习记录", bold: true }];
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
      case "preview":
        return "全卷预览";
      case "setup":
        return kindTitle(view.kind);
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
    navigate({ name: "subjects" }, { replace: true });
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
    navigate({ name: "subjects" });
    notify("备份已导入，记录已恢复。");
    return true;
  }

  const navItems: Array<{ key: NavKey | "feedback"; label: string; icon: IconName; view?: View }> = [
    { key: "subjects", label: "学科", icon: "subjects", view: { name: "subjects" } },
    { key: "wrongbook", label: "错题本", icon: "wrongbook", view: { name: "wrongbook" } },
    { key: "stats", label: "统计", icon: "stats", view: { name: "stats" } },
    { key: "history", label: "练习记录", icon: "order", view: { name: "history" } },
    { key: "feedback", label: "反馈", icon: "feedback" },
    { key: "settings", label: "设置", icon: "settings", view: { name: "settings" } },
  ];

  const activeNav = navKeyFor(view);
  const openMenu = () => setMenuOpen(true);
  const openNavItem = (item: (typeof navItems)[number]) => {
    if (item.view) go(item.view);
    else setFeedbackOpen(true);
  };
  const hasOwnSoftkeys =
    view.name === "session" && (data.activeSession?.kind === "flip" || data.activeSession?.kind === "practice");
  const dictEnabled = !(view.name === "session" && data.activeSession?.kind === "practice");

  const subjectsProps = {
    data,
    catalog,
    onOpenSubject: (subjectId: string) => go({ name: "subject", subjectId }),
    onResume: () => go({ name: "session" }),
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
            onOpenSetup={(kind) => go({ name: "setup", paperId: paper.id, kind })}
            onOpenPreview={() => go({ name: "preview", paperId: paper.id })}
            onResume={() => go({ name: "session" })}
          />
        );
      }
      case "preview": {
        const paper = catalog.papersById.get(view.paperId);
        if (!paper) return null;
        return <PaperPreviewView key={paper.id} paper={paper} />;
      }
      case "setup": {
        const paper = catalog.papersById.get(view.paperId);
        if (!paper) return null;
        return (
          <SetupView
            key={`${paper.id}-${view.kind}-${view.chapterKey ?? ""}`}
            kind={view.kind}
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
          />
        );
      case "history":
        return (
          <HistoryView
            data={data}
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
        <div class="brand-card">
          <button type="button" class="brand-home" onClick={goHome} aria-label="回到学科首页">
            <span class="brand-name">Doldo</span>
          </button>{" "}
          <MocksWord enabled={dictEnabled} idSuffix="rail" />
        </div>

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
          <LikeButton variant="rail" onToast={notify} />
          <MusicPlayer variant="rail" />
          <p class="rail-note">做题记录只保存在本机</p>
        </div>
      </aside>

      <div class="stage" id="stage" ref={stageRef}>
        <div class="tab-ribbon" aria-hidden="true">
          <span>{ribbonText()}</span>
        </div>

        <header class={`topbar${playerCollapsed ? " is-player-collapsed" : ""}`}>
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
              <span class="brand-name">Doldo</span>{" "}
              <MocksWord enabled={dictEnabled} idSuffix="mobile" />
            </div>
            {playerCollapsed ? null : <span class="m-page">{ribbonText()}</span>}
          </div>

          <MusicPlayer
            variant="mobile"
            collapsed={playerCollapsed}
            onToggleCollapse={() => setPlayerCollapsed((v) => !v)}
          />
        </header>

        <main class="content" id="viewRoot">
          {renderView()}
        </main>
      </div>

      {hasOwnSoftkeys ? null : <SoftkeyBar left={{ label: "菜单", onClick: openMenu }} right={softRight} />}

      {menuOpen ? (
        <Dialog
          title="菜单"
          onClose={() => setMenuOpen(false)}
          footer={
            <div class="menu-foot">
              <LikeButton variant="menu" onToast={notify} />
            </div>
          }
        >
          <p class="menu-note">做题记录只保存在本机</p>
          <div class="menu-sheet s60-menu" role="menu" aria-label="功能表">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                class={`s60-item${activeNav === item.key ? " is-active" : ""}`}
                aria-current={activeNav === item.key ? "page" : undefined}
                onClick={(e) =>
                  tapActivate(
                    e.currentTarget as HTMLElement,
                    () => {
                      setMenuOpen(false);
                      openNavItem(item);
                    },
                    180,
                  )
                }
              >
                <Icon name={item.icon} class="s60-ic" />
                <span class="menu-label">{item.label}</span>
              </button>
            ))}
          </div>
        </Dialog>
      ) : null}

      <FeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      <AnnouncementDialog />

      {toast ? (
        <div class="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
