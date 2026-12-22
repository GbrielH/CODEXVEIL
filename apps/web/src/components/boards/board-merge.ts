import type { BoardItem } from './board-items';

/** Igualdade de JSON: `undefined` é o mesmo que a chave faltando e a ordem das chaves não conta. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].every((key) =>
    same(left[key], right[key]),
  );
}

export const sameBoard = (a: readonly BoardItem[], b: readonly BoardItem[]) => same(a, b);

/**
 * Junta o que eu mudei com o que chegou de fora (API, outra aba, outro mestre), a partir da última
 * versão em comum (`base`). Vale campo a campo: se eu arrasto um cartão e alguém muda o texto dele,
 * ficam os dois. No mesmo campo, vence o que está na minha tela, que é gravado em seguida.
 */
export function mergeBoard(
  base: readonly BoardItem[],
  local: readonly BoardItem[],
  remote: readonly BoardItem[],
): BoardItem[] {
  const before = new Map(base.map((item) => [item.id, item]));
  const mine = new Map(local.map((item) => [item.id, item]));
  const theirs = new Set(remote.map((item) => item.id));
  const merged: BoardItem[] = [];
  for (const item of remote) {
    const own = mine.get(item.id);
    const old = before.get(item.id);
    if (!own) {
      // Estava na base e não está mais aqui: eu apaguei. Fora isso, é novo.
      if (!old) merged.push(item);
      continue;
    }
    const result: Record<string, unknown> = { ...item };
    for (const key of new Set([...Object.keys(own), ...Object.keys(old ?? {})])) {
      const value = (own as unknown as Record<string, unknown>)[key];
      if (same(value, (old as unknown as Record<string, unknown> | undefined)?.[key])) continue;
      if (value === undefined) delete result[key];
      else result[key] = value;
    }
    merged.push(result as unknown as BoardItem);
  }
  const extra = local.filter((item) => {
    if (theirs.has(item.id)) return false;
    const old = before.get(item.id);
    // Apagado lá: só fica se eu mexi nele depois da última versão em comum.
    return !old || !same(old, item);
  });
  const all = [
    ...extra.filter((item) => item.type === 'frame'),
    ...merged,
    ...extra.filter((item) => item.type !== 'frame'),
  ];
  const boxes = new Set(all.filter((item) => item.type !== 'arrow').map((item) => item.id));
  return all.filter(
    (item) => item.type !== 'arrow' || (boxes.has(item.from) && boxes.has(item.to)),
  );
}

/** Uma novidade que chegou de fora e as que vieram depois dela. */
export interface BoardNews {
  before: readonly BoardItem[];
  remote: readonly BoardItem[];
  next: BoardNews | null;
}

/**
 * Atualiza uma lista tirada da tela quando `seen` era a última novidade. Uma gravação pode esperar
 * na fila atrás de uma leitura: sem isto, ela apagaria do banco o que essa leitura trouxe.
 */
export function catchUp(list: BoardItem[], seen: BoardNews): BoardItem[] {
  let result = list;
  for (let news = seen.next; news; news = news.next)
    result = mergeBoard(news.before, result, news.remote);
  return result;
}
