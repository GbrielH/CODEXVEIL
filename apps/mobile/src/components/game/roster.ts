/**
 * Montagem da mesa do mestre a partir do que o banco devolve: a ordem dos turnos e as opções da
 * Biblioteca. As regras (iniciativa, turnos, ferimento, condições) são as dos pacotes, como no site.
 */
import type {
  CreatureSummary,
  Encounter,
  EncounterCombatant,
  NpcSheet,
  PartyCharacter,
  SceneEntity,
  SessionCast,
  SessionCastReferences,
} from '@codexveil/database';
import type { Combatant } from '@codexveil/domain';
import { conditionLabel, findSystem } from '@codexveil/rpg-systems';
import {
  blockCombatState,
  cyberpunkSheetSchema,
  parseCyberpunkStatBlock,
  sheetCombatState,
  type CpCombatState,
  type CyberpunkStatBlock,
} from '@codexveil/rpg-systems/cyberpunk-red';

export interface LibraryOption {
  id: string;
  name: string;
  kind: 'npc' | 'monster';
  /** Da sessão (estrela, trecho do roteiro ou cartão no quadro): vem primeiro na lista. */
  featured: boolean;
  hitPoints: number | null;
  armorClass: number | null;
  initiativeBonus: number;
}

/** Quem recebe dano, cura e condições: uma ficha ou uma cópia na cena. */
export type Target =
  { type: 'character'; character: PartyCharacter } | { type: 'entity'; entity: SceneEntity };

export interface TargetCondition {
  /** Id da linha (fichas) ou a própria chave (cena). */
  id: string;
  key: string;
  label: string;
  /** Rodadas restantes (`null` = até ser removida). */
  rounds: number | null;
}

export interface RosterEntry extends Combatant {
  source: EncounterCombatant;
  target: Target;
  sortOrder: number;
  kind: 'character' | 'npc' | 'monster';
  hp: { current: number | null; max: number | null; temp: number } | null;
  armorClass: number | null;
  conditions: TargetCondition[];
  /** Cyberpunk RED: ferimento, penalidade e movimento pelos PV de agora. */
  wound: CpCombatState | null;
  /** Ataques do inimigo básico, para o mestre rolar daqui. */
  block: CyberpunkStatBlock | null;
}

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
export function entityCombatState(
  systemId: string,
  stats: unknown,
  entity: Pick<SceneEntity, 'hpCurrent' | 'hpMax'>,
): { status: CpCombatState; block: CyberpunkStatBlock | null } | null {
  if (systemId !== 'cyberpunk-red' || entity.hpCurrent === null) return null;
  const block = stats ? parseCyberpunkStatBlock(stats) : null;
  return {
    status: blockCombatState(
      block ?? { hp: entity.hpMax ?? entity.hpCurrent, move: 0, body: 0 },
      entity.hpCurrent,
      entity.hpMax,
    ),
    block,
  };
}

export function targetConditions(systemId: string, target: Target): TargetCondition[] {
  return target.type === 'character'
    ? target.character.conditions.map((condition) => ({
        id: condition.id,
        key: condition.key,
        label: conditionLabel(systemId, condition.key, condition.level),
        rounds: condition.roundsRemaining,
      }))
    : target.entity.conditions.map((key) => ({
        id: key,
        key,
        label: conditionLabel(systemId, key),
        rounds: target.entity.conditionRounds[key] ?? null,
      }));
}

/** Desempate da iniciativa da ficha, calculado pelo sistema da campanha. */
export function characterTiebreaker(systemId: string, character: Pick<PartyCharacter, 'sheet'>) {
  const system = findSystem(systemId);
  if (!system) return 0;
  try {
    return system.initiativeBonus(system.parseSheet(character.sheet));
  } catch {
    return 0;
  }
}

