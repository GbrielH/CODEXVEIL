/** Sessões na ordem em que se joga: 1, 2, 3…; as extras (sem número) ficam no fim. */
export function inOrder<T extends { number: number | null }>(sessions: readonly T[]): T[] {
  return [...sessions].sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity) || 0);
}
