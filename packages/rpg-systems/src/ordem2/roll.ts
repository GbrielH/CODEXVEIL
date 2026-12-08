/**
 * Rolagens do Ordem Paranormal 2 no mural da mesa. O servidor soma todos os dados, mas o resultado
 * do Ordem é a soma dos 3 maiores depois do dado de pavor. A ficha rola tudo numa expressão só,
 * com um termo por dado (cada termo vira um grupo, na ordem) e o dado de pavor por último; o
 * rótulo "Ordem 2 · … · com pavor" diz ao mural como refazer a conta com `resolveOrdem2Test`.
 */
import { resolveOrdem2Test, type Ordem2TestResult } from './rules';

export const ORDEM2_ROLL_PREFIX = 'Ordem 2 ·';
const FEAR_MARK = ' · com pavor';

export function isOrdem2Roll(label: string | null | undefined): boolean {
  return Boolean(label?.startsWith(ORDEM2_ROLL_PREFIX));
}

/** Rótulo da rolagem ("Ordem 2 · Luta (Físico d10 + d8) · com pavor"). */
export function ordem2RollLabel(text: string, withFear: boolean): string {
  // O corte fica no texto: a marca do pavor no fim precisa sobreviver para o mural ler.
  const mark = withFear ? FEAR_MARK : '';
  return `${ORDEM2_ROLL_PREFIX} ${text}`.slice(0, 120 - mark.length) + mark;
}

/** Expressão com um termo por dado, o dado de pavor no fim e o modificador fixo. */
export function ordem2RollExpression(
  dice: readonly number[],
  fearDie: number,
  modifier = 0,
): string {
  const terms = dice.map((sides) => `1d${sides}`);
  if (fearDie) terms.push(`1d${fearDie}`);
  let expression = terms.join('+');
  if (modifier) expression += modifier > 0 ? `+${modifier}` : `${modifier}`;
  return expression;
}

interface RolledGroup {
  values: readonly number[];
}

/** Resultado do Ordem a partir da rolagem gravada; `null` se não for uma rolagem do Ordem. */
export function ordem2RollResult(roll: {
  label?: string | null;
  dice: readonly RolledGroup[];
  modifier: number;
}): Ordem2TestResult | null {
  if (!isOrdem2Roll(roll.label)) return null;
  const withFear = Boolean(roll.label?.endsWith(FEAR_MARK));
  const groups = roll.dice.map((group) => [...group.values]);
  const fearGroup = withFear ? groups.pop() : undefined;
  const values = groups.flat();
  if (!values.length) return null;
  return resolveOrdem2Test(values, {
    dc: null,
    fear: fearGroup?.[0] ?? null,
    modifier: roll.modifier,
  });
}

/** Texto curto dos dados para o mural ("6, 3, 2 · pavor 4 anulou 1 · RA 6 · RB 3 · crítico"). */
export function ordem2RollText(result: Ordem2TestResult): string {
  const parts = [result.values.join(', ')];
  if (result.fear !== null) {
    const cancelled = result.values.length - result.kept.length;
    parts.push(`pavor ${result.fear}${cancelled ? ` anulou ${cancelled}` : ''}`);
  }
  if (result.values.length > 3) parts.push('somam os 3 maiores');
  parts.push(`RA ${result.high} · RB ${result.low}`);
  if (result.critical) parts.push('crítico');
  if (result.fumble) parts.push('falha crítica');
  if (result.fearEnds) parts.push('o pavor terminou');
  return parts.join(' · ');
}