/** Participantes do encontro com nome, PV e condições de agora. Quem foi apagado sai da lista. */
export function buildRoster(input: {
  systemId: string;
  encounter: Encounter | null;
  party: readonly PartyCharacter[];
  npcSheets: readonly NpcSheet[];
  entities: readonly SceneEntity[];
  creatureStats: Record<string, unknown>;
}): RosterEntry[] {
  const { systemId, encounter, party, npcSheets, entities, creatureStats } = input;
  return (encounter?.combatants ?? []).flatMap((combatant): RosterEntry[] => {
    const base = {
      id: combatant.id,
      initiative: combatant.initiative,
      tiebreaker: combatant.tiebreaker,
      isDefeated: combatant.isDefeated,
      sortOrder: combatant.sortOrder,
      source: combatant,
    };
    if (combatant.sessionEntityId) {
      const entity = entities.find((entry) => entry.id === combatant.sessionEntityId);
      if (!entity) return [];
      const target: Target = { type: 'entity', entity };
      const state = entityCombatState(
        systemId,
        entity.creatureId ? creatureStats[entity.creatureId] : null,
        entity,
      );
      return [
        {
          ...base,
          target,
          name: entity.name,
          kind: entity.kind,
          hp:
            entity.hpMax === null && entity.hpCurrent === null
              ? null
              : { current: entity.hpCurrent, max: entity.hpMax, temp: entity.hpTemp },
          armorClass: entity.armorClass,
          conditions: targetConditions(systemId, target),
          wound: state?.status ?? null,
          block: state?.block ?? null,
        },
      ];
    }
    const npc = npcSheets.find((entry) => entry.id === combatant.characterId);
    const character = party.find((entry) => entry.id === combatant.characterId) ?? npc;
    if (!character) return [];
    const target: Target = { type: 'character', character };
    const hp = character.resources.find((resource) => resource.display === 'health');
    return [
      {
        ...base,
        target,
        name: character.name,
        kind: npc ? npc.npcKind : 'character',
        hp: hp ? { current: hp.current, max: hp.max, temp: hp.temp } : null,
        armorClass: null,
        conditions: targetConditions(systemId, target),
        wound: characterCombatState(systemId, character),
        block: null,
      },
    ];
  });
}

/** Ids da sessão: estrela à mão, trecho do roteiro ou cartão no quadro. */
export function featuredIds(cast: SessionCast, references: SessionCastReferences): string[] {
  return [
    ...new Set([
      ...cast.creatureIds,
      ...cast.characterIds,
      ...references.script,
      ...references.board,
    ]),
  ];
}

/** Registros da Biblioteca para pôr na cena, com os valores iniciais do sistema da campanha. */
export function libraryOptions(
  systemId: string,
  creatures: readonly CreatureSummary[],
  stats: Record<string, unknown>,
  featured: readonly string[],
): LibraryOption[] {
  const system = findSystem(systemId);
  const defaults = (value: unknown) => {
    try {
      if (system) return system.combatDefaults(system.parseStatBlock(value ?? {}));
    } catch {
      // Estatísticas fora do formato: entra sem valores e o mestre os informa.
    }
    return { hitPoints: null, armorClass: null, initiativeBonus: 0 };
  };
  return creatures
    .filter((creature) => !creature.archivedAt)
    .map((creature) => ({
      id: creature.id,
      name: creature.name,
      kind: creature.kind,
      featured: featured.includes(creature.id),
      ...defaults(stats[creature.id]),
    }))
    .sort((a, b) => Number(b.featured) - Number(a.featured));
}

/**
 * Iniciativas digitadas que ainda não foram salvas. O teclado do celular pode ficar aberto quando o
 * mestre toca em "Começar combate": a ordem precisa contar o que está escrito na tela.
 */
export function withDrafts<T extends { id: string; initiative: number | null }>(
  roster: readonly T[],
  drafts: ReadonlyMap<string, number | null>,
): T[] {
  return roster.map((entry) =>
    drafts.has(entry.id) ? { ...entry, initiative: drafts.get(entry.id) ?? null } : entry,
  );
}

/** Número inteiro digitado: vazio vira `null`; fora do intervalo ou inválido vira `undefined`. */
export function parseWhole(text: string, min: number, max: number): number | null | undefined {
  const clean = text.trim().replace('−', '-');
  if (clean === '') return null;
  const value = Number(clean);
  return Number.isInteger(value) && value >= min && value <= max ? value : undefined;
}

export const parseInitiative = (text: string) => parseWhole(text, -50, 100);

/** Nomes das cópias de um registro na cena: uma só fica com o nome dele; várias são numeradas. */
export function sceneCopies(name: string, quantity: number): string[] {
  const count = Math.min(Math.max(quantity, 1), 10);
  if (count === 1) return [name.slice(0, 80)];
  return Array.from({ length: count }, (_, index) => {
    const tail = ` ${index + 1}`;
    return `${name.slice(0, 80 - tail.length)}${tail}`;
  });
}
