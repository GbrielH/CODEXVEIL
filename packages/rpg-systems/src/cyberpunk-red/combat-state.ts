/**
 * Estado de ferimento pronto para mostrar fora da ficha (combate, mapa, API): vale para a ficha
 * completa e para o inimigo básico, com a conta de cada redução.
 */
import {
  computeCyberpunkDerived,
  cpWoundLabels,
  moveNow,
  penaltyParts,
  woundState,
  type CpPart,
  type CpWoundState,
} from './rules';
import type { CyberpunkSheet } from './sheet';
import type { CyberpunkStatBlock } from './system';

export interface CpCombatState {
  state: CpWoundState;
  /** "Gravemente ferido". */
  name: string;
  /** Reduções em todas as ações e testes, com a origem de cada uma. */
  parts: CpPart[];
  /** Soma das reduções (0 ou negativa). */
  penalty: number;
  move: { move: number; meters: number; reduced: boolean };
  /** Só com menos de 1 PV: rolar 1d10 + `penalty` e ficar abaixo de `target`. */
  deathSave: { target: number; penalty: number } | null;
}

const sum = (parts: readonly CpPart[]) => parts.reduce((total, part) => total + part.value, 0);

export function sheetCombatState(
  sheet: CyberpunkSheet,
  hp: number,
  maxHp?: number | null,
): CpCombatState {
  const derived = computeCyberpunkDerived(sheet);
  const max = maxHp ?? derived.maxHp;
  const parts = penaltyParts(sheet, hp, max);
  const { move, meters, reduced } = moveNow(sheet, hp, max);
  const state = woundState(hp, max);
  return {
    state,
    name: cpWoundLabels[state].name,
    parts,
    penalty: sum(parts),
    move: { move, meters, reduced },
    deathSave:
      state === 'mortal'
        ? { target: derived.deathSave, penalty: sheet.deathPenalty + derived.deathPenaltyBase }
        : null,
  };
}

/** Inimigo básico: só tem PV, MOVE e CORPO, então só o ferimento conta. */
export function blockCombatState(
  block: Pick<CyberpunkStatBlock, 'hp' | 'move' | 'body'>,
  hp: number,
  maxHp?: number | null,
): CpCombatState {
  const state = woundState(hp, maxHp ?? block.hp);
  const wound = state === 'mortal' ? -4 : state === 'grave' ? -2 : 0;
  const name = cpWoundLabels[state].name;
  const move = state === 'mortal' ? Math.max(Math.min(1, block.move), block.move - 6) : block.move;
  return {
    state,
    name,
    parts: wound ? [{ label: name, value: wound }] : [],
    penalty: wound,
    move: { move, meters: move * 2, reduced: move !== block.move },
    deathSave: state === 'mortal' ? { target: block.body, penalty: 0 } : null,
  };
}

/** "Mortalmente ferido: −4 em todas as ações · Movimento 2 (4 m)". */
export function combatStateText(status: CpCombatState): string {
  return [
    status.name,
    ...status.parts.map(
      (part) => `${part.label} ${part.value < 0 ? `−${-part.value}` : `+${part.value}`}`,
    ),
    ...(status.move.reduced ? [`Movimento ${status.move.move} (${status.move.meters} m)`] : []),
  ].join(' · ');
}
