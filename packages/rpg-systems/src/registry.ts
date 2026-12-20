/**
 * Registro dos sistemas de RPG disponíveis. Os identificadores precisam coincidir com a
 * tabela `rpg_systems` do banco (a chave estrangeira impede sistemas desconhecidos).
 */
import { assimilacaoSystem } from './assimilacao';
import { cyberpunkRedSystem } from './cyberpunk-red';
import { dnd5eSystem } from './dnd5e';
import { ordem2System } from './ordem2';
import { somDasSeisSystem } from './som-das-seis';
import { tormenta20System } from './tormenta20';
import { triangleAgencySystem } from './triangle-agency';
import type { CharacterSummary, RpgSystem } from './types';

export const SYSTEM_IDS = [
  'dnd5e',
  'tormenta20',
  'assimilacao',
  'triangle-agency',
  'ordem2',
  'cyberpunk-red',
  'som-das-seis',
] as const;
export type SystemId = (typeof SYSTEM_IDS)[number];

export const DEFAULT_SYSTEM_ID: SystemId = 'dnd5e';

/** Uma linha sobre cada sistema, para o seletor (igual no site e no app). */
export const SYSTEM_DESCRIPTIONS: Record<SystemId, string> = {
  dnd5e: 'Dungeons & Dragons 5ª edição (SRD e os seus livros).',
  tormenta20: 'O RPG de fantasia brasileiro, com os livros importados.',
  assimilacao: 'Horror e sobrevivência num mundo tomado pela Assimilação.',
  'triangle-agency': 'Agentes corporativos, Anomalias e alterações retrocausais da Realidade.',
  ordem2: 'Agentes da Ordo Realitas contra o paranormal (playtests do Ordem Paranormal 2).',
  'cyberpunk-red':
    'Mercenários com implantes cibernéticos num futuro sombrio, com o livro importado.',
  'som-das-seis': 'Faroeste com Cartas de Sina e duelos de pôquer (Ramon Mineiro, CC BY-SA 4.0).',
};

const systems: Record<SystemId, RpgSystem> = {
  dnd5e: dnd5eSystem,
  tormenta20: tormenta20System,
  assimilacao: assimilacaoSystem,
  'triangle-agency': triangleAgencySystem,
  ordem2: ordem2System,
  'cyberpunk-red': cyberpunkRedSystem,
  'som-das-seis': somDasSeisSystem,
};

export function isSystemId(value: string): value is SystemId {
  return (SYSTEM_IDS as readonly string[]).includes(value);
}

export function getSystem(id: SystemId): RpgSystem {
  return systems[id];
}

/** Busca por um identificador vindo do banco; `undefined` se o sistema não for suportado. */
export function findSystem(id: string): RpgSystem | undefined {
  return isSystemId(id) ? systems[id] : undefined;
}

export function listSystems(): RpgSystem[] {
  return SYSTEM_IDS.map((id) => systems[id]);
}

/** Nome legível de uma condição (personalizadas mantêm o texto informado). */
export function conditionLabel(systemId: string, key: string, level: number | null = null): string {
  const definition = findSystem(systemId)?.conditions.find((condition) => condition.key === key);
  const label = definition?.label ?? key;
  return level ? `${label} ${level}` : label;
}

/**
 * Condições que continuam quando outras terminam, conforme o sistema (no D&D, Inconsciente
 * deixa a criatura Caída). Não repete as que já estão em `remainingKeys`.
 */
export function conditionsLeftAfter(
  systemId: string,
  removedKeys: readonly string[],
  remainingKeys: readonly string[],
): string[] {
  const definitions = findSystem(systemId)?.conditions ?? [];
  const result: string[] = [];
  for (const key of removedKeys) {
    for (const left of definitions.find((condition) => condition.key === key)?.leaves ?? []) {
      if (!remainingKeys.includes(left) && !result.includes(left)) result.push(left);
    }
  }
  return result;
}

/** Duração de uma condição em texto, conforme o sistema (ex.: "10 rodadas (1 min)"). */
export function conditionRoundsLabel(systemId: string, rounds: number | null): string {
  const system = findSystem(systemId);
  if (system) return system.formatConditionRounds(rounds);
  if (rounds === null) return 'até ser removida';
  return rounds === 1 ? '1 rodada' : `${rounds} rodadas`;
}

/**
 * Resumo de uma ficha vinda do banco para listas e cartões. Nunca lança: fichas de
 * sistemas desconhecidos ou com dados inválidos recebem um aviso no lugar do resumo.
 */
export function summarizeSheet(systemId: string, sheet: unknown): CharacterSummary {
  const system = findSystem(systemId);
  if (!system) return { subtitle: 'Sistema não suportado', level: null };
  try {
    return system.summarize(system.parseSheet(sheet));
  } catch {
    return { subtitle: 'Ficha com dados inválidos', level: null };
  }
}
