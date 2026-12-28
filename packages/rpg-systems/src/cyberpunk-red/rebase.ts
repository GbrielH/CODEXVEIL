/**
 * Compra, cura e terapia são calculadas sobre a ficha que estava na tela e só gravam depois da
 * confirmação ou do dado. Se outra parte da ficha mudou nesse meio-tempo, gravar o resultado pronto
 * apagaria a mudança. Aqui entra só o que a ação mudou, por cima da ficha atual.
 */
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
/** O `id` da linha ou, no inventário, que não tem `id`, o tipo, a chave e o nome do item. */
const idOf = (value: unknown): string | null => {
  if (!isRecord(value)) return null;
  if (typeof value.id === 'string') return value.id;
  return typeof value.name === 'string' && typeof value.type === 'string'
    ? JSON.stringify([value.type, value.key ?? '', value.name])
    : null;
};
/** Lista em que cada linha se reconhece; com duas iguais não dá para saber qual mudou. */
const withIds = (value: unknown): value is unknown[] => {
  if (!Array.isArray(value)) return false;
  const ids = value.map(idOf);
  return !ids.includes(null) && new Set(ids).size === ids.length;
};

function merge(before: unknown, after: unknown, current: unknown): unknown {
  if (same(after, before)) return current;
  if (same(current, before)) return after;
  // Dinheiro, Humanidade, munição: vale a diferença que a ação fez.
  if (typeof before === 'number' && typeof after === 'number' && typeof current === 'number')
    return current + (after - before);
  if (withIds(before) && withIds(after) && withIds(current)) {
    const old = new Map(before.map((entry) => [idOf(entry), entry]));
    const next = new Map(after.map((entry) => [idOf(entry), entry]));
    const here = new Set(current.map(idOf));
    return [
      ...current.flatMap((entry) => {
        const start = old.get(idOf(entry));
        const end = next.get(idOf(entry));
        if (!start) {
          // O mesmo item entrou pelos dois lados: soma, para a compra paga não sumir.
          const both = isRecord(entry) && isRecord(end) && typeof entry.id !== 'string';
          return both && typeof entry.quantity === 'number' && typeof end.quantity === 'number'
            ? [{ ...entry, quantity: entry.quantity + end.quantity }]
            : [entry];
        }
        return end ? [merge(start, end, entry)] : [];
      }),
      ...after.filter((entry) => !old.has(idOf(entry)) && !here.has(idOf(entry))),
    ];
  }
  if (isRecord(before) && isRecord(after) && isRecord(current)) {
    const out: Record<string, unknown> = { ...current };
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const value = merge(before[key], after[key], current[key]);
      if (value === undefined) delete out[key];
      else out[key] = value;
    }
    return out;
  }
  return after;
}

/** `before`: a ficha de onde a ação partiu; `after`: o resultado dela; `current`: a ficha de agora. */
export const rebaseSheet = <T extends object>(before: T, after: T, current: T): T =>
  merge(before, after, current) as T;
