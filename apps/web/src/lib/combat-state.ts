import type { PartyCharacter } from '@codexveil/database';
import {
  blockCombatState,
  cyberpunkSheetSchema,
  parseCyberpunkStatBlock,
  sheetCombatState,
  type CpCombatState,
  type CyberpunkStatBlock,
} from '@codexveil/rpg-systems/cyberpunk-red';

/** Ferimento de um personagem do Cyberpunk RED pelos PV de agora (`null` nos outros sistemas). */
export function characterCombatState(
  systemId: string,
  character: Pick<PartyCharacter, 'sheet' | 'resources'>,
): CpCombatState | null {
  if (systemId !== 'cyberpunk-red') return null;
  const sheet = cyberpunkSheetSchema.safeParse(character.sheet).data;
  const hp = character.resources.find((resource) => resource.display === 'health');
  return sheet && hp ? sheetCombatState(sheet, hp.current, hp.max) : null;
}

/** O mesmo para um inimigo básico na cena. Sem ficha na Biblioteca, só o ferimento conta. */
export function creatureCombatState(
  systemId: string,
  stats: unknown,
  hp: { current: number | null; max: number | null } | null,
): { status: CpCombatState; block: CyberpunkStatBlock | null } | null {
  if (systemId !== 'cyberpunk-red' || !hp || hp.current === null) return null;
  const block = stats ? parseCyberpunkStatBlock(stats) : null;
  return {
    status: blockCombatState(
      block ?? { hp: hp.max ?? hp.current, move: 0, body: 0 },
      hp.current,
      hp.max,
    ),
    block,
  };
}
