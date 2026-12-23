import type { AppData } from "../types";

export const STORAGE_KEY = "mock:data:v2";

export function emptyData(): AppData {
  return { schemaVersion: 1, progress: {}, flip: {}, history: [] };
}

function normalizeNumber(n: unknown): number {
  return typeof n === "number" && Number.isFinite(n) ? n : 0;
}

export function normalizeData(input: unknown): AppData | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Partial<AppData>;
  if (raw.schemaVersion !== 1) return null;
  if (!raw.progress || typeof raw.progress !== "object" || Array.isArray(raw.progress)) return null;
  if (!raw.flip || typeof raw.flip !== "object" || Array.isArray(raw.flip)) return null;
  if (!Array.isArray(raw.history)) return null;

  const progress: AppData["progress"] = {};
  for (const [key, value] of Object.entries(raw.progress)) {
    if (!value || typeof value !== "object") continue;
    const v = value as unknown as Record<string, unknown>;
    if (!["pending", "corrected", "known"].includes(String(v.status))) continue;
    progress[key] = {
      status: v.status as "pending" | "corrected" | "known",
      practiceAttempts: normalizeNumber(v.practiceAttempts),
      practiceCorrect: normalizeNumber(v.practiceCorrect),
      examAttempts: normalizeNumber(v.examAttempts),
      examCorrect: normalizeNumber(v.examCorrect),
      retryCorrect: normalizeNumber(v.retryCorrect),
      retryWrong: normalizeNumber(v.retryWrong),
      wrongCount: normalizeNumber(v.wrongCount),
      everWrong: Boolean(v.everWrong),
      lastAnsweredAt: normalizeNumber(v.lastAnsweredAt),
    };
  }

  const flip: AppData["flip"] = {};
  for (const [key, value] of Object.entries(raw.flip)) {
    if (!value || typeof value !== "object") continue;
    const v = value as unknown as Record<string, unknown>;
    if (v.status !== "known" && v.status !== "unknown") continue;
    flip[key] = {
      seen: normalizeNumber(v.seen),
      known: normalizeNumber(v.known),
      unknown: normalizeNumber(v.unknown),
      status: v.status,
      lastSeenAt: normalizeNumber(v.lastSeenAt),
    };
  }

  const rawActive = raw.activeSession as Record<string, unknown> | undefined;
  const activeSession =
    rawActive &&
    typeof rawActive === "object" &&
    ["practice", "exam", "flip"].includes(String(rawActive.kind)) &&
    Array.isArray(rawActive.planned) &&
    Array.isArray(rawActive.pending) &&
    Array.isArray(rawActive.done) &&
    typeof rawActive.id === "string" &&
    Array.isArray(rawActive.scopeKeys)
      ? (rawActive as unknown as AppData["activeSession"])
      : undefined;
  return {
    schemaVersion: 1,
    progress,
    flip,
    history: raw.history.filter((h) => h && typeof h === "object") as AppData["history"],
    ...(activeSession ? { activeSession } : {}),
  };
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    return normalizeData(JSON.parse(raw)) ?? emptyData();
  } catch {
    return emptyData();
  }
}

export function saveData(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearStoredData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略不可用存储
  }
}

export function downloadBackup(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  a.href = url;
  a.download = `mock-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function isWeChatBrowser(userAgent = navigator.userAgent): boolean {
  return /MicroMessenger/i.test(userAgent);
}
