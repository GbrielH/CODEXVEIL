/**
 * Expressões de dados ("1d20+5", "2d6+1d4+3", "d100"), com os mesmos limites da função
 * `roll_dice` do banco: até 10 termos, 100 dados e faces entre 2 e 1000.
 *
 * Nas campanhas, a rolagem acontece no banco (ninguém escolhe o resultado). A rolagem local
 * serve para personagens sem campanha, em que não há mural nem mestre.
 */

export const DICE_ROLL_MODES = ['normal', 'advantage', 'disadvantage'] as const;
export type DiceRollMode = (typeof DICE_ROLL_MODES)[number];

export const diceRollModeLabels: Record<DiceRollMode, string> = {
  normal: 'Normal',
  advantage: 'Vantagem',
  disadvantage: 'Desvantagem',
};

/** Dados comuns de D&D, na ordem dos botões rápidos. */
export const COMMON_DICE = [4, 6, 8, 10, 12, 20, 100] as const;

export interface DiceTerm {
  sign: 1 | -1;
  /** `null` para modificadores fixos (ex.: "+3"). */
  count: number | null;
  sides: number | null;
  value: number;
}

/** Um grupo de dados rolados, como o banco grava em `dice_rolls.dice`. */
export interface RolledDiceGroup {
  sign: number;
  count: number;
  sides: number;
  values: number[];
  /** Dados que contam no total (na vantagem, só o maior dos dois d20). */
  kept: number[];
}

export interface DiceRollResult {
  expression: string;
  mode: DiceRollMode;
  dice: RolledDiceGroup[];
  modifier: number;
  total: number;
}

const FULL_PATTERN = /^[+-]?(\d{0,3}d\d{1,4}|\d{1,5})([+-](\d{0,3}d\d{1,4}|\d{1,5}))*$/;
const TERM_PATTERN = /([+-]?)(\d*d\d+|\d+)/g;

/** Remove espaços e padroniza em minúsculas ("2D6 + 3" → "2d6+3"). */
export function normalizeDiceExpression(text: string): string {
  return text.replace(/\s+/g, '').toLowerCase();
}

/** Termos da expressão, ou `null` quando ela é inválida ou passa dos limites. */
export function parseDiceExpression(text: string): DiceTerm[] | null {
  const expression = normalizeDiceExpression(text);
  if (expression.length < 1 || expression.length > 60 || !FULL_PATTERN.test(expression))
    return null;
  const terms: DiceTerm[] = [];
  let dice = 0;
  for (const match of expression.matchAll(TERM_PATTERN)) {
    const sign = match[1] === '-' ? -1 : 1;
    const body = match[2] ?? '';
    if (body.includes('d')) {
      const [countText, sidesText] = body.split('d');
      const count = countText ? Number(countText) : 1;
      const sides = Number(sidesText);
      if (count < 1 || count > 100 || sides < 2 || sides > 1000) return null;
      dice += count;
      terms.push({ sign, count, sides, value: 0 });
    } else {
      terms.push({ sign, count: null, sides: null, value: Number(body) });
    }
  }
  if (terms.length > 10 || dice === 0 || dice > 100) return null;
  return terms;
}

/** Monta a expressão de um teste: 1d20 com o bônus ("1d20+5", "1d20-1"). */
export function d20Expression(bonus: number): string {
  if (bonus === 0) return '1d20';
  return `1d20${bonus > 0 ? '+' : '-'}${Math.abs(bonus)}`;
}

/** Soma um bônus a uma fórmula de dano ("1d8" + 3 → "1d8+3"); devolve `null` se for inválida. */
export function withBonus(formula: string, bonus: number): string | null {
  const base = normalizeDiceExpression(formula).replace(/[−–]/g, '-');
  if (!parseDiceExpression(base)) return null;
  if (bonus === 0) return base;
  const combined = `${base}${bonus > 0 ? '+' : '-'}${Math.abs(bonus)}`;
  return parseDiceExpression(combined) ? combined : base;
}

/**
 * Rola no próprio aparelho (personagens sem campanha). Vantagem/desvantagem vale para o
 * primeiro 1d20 positivo da expressão, como no banco.
 */
export function rollDiceLocally(
  text: string,
  mode: DiceRollMode = 'normal',
  random: () => number = Math.random,
): DiceRollResult | null {
  const terms = parseDiceExpression(text);
  if (!terms) return null;
  const roll = (sides: number) => 1 + Math.floor(random() * sides);
  const dice: RolledDiceGroup[] = [];
  let modifier = 0;
  let total = 0;
  let appliedMode: DiceRollMode = 'normal';
  for (const term of terms) {
    if (term.count === null || term.sides === null) {
      modifier += term.sign * term.value;
      continue;
    }
    let values = Array.from({ length: term.count }, () => roll(term.sides ?? 2));
    let kept = values;
    if (
      mode !== 'normal' &&
      appliedMode === 'normal' &&
      term.count === 1 &&
      term.sides === 20 &&
      term.sign === 1
    ) {
      values = [values[0] ?? roll(20), roll(20)];
      kept = [mode === 'advantage' ? Math.max(...values) : Math.min(...values)];
      appliedMode = mode;
    }
    total += term.sign * kept.reduce((sum, value) => sum + value, 0);
    dice.push({ sign: term.sign, count: term.count, sides: term.sides, values, kept });
  }
  return {
    expression: normalizeDiceExpression(text),
    mode: appliedMode,
    dice,
    modifier,
    total: total + modifier,
  };
}

