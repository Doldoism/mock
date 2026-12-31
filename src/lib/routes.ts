import type { CatalogView, PracticeKind } from "../types";

export type View =
  | { name: "subjects" }
  | { name: "subject"; subjectId: string }
  | { name: "paper"; paperId: string }
  | { name: "preview"; paperId: string }
  | { name: "setup"; paperId: string; kind: PracticeKind; chapterKey?: string }
  | { name: "session" }
  | { name: "result" }
  | { name: "wrongbook" }
  | { name: "wrongPaper"; paperId: string }
  | { name: "stats"; subjectId?: string; paperId?: string }
  | { name: "history" }
  | { name: "settings" };

export interface RouteContext {
  catalog: CatalogView;
  hasActiveSession: boolean;
}

const PRACTICE_KINDS: readonly PracticeKind[] = ["practice", "exam", "flip"];

function safeDecode(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

/** 生成地址栏路径；用于分享的页面主要是 /subject/:id 与 /paper/:id。 */
export function viewPath(view: View): string {
  switch (view.name) {
    case "subjects":
      return "/";
    case "subject":
      return `/subject/${encodeURIComponent(view.subjectId)}`;
    case "paper":
      return `/paper/${encodeURIComponent(view.paperId)}`;
    case "preview":
      return `/paper/${encodeURIComponent(view.paperId)}/preview`;
    case "setup": {
      const base = `/paper/${encodeURIComponent(view.paperId)}/setup/${view.kind}`;
      return view.chapterKey ? `${base}?chapter=${encodeURIComponent(view.chapterKey)}` : base;
    }
    case "session":
      return "/practice";
    case "result":
      return "/result";
    case "wrongbook":
      return "/wrongbook";
    case "wrongPaper":
      return `/wrongbook/${encodeURIComponent(view.paperId)}`;
    case "stats": {
      const params = new URLSearchParams();
      if (view.subjectId) params.set("subject", view.subjectId);
      if (view.paperId) params.set("paper", view.paperId);
      const query = params.toString();
      return query ? `/stats?${query}` : "/stats";
    }
    case "history":
      return "/history";
    case "settings":
      return "/settings";
    default:
      return "/";
  }
}

/** 把地址栏解析成视图；无法识别或资源不存在时返回 null（由调用方回退首页）。 */
export function parseView(pathname: string, search: string, ctx: RouteContext): View | null {
  const trimmed = pathname.replace(/\/+$/, "") || "/";
  const rawParts = trimmed.split("/").filter(Boolean);
  const parts: string[] = [];
  for (const raw of rawParts) {
    const decoded = safeDecode(raw);
    if (decoded === null || decoded === "") return null;
    parts.push(decoded);
  }
  const query = new URLSearchParams(search);

  if (parts.length === 0) return { name: "subjects" };

  if (parts.length === 2 && parts[0] === "subject") {
    return ctx.catalog.subjectsById.has(parts[1]) ? { name: "subject", subjectId: parts[1] } : null;
  }

  if (parts.length === 2 && parts[0] === "paper") {
    return ctx.catalog.papersById.has(parts[1]) ? { name: "paper", paperId: parts[1] } : null;
  }

  if (parts.length === 3 && parts[0] === "paper" && parts[2] === "preview") {
    return ctx.catalog.papersById.has(parts[1]) ? { name: "preview", paperId: parts[1] } : null;
  }

  if (parts.length === 4 && parts[0] === "paper" && parts[2] === "setup") {
    const kind = parts[3] as PracticeKind;
    if (!ctx.catalog.papersById.has(parts[1]) || !PRACTICE_KINDS.includes(kind)) return null;
    const chapterKey = query.get("chapter") || undefined;
    return chapterKey
      ? { name: "setup", paperId: parts[1], kind, chapterKey }
      : { name: "setup", paperId: parts[1], kind };
  }

  if (parts.length === 1) {
    switch (parts[0]) {
      case "practice":
        return ctx.hasActiveSession ? { name: "session" } : null;
      case "result":
        return { name: "result" };
      case "wrongbook":
        return { name: "wrongbook" };
      case "stats": {
        const subjectId = query.get("subject") || undefined;
        const paperId = query.get("paper") || undefined;
        const validSubject = subjectId && ctx.catalog.subjectsById.has(subjectId) ? subjectId : undefined;
        const validPaper = paperId && ctx.catalog.papersById.has(paperId) ? paperId : undefined;
        return validSubject || validPaper
          ? { name: "stats", subjectId: validSubject, paperId: validPaper }
          : { name: "stats" };
      }
      case "history":
        return { name: "history" };
      case "settings":
        return { name: "settings" };
      default:
        return null;
    }
  }

  if (parts.length === 2 && parts[0] === "wrongbook") {
    return ctx.catalog.papersById.has(parts[1])
      ? { name: "wrongPaper", paperId: parts[1] }
      : { name: "wrongbook" };
  }

  return null;
}
