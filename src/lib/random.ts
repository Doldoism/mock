export type Rng = () => number;

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function uid(prefix = "id", now = Date.now(), rng: Rng = Math.random): string {
  return `${prefix}-${now.toString(36)}-${Math.floor(rng() * 1e9).toString(36)}`;
}