/** Detalhe legível: "2d6 (3, 5) + 1d4 (2) + 3"; na vantagem, "1d20 (17, ~~4~~)". */
export function describeDiceRoll(roll: Pick<DiceRollResult, 'dice' | 'modifier'>): string {
  const parts: string[] = [];
  roll.dice.forEach((group, index) => {
    const discarded = [...group.values];
    for (const value of group.kept) {
      const position = discarded.indexOf(value);
      if (position >= 0) discarded.splice(position, 1);
    }
    const shown =
      group.kept.join(', ') +
      (discarded.length > 0 ? ` | descartado: ${discarded.join(', ')}` : '');
    const sign = group.sign < 0 ? '− ' : index > 0 ? '+ ' : '';
    parts.push(`${sign}${group.count}d${group.sides} (${shown})`);
  });
  if (roll.modifier !== 0)
    parts.push(`${roll.modifier > 0 ? '+' : '−'} ${Math.abs(roll.modifier)}`);
  return parts.join(' ');
}

export interface NaturalCheck {
  kind: 'critical' | 'fumble';
  /** O número que saiu no dado. */
  face: number;
}

/** Rolagens de 1d10 do Cyberpunk RED em que o 10 e o 1 não são crítico nem falha. */
const CYBERPUNK_PLAIN_D10 =
  /teste de morte|iniciativa|crítico, some|falha crítica, subtraia|(^|: )dano\b/i;

const NO_FUMBLE = 'sem falha crítica';

/**
 * Nome da rolagem de quem ignora a falha crítica (Solo). Vai no nome porque é o que a mesa inteira
 * recebe: assim o 1 natural não vira falha na tela de ninguém.
 */
export const withoutFumble = (label: string) => `${label}: ${NO_FUMBLE}`;

/** O banco guarda 80 caracteres: encurta o começo e mantém o final, que diz que tipo de rolagem é. */
export function clipRollLabel(label: string, max = 80): string {
  if (label.length <= max) return label;
  const at = label.lastIndexOf(': ');
  const tail = at > 0 && label.length - at <= max / 2 ? label.slice(at) : '';
  return `${label.slice(0, max - tail.length - 1).trimEnd()}…${tail}`;
}

const CRIT_RANGE = /(?:^|: )crítico (\d{1,2})–20$/;
const DAMAGE_ROLL = /(^|: )dano\b/i;

/**
 * Nome da rolagem de ataque com margem de crítico ("Ataque: Adaga: crítico 19–20"). A margem vai no
 * nome, como a do Solo acima: é o que a mesa inteira recebe, então o efeito sai igual para todos.
 */
export function withCritRange(label: string, critRange = 20): string {
  if (critRange >= 20 || critRange < 2 || DAMAGE_ROLL.test(label)) return label;
  const base = label.replace(CRIT_RANGE, '');
  return `${base}${base ? ': ' : ''}crítico ${Math.trunc(critRange)}–20`;
}

/** Margem escrita no nome da rolagem; 20 quando não há. */
export function critRangeOf(label: string | null | undefined): number {
  const value = Number(CRIT_RANGE.exec(label ?? '')?.[1] ?? 20);
  return value >= 2 && value < 20 ? value : 20;
}

/**
 * Crítico ou falha crítica no dado de acerto do sistema: d20 (20 ou a margem da arma, e 1) no geral,
 * e d10 (10 e 1) no Cyberpunk RED. A margem vem no nome da rolagem (`withCritRange`), igual para
 * quem rolou e para o resto da mesa. Dano nunca conta. No Cyberpunk também ficam de fora o segundo
 * d10 do crítico (não repete), a Iniciativa e o Teste de Morte, em que o 10 é ruim.
 */
export function naturalCheck(
  roll: Pick<DiceRollResult, 'dice'> & { label?: string | null },
  systemId?: string | null,
  critRange = 20,
): NaturalCheck | null {
  if (DAMAGE_ROLL.test(roll.label ?? '')) return null;
  if (systemId === 'cyberpunk-red') {
    const [die, ...others] = roll.dice;
    if (!die || others.length > 0 || die.sides !== 10 || die.count !== 1 || die.sign < 0)
      return null;
    if (CYBERPUNK_PLAIN_D10.test(roll.label ?? '')) return null;
    const face = die.kept[0];
    return face === 10
      ? { kind: 'critical', face }
      : face === 1 && !roll.label?.includes(NO_FUMBLE)
        ? { kind: 'fumble', face }
        : null;
  }
  const d20 = roll.dice.find((group) => group.sides === 20 && group.count === 1 && group.sign > 0);
  const face = d20?.kept[0];
  if (face === undefined) return null;
  if (face === 1) return { kind: 'fumble', face };
  return face >= Math.min(critRange, critRangeOf(roll.label)) ? { kind: 'critical', face } : null;
}
