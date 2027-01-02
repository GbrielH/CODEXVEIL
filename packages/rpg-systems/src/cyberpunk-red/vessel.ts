/**
 * Transferência de corpo (Receptáculo): a ficha do jogador passa a ter o corpo de outra ficha e
 * continua com a mente dele. Regra da casa, descrita em `docs/CYBERPUNK_RED.md`.
 *
 *   Mente (fica): INT, TECH, COOL, WILL, LUCK, EMP e as perícias desses STATs, identidade, história,
 *   papéis, dinheiro, inventário, armas soltas, veículos, programas e Pontos de Melhoria.
 *   Corpo (vem do receptáculo): REF, DEX, MOVE, BODY e as perícias deles, armadura, cromo com as armas
 *   embutidas e os ferimentos.
 */
import { findCpSkill, type CpStat } from './data';
import { computeCyberpunkDerived, humanityMax } from './rules';
import type { CyberpunkSheet } from './sheet';

export const CP_BODY_STATS = ['ref', 'dex', 'move', 'body'] as const satisfies readonly CpStat[];

export const CP_BODY_SWAP_HELP =
  'Só o mestre pode fazer a troca. PM gasto em perícia física no outro corpo não volta. ' +
  'Mudam os atributos e as perícias físicas, a armadura e os implantes. ' +
  'Ficam a mente, a história, o dinheiro e os itens. Para voltar, use Desfazer na ficha do jogador.';

export const CP_BODY_SWAP_OUTSIDE =
  'Esta ficha está fora da campanha. Abra a campanha, entre em Jogo e escolha o personagem em Trocar de corpo.';

export const CP_BODY_SWAP_EMPTY =
  'Falta um corpo na Biblioteca. No site, abra a Biblioteca da campanha e crie um NPC com ficha completa. Depois volte aqui.';

export const CP_BODY_SWAP_NO_PLAYER =
  'Ainda não há personagem de jogador nesta campanha. Peça ao jogador para criar ou vincular uma ficha.';
const isBodyStat = (stat: string | undefined): boolean =>
  (CP_BODY_STATS as readonly (string | undefined)[]).includes(stat);
const bodySkill = (entry: CyberpunkSheet['skills'][number]) =>
  isBodyStat(findCpSkill(entry.skill)?.stat);

export interface CpHp {
  current: number;
  max: number;
}

export class BodyCapacityError extends Error {}

/** A mente de `mind` no corpo de `body` (sem mexer na Humanidade). */
function joinMindAndBody(mind: CyberpunkSheet, body: CyberpunkSheet): CyberpunkSheet {
  const skills = [
    ...mind.skills.filter((entry) => !bodySkill(entry)),
    ...body.skills.filter(bodySkill),
  ];
  const weapons = [
    ...mind.weapons.filter((weapon) => !weapon.host),
    ...body.weapons.filter((weapon) => weapon.host),
  ];
  if (skills.length > 120) {
    throw new BodyCapacityError(
      `A troca reuniria ${skills.length} perícias. O limite é 120. Nenhuma foi apagada.`,
    );
  }
  if (weapons.length > 40) {
    throw new BodyCapacityError(
      `A troca reuniria ${weapons.length} armas. O limite é 40. Nenhuma foi apagada.`,
    );
  }
  const stats = { ...mind.stats };
  for (const stat of CP_BODY_STATS) stats[stat] = body.stats[stat];
  return {
    ...mind,
    stats,
    skills,
    armor: body.armor,
    cyberware: body.cyberware,
    weapons,
    injuries: body.injuries,
    deathPenalty: body.deathPenalty,
    stabilized: body.stabilized,
  };
}

/** O corpo chega com os ferimentos que tinha; o máximo muda porque a VONTADE é a do jogador. */
const hpIn = (sheet: CyberpunkSheet, hp: CpHp | null): CpHp => {
  const max = computeCyberpunkDerived(sheet).maxHp;
  return { max, current: Math.max(0, max - Math.max(0, hp ? hp.max - hp.current : 0)) };
};
const note = (sheet: CyberpunkSheet, at: string, text: string) =>
  [{ at, text: text.slice(0, 300) }, ...sheet.humanity.log].slice(0, 40);

/**
 * Põe o jogador no corpo do receptáculo. O cromo já veio pronto, então não tira nada da mente dele nem
 * baixa o limite: a Humanidade volta cheia, em EMP × 10 menos a perda permanente, mais
 * `humanityBonus` se o mestre der um limite maior.
 */
export function transferBody(
  player: CyberpunkSheet,
  vessel: { name: string; sheet: CyberpunkSheet; hp: CpHp | null },
  options: { humanityBonus?: number; at?: string } = {},
): { sheet: CyberpunkSheet; hp: CpHp } {
  const at = options.at ?? new Date().toISOString();
  const joined = joinMindAndBody(player, vessel.sheet);
  const moved: CyberpunkSheet = {
    ...joined,
    // Corpo novo, conta nova: a máxima manual era do corpo antigo e volta ao desfazer.
    humanity: { ...joined.humanity, maxOverride: null },
    cyberware: joined.cyberware.map(({ humanityDice: _dice, ...piece }) => ({
      ...piece,
      humanityLost: 0,
    })),
    vessel: {
      name: vessel.name.trim().slice(0, 160) || 'Receptáculo',
      at,
      humanityBonus: Math.max(0, Math.min(100, Math.trunc(options.humanityBonus ?? 0))),
    },
  };
  const max = humanityMax(moved);
  const sheet: CyberpunkSheet = {
    ...moved,
    humanity: {
      ...moved.humanity,
      current: max,
      full: true,
      log: note(player, at, `Corpo projetado “${vessel.name}”: Humanidade ${max} de ${max}`),
    },
  };
  return { sheet, hp: hpIn(sheet, vessel.hp) };
}

/**
 * Desfaz: o corpo guardado volta, e o que a mente viveu no meio tempo fica (perícias mentais, dinheiro,
 * itens, veículos). A Humanidade volta à de antes, descontado o que foi perdido no corpo projetado.
 */
export function revertBody(
  current: CyberpunkSheet,
  before: { sheet: CyberpunkSheet; hp: CpHp | null },
  at: string = new Date().toISOString(),
): { sheet: CyberpunkSheet; hp: CpHp } {
  const joined: CyberpunkSheet = {
    ...joinMindAndBody(current, before.sheet),
    vessel: before.sheet.vessel,
    humanity: {
      ...current.humanity,
      maxOverride: before.sheet.humanity.maxOverride ?? null,
    },
  };
  const lost = Math.max(0, humanityMax(current) - current.humanity.current);
  const value = Math.max(-200, Math.min(humanityMax(joined), before.sheet.humanity.current - lost));
  const sheet: CyberpunkSheet = {
    ...joined,
    humanity: {
      ...joined.humanity,
      current: value,
      full: true,
      log: note(current, at, `De volta ao próprio corpo: Humanidade ${value}`),
    },
  };
  return { sheet, hp: hpIn(sheet, before.hp) };
}
