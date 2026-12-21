/**
 * Deslocamento em metros, para a grade da sessão (régua vermelha ao passar do limite).
 */
import { blockCombatState } from './cyberpunk-red/combat-state';
import { computeCyberpunkDerived, moveNow } from './cyberpunk-red/rules';
import { parseCyberpunkSheet } from './cyberpunk-red/sheet';
import { parseCyberpunkStatBlock } from './cyberpunk-red/system';
import { parseDnd5eSheet } from './dnd5e/sheet';
import { parseT20Sheet } from './tormenta20/sheet';

/** PV de agora: no Cyberpunk o ferimento mortal reduz o MOVE. */
export interface HealthNow {
  hp: number;
  maxHp?: number | null;
}

/** Deslocamento do personagem em metros (D&D: converte pés; T20 e Cyberpunk: já em metros). */
export function characterSpeedMeters(
  systemId: string,
  sheet: unknown,
  health?: HealthNow | null,
): number | null {
  try {
    // Uma Ação de Movimento: MOVE × 2 metros, já com armadura, lesões e ferimento.
    if (systemId === 'cyberpunk-red') {
      const parsed = parseCyberpunkSheet(sheet);
      const { maxHp } = computeCyberpunkDerived(parsed);
      const max = health?.maxHp ?? maxHp;
      return moveNow(parsed, health?.hp ?? max, max).meters || null;
    }
    if (systemId === 'tormenta20') return parseT20Sheet(sheet).identity.speed || null;
    const combat = parseDnd5eSheet(sheet).combat;
    return combat.speedUnit === 'ft' ? Math.round(combat.speed * 0.3 * 10) / 10 : combat.speed;
  } catch {
    return null;
  }
}

/** Deslocamento do bloco de uma criatura: MOVE do inimigo do Cyberpunk, ou o texto dos demais. */
export function blockSpeedMeters(stats: unknown, health?: HealthNow | null): number | null {
  if (!stats || typeof stats !== 'object' || Array.isArray(stats)) return null;
  const block = stats as Record<string, unknown>;
  if (typeof block.speed === 'string') return speedTextMeters(block.speed);
  if (typeof block.move !== 'number') return null;
  const parsed = parseCyberpunkStatBlock(stats);
  return (
    blockCombatState(parsed, health?.hp ?? parsed.hp, health?.maxHp ?? parsed.hp).move.meters ||
    null
  );
}

/** O que cada token precisa para saber o próprio deslocamento (`tokenSpeedSources`). */
export interface TokenSpeedSources {
  characters: Record<string, { systemId: string; sheet: unknown; health: HealthNow | null }>;
  creatures: Record<string, unknown>;
  scene: readonly { creatureId: string; name: string; hp: number; maxHp: number | null }[];
}

/** Deslocamento de cada token do mapa, em metros (sem entrada: sem limite conhecido). */
export function tokenSpeedMeters(
  tokens: readonly {
    id: string;
    label: string;
    characterId: string | null;
    creatureId: string | null;
  }[],
  sources: TokenSpeedSources,
): Record<string, number> {
  const speeds: Record<string, number> = {};
  for (const token of tokens) {
    const character = token.characterId ? sources.characters[token.characterId] : undefined;
    // Vários da mesma criatura na cena: vale a instância com o nome do token.
    const instances = sources.scene.filter((entry) => entry.creatureId === token.creatureId);
    const instance =
      instances.find((entry) => entry.name === token.label) ??
      (instances.length === 1 ? instances[0] : undefined);
    const speed = character
      ? characterSpeedMeters(character.systemId, character.sheet, character.health)
      : token.creatureId
        ? blockSpeedMeters(sources.creatures[token.creatureId], instance)
        : null;
    if (speed) speeds[token.id] = speed;
  }
  return speeds;
}

/**
 * Deslocamento de criatura a partir do texto do bloco ("9 m", "12 m, voo 18 m", "30 ft.",
 * "30 pés"): o primeiro número, em metros.
 */
export function speedTextMeters(text: string): number | null {
  const match = /(\d+(?:[.,]\d+)?)\s*(m\b|metros?|ft\.?|feet|pés|pes)?/i.exec(text);
  if (!match) return null;
  const value = Number(match[1]!.replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = (match[2] ?? 'm').toLowerCase();
  return /^(ft|feet|pés|pes)/.test(unit) ? Math.round(value * 0.3 * 10) / 10 : value;
}
