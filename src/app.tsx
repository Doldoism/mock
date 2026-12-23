import { useEffect, useState } from "preact/hooks";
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
import { Icon, type IconName } from "./components/icons";
import { Clock } from "./components/ui";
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

function isTopLevel(view: View): boolean {
  return ["subjects", "wrongbook", "stats", "settings"].includes(view.name);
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

  useEffect(() => {
    if (!saveData(data)) {
      // 存储失败时仍让当前页继续工作；提示一次即可。
      setToast("本机存储写入失败，请导出备份。");
    }
  }, [data]);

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

  function abandonActive() {
    if (!data.activeSession) return;
    if (!window.confirm("放弃这一轮未完成的练习？已经作答的题目记录会保留。")) return;
    const next = cloneData(data);
    delete next.activeSession;
    setData(next);
    setView({ name: "subjects" });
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
          label: nextCh || ch ? "重刷本轮" : "重刷本轮",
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
      default:
        break;
    }
  }

  function statusTitle(): { crumb: string; back: boolean } {
    const back = !isTopLevel(view);
    switch (view.name) {
      case "subjects":
        return { crumb: "", back: false };
      case "subject":
        return { crumb: catalog.subjectsById.get(view.subjectId)?.name ?? "学科", back };
      case "paper":
        return { crumb: catalog.papersById.get(view.paperId)?.title ?? "试卷", back };
      case "setup": {
        const paper = catalog.papersById.get(view.paperId);
        return { crumb: `${paper?.title ?? "试卷"} · ${modeTitle(view.mode)}`, back };
      }
      case "session": {
        const s = data.activeSession;
        return { crumb: s ? `${s.paperTitle} · ${sessionModeLabel(s)}` : "练习", back };
      }
      case "result":
        return { crumb: result ? `${result.session.paperTitle} · 结算` : "结算", back };
      case "wrongbook":
        return { crumb: "错题本", back: false };
      case "wrongPaper":
        return { crumb: `${catalog.papersById.get(view.paperId)?.title ?? "试卷"} · 错题本`, back };
      case "stats":
        return { crumb: "统计", back: false };
      case "history":
        return { crumb: "练习记录", back };
      case "settings":
        return { crumb: "设置", back: false };
      default:
        return { crumb: "", back: false };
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

  const wrongCount = catalog.questions.size
    ? [...catalog.questions.values()].filter((q) => ["pending", "corrected"].includes(getQuestionState(data, q.key))).length
    : 0;

  const navItems: Array<{ key: NavKey; label: string; icon: IconName; view: View }> = [
    { key: "subjects", label: "学科", icon: "subjects", view: { name: "subjects" } },
    { key: "wrongbook", label: "错题本", icon: "wrong", view: { name: "wrongbook" } },
    { key: "stats", label: "统计", icon: "stats", view: { name: "stats" } },
    { key: "settings", label: "设置", icon: "settings", view: { name: "settings" } },
  ];

  const activeNav = navKeyFor(view);
  const status = statusTitle();
  const isSession = view.name === "session" && Boolean(data.activeSession);

  function renderView() {
    switch (view.name) {
      case "subjects":
        return (
          <SubjectsView
            data={data}
            catalog={catalog}
            onOpenSubject={(subjectId) => go({ name: "subject", subjectId })}
            onResume={() => setView({ name: "session" })}
          />
        );
      case "subject": {
        const subject = catalog.subjectsById.get(view.subjectId);
        if (!subject) return null;
        return (
          <SubjectView
            subject={subject}
            data={data}
            onOpenPaper={(paperId) => go({ name: "paper", paperId })}
            onResume={() => setView({ name: "session" })}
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
            onBack={goBack}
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
            onBack={() => go({ name: "paper", paperId: paper.id })}
            onStart={startSession}
          />
        );
      }
      case "session":
        if (!data.activeSession) {
          return <SubjectsView data={data} catalog={catalog} onOpenSubject={(subjectId) => go({ name: "subject", subjectId })} onResume={() => setView({ name: "session" })} />;
        }
        return <SessionView session={data.activeSession} catalog={catalog} actions={sessionActions} />;
      case "result":
        if (!result) {
          return (
            <div class="view">
              <div class="view-body">
                <header class="page-head">
                  <h1>结算</h1>
                </header>
                <p class="empty-line">结算数据只在刚做完时显示；成绩已经记入练习记录。</p>
                <div class="btn-row">
                  <button type="button" class="btn btn-primary" onClick={goHome}>
                    返回学科
                  </button>
                </div>
              </div>
            </div>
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
        return <WrongbookView data={data} catalog={catalog} onOpenPaper={(paperId) => go({ name: "wrongPaper", paperId })} />;
      case "wrongPaper": {
        const paper = catalog.papersById.get(view.paperId);
        if (!paper) return null;
        return (
          <WrongPaperView
            data={data}
            paper={paper}
            onBack={() => go({ name: "wrongbook" })}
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
            onBack={goHome}
          />
        );
      case "history":
        return <HistoryView data={data} catalog={catalog} paperId={view.paperId} onBack={goBack} />;
      case "settings":
        return (
          <SettingsView
            data={data}
            catalog={catalog}
            onResetAll={resetAll}
            onResetPaper={resetPaper}
            onImport={importData}
            onBack={goHome}
          />
        );
      default:
        return null;
    }
  }

  function renderLauncher(extra?: string) {
    return (
      <nav class={`launcher ${extra ?? ""}`} aria-label="主导航">
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            class={`rail-item ${activeNav === item.key ? "is-active" : ""}`}
            onClick={() => go(item.view)}
          >
            <Icon name={item.icon} size={20} />
            <span class="rail-label">{item.label}</span>
            {item.key === "wrongbook" && wrongCount > 0 ? <span class="rail-badge">{wrongCount}</span> : null}
          </button>
        ))}
        <p class="rail-note">记录只保存在这台设备上。</p>
      </nav>
    );
  }

  return (
    <div class="device-shell">
      <div class="device-screen">
        <header class="status-bar">
          <div class="status-left">
            <button
              type="button"
              class="status-icon-btn mobile-only"
              aria-label="打开菜单"
              onClick={() => setMenuOpen(true)}
            >
              <Icon name="menu" size={20} />
            </button>
            {status.back ? (
              <button type="button" class="status-icon-btn" aria-label="返回" onClick={goBack}>
                <Icon name="back" size={18} />
              </button>
            ) : null}
            <span class="status-mark" aria-hidden="true">
              D
            </span>
            <span class="status-name">Doldo科诨</span>
            {status.crumb ? (
              <>
                <span class="status-slash" aria-hidden="true">
                  /
                </span>
                <span class="status-crumb">{status.crumb}</span>
              </>
            ) : null}
          </div>
          <div class="status-right">
            <span class="status-local">本机</span>
            <Clock />
          </div>
        </header>

        <div class={`screen-body ${isSession ? "is-focus" : ""}`}>
          {!isSession ? <aside class="rail desktop-only">{renderLauncher()}</aside> : null}
          <main class="content">{renderView()}</main>
        </div>

        {menuOpen ? (
          <div
            class="launcher-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="菜单"
            onClick={(e) => e.target === e.currentTarget && setMenuOpen(false)}
          >
            <div class="launcher-sheet">
              <div class="launcher-sheet-head">
                <span class="status-mark" aria-hidden="true">
                  D
                </span>
                <strong>Doldo科诨</strong>
                <button type="button" class="status-icon-btn" aria-label="关闭菜单" onClick={() => setMenuOpen(false)}>
                  <Icon name="close" size={20} />
                </button>
              </div>
              {renderLauncher("is-overlay")}
            </div>
          </div>
        ) : null}
      </div>
      {toast ? (
        <div class="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
