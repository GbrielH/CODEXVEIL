/**
 * Compra, cura e terapia são calculadas sobre a ficha que estava na tela e só gravam depois da
 * confirmação ou do dado. Se outra parte da ficha mudou nesse meio-tempo, gravar o resultado pronto
 * apagaria a mudança. Aqui entra só o que a ação mudou, por cima da ficha atual.
 */
import { logMoneyChange, onlyNumbersMoved } from './money';
import { cyberpunkGearSchema, type CyberpunkSheet } from './sheet';

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

const isList = (value: unknown): value is unknown[] => Array.isArray(value);
const startsWithRows = (list: readonly unknown[], start: readonly unknown[]) =>
  list.length >= start.length && start.every((row, index) => same(row, list[index]));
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

function merge(before: unknown, after: unknown, current: unknown, field?: string): unknown {
  if (same(after, before)) return current;
  if (same(current, before)) return after;
  // Armas não têm id e duas cópias iguais são permitidas.
  if (field === 'weapons' && isList(before) && isList(after) && isList(current)) {
    // Compra: acrescenta só as armas novas, sem restaurar o carregador antigo.
    if (startsWithRows(after, before)) return [...current, ...after.slice(before.length)];
    // Outra tela acrescentou armas enquanto esta ação estava na fila.
    if (startsWithRows(current, before)) return [...after, ...current.slice(before.length)];
  }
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
      const value = merge(before[key], after[key], current[key], key);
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

/** Uma compra confirmada não pode restaurar listas ou equipamentos de outra versão. */
export function confirmedPurchase(
  open: CyberpunkSheet,
  bought: { sheet: CyberpunkSheet; cost: number },
  current: CyberpunkSheet,
  text: string,
): CyberpunkSheet | null {
  if (bought.cost > current.money) return null;
  if (open !== current && !onlyNumbersMoved(open, current)) return null;
  return logMoneyChange(current, rebaseSheet(open, bought.sheet, current), { text });
}

/** Impede que uma posição antiga apague outra arma ou que a ficha fique inválida. */
export function gearSaveError(
  open: CyberpunkSheet,
  current: CyberpunkSheet,
  next: CyberpunkSheet,
): string | null {
  if (current.weapons === next.weapons && current.inventory === next.inventory) return null;

  if (
    !startsWithRows(current.weapons, open.weapons) &&
    !startsWithRows(next.weapons, current.weapons)
  )
    return 'A lista de armas mudou. Confira a arma e tente de novo.';

  if (
    next.inventory.length < current.inventory.length &&
    !startsWithRows(current.inventory, open.inventory)
  )
    return 'O inventário mudou. Confira o item e tente de novo.';

  const checked = cyberpunkGearSchema.safeParse(next);
  if (checked.success) return null;
  if (next.weapons.length > 40) return 'A ficha comporta até 40 armas. Nenhuma arma foi retirada.';
  if (next.inventory.length > 200)
    return 'O inventário comporta até 200 itens diferentes. Nenhum item foi retirado.';
  return 'Confira as armas e as quantidades do inventário. A mudança não foi salva.';
}
