import { findSystem } from '@codexveil/rpg-systems';

/** Vida, defesa e iniciativa com que um NPC ou monstro da biblioteca entra na cena. */
export function sceneDefaults(systemId: string, stats: unknown) {
  const system = findSystem(systemId);
  if (system) {
    try {
      return system.combatDefaults(system.parseStatBlock(stats ?? {}));
    } catch {
      // Estatísticas fora do formato: a instância começa sem valores e o mestre os informa.
    }
  }
  return {
    hitPoints: null as number | null,
    armorClass: null as number | null,
    initiativeBonus: 0,
  };
}
