import { ABILITIES, abilityLabels, creatureSizeLabels } from '@codexveil/rpg-systems/dnd5e';
import {
  ordem2AttributeLabels,
  ordem2SkillLabel,
  type Ordem2Setting,
} from '@codexveil/rpg-systems/ordem2';
import { T20_ATTRIBUTES, t20AttributeLabels } from '@codexveil/rpg-systems/tormenta20';

export interface RevealGroup {
  id: string;
  label: string;
  /** Chaves do bloco de estatísticas que o grupo libera. */
  keys: string[];
}

const group = (id: string, label: string, ...keys: string[]): RevealGroup => ({ id, label, keys });

/** Partes da ficha que o mestre libera: as mesmas chaves e os mesmos nomes do site. */
const GROUPS: Record<string, RevealGroup[]> = {
  dnd5e: [
    group('identity', 'Tamanho, tipo e tendência', 'size', 'creatureType', 'alignment'),
    group('ac', 'Classe de armadura', 'armorClass', 'armorNote'),
    group('hp', 'Pontos de vida', 'hitPoints', 'hitPointFormula'),
    group('speed', 'Deslocamento', 'speed'),
    group('abilities', 'Atributos', 'abilities'),
    group('saves', 'Testes de resistência', 'savingThrows'),
    group('skills', 'Perícias', 'skills'),
    group(
      'defenses',
      'Resistências e imunidades',
      'damageResistances',
      'damageImmunities',
      'conditionImmunities',
    ),
    group('senses', 'Sentidos', 'senses'),
    group('languages', 'Idiomas', 'languages'),
    group('challenge', 'Nível de desafio', 'challengeRating'),
    group('traits', 'Características', 'traits'),
    group('actions', 'Ações', 'actions'),
    group('bonus', 'Ações bônus', 'bonusActions'),
    group('reactions', 'Reações', 'reactions'),
    group('legendary', 'Ações lendárias', 'legendaryActions'),
  ],
  tormenta20: [
    group('type', 'Tipo e ND', 'type', 'challenge'),
    group('senses', 'Iniciativa e sentidos', 'senses', 'initiative'),
    group('defense', 'Defesa', 'defense', 'defenseNotes'),
    group('hp', 'Pontos de vida e mana', 'hitPoints', 'manaPoints'),
    group('speed', 'Deslocamento', 'speed'),
    group('attacks', 'Ataques', 'melee', 'ranged'),
    group('attributes', 'Atributos', 'attributes'),
    group('skills', 'Perícias', 'skills'),
    group('abilities', 'Habilidades', 'abilities'),
    group('equipment', 'Equipamento', 'equipment'),
    group('treasure', 'Tesouro', 'treasure'),
    group('description', 'Descrição da ficha', 'description'),
  ],
  assimilacao: [
    group('identity', 'Nome e tipo', 'name', 'kind'),
    group('pool', 'Pilha de dados', 'pool'),
    group('neutralize', 'Sucessos para neutralizar', 'neutralize'),
    group('health', 'Saúde', 'health'),
    group('activations', 'Ativações', 'activations'),
    group('notes', 'Anotações', 'notes'),
  ],
  ordem2: [
    group('description', 'Descrição', 'description'),
    group('hp', 'Pontos de vida e armadura', 'hitPoints', 'armor'),
    group('attributes', 'Atributos', 'attributes'),
    group('skills', 'Perícias', 'skills'),
    group('actions', 'Ações', 'actions'),
    group('abilities', 'Habilidades', 'abilities'),
    group('strategy', 'Estratégia', 'strategy'),
  ],
  'cyberpunk-red': [
    group('kind', 'Tipo', 'kind'),
    group('hp', 'Pontos de Vida', 'hp'),
    group('armor', 'Blindagem (SP)', 'spBody', 'spHead'),
    group('stats', 'REF, MOVE, CORPO e Evasão', 'ref', 'move', 'body', 'evasion'),
    group('attacks', 'Ataques', 'attacks'),
    group('skills', 'Perícias', 'skills'),
    group('gear', 'Equipamento e cyberware', 'gear'),
    group('notes', 'Anotações', 'notes'),
  ],
};

/** Vazio nos sistemas sem ficha de criatura liberável por partes. */
export const revealGroupsFor = (systemId: string): RevealGroup[] => GROUPS[systemId] ?? [];

const signed = (value: number) => (value < 0 ? `${value}` : `+${value}`);

/** Números precisam do nome ao lado; textos do bloco já se explicam pelo título do grupo. */
const NUMBER_LABELS: Record<string, string> = {
  initiative: 'Iniciativa',
  manaPoints: 'Mana',
  armor: 'Armadura',
  spBody: 'Corpo',
  spHead: 'Cabeça',
  ref: 'REF',
  move: 'MOVE',
  body: 'CORPO',
  evasion: 'Evasão',
};
const TEXT_LABELS: Record<string, string> = {
  challenge: 'Nível de desafio (ND)',
  damageResistances: 'Resistências',
  damageImmunities: 'Imunidades a dano',
  conditionImmunities: 'Imunidades a condições',
  melee: 'Corpo a corpo',
  ranged: 'À distância',
};

type Value = Record<string, unknown>;
const asObject = (value: unknown): Value =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Value) : {};
const plain = (value: unknown) =>
  typeof value === 'number' || typeof value === 'string' ? String(value) : '—';
const words = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

function attributes(systemId: string, value: Value): string {
  if (systemId === 'dnd5e')
    return ABILITIES.map((key) => `${abilityLabels[key].abbreviation} ${plain(value[key])}`).join(
      ' · ',
    );
  if (systemId === 'tormenta20')
    return T20_ATTRIBUTES.map((key) => {
      const score = value[key];
      return `${t20AttributeLabels[key].abbreviation} ${typeof score === 'number' ? signed(score) : '—'}`;
    }).join(' · ');
  if (systemId === 'ordem2')
    return Object.entries(ordem2AttributeLabels)
      .map(([key, label]) => `${label} d${plain(value[key])}`)
      .join(' · ');
  return ['d6', 'd10', 'd12']
    .filter((die) => typeof value[die] === 'number' && value[die] !== 0)
    .map((die) => `${plain(value[die])}${die}`)
    .join(' + ');
}

/** Um valor da ficha em linhas de texto. Vazio: não há o que mostrar. */
function lines(systemId: string, key: string, value: unknown, setting: Ordem2Setting): string[] {
  if (typeof value === 'number') {
    const label = NUMBER_LABELS[key];
    const text = key === 'initiative' ? signed(value) : String(value);
    return [label ? `${label} ${text}` : text];
  }
  if (typeof value === 'string') {
    const text =
      key === 'size' ? (creatureSizeLabels as Record<string, string>)[value] : value.trim();
    if (!text) return [];
    return [TEXT_LABELS[key] ? `${TEXT_LABELS[key]}: ${text}` : text];
  }
  if (Array.isArray(value))
    return value.flatMap((raw) => {
      const entry = asObject(raw);
      if (typeof entry.key === 'string')
        return [`${ordem2SkillLabel(entry.key, setting)} d${String(entry.die)}`];
      const head = [
        words(entry.name),
        words(entry.cost),
        typeof entry.bonus === 'number' ? signed(entry.bonus) : '',
        words(entry.dice),
        words(entry.damage),
      ].filter(Boolean);
      const text = words(entry.text) || words(entry.description) || words(entry.notes);
      if (!head.length && !text) return [];
      return [[head.join(' · '), text].filter(Boolean).join('. ')];
    });
  const object = asObject(value);
  return Object.keys(object).length ? [attributes(systemId, object)].filter(Boolean) : [];
}

/**
 * A ficha em blocos de texto, só com as chaves presentes em `stats`: para o jogador, elas já vêm
 * filtradas pelo banco, e o que falta simplesmente não aparece.
 */
export function describeStats(
  systemId: string,
  stats: unknown,
  setting: Ordem2Setting = 'moderno',
): { id: string; label: string; lines: string[] }[] {
  const source = asObject(stats);
  return revealGroupsFor(systemId)
    .map(({ id, label, keys }) => ({
      id,
      label,
      lines: keys.flatMap((key) =>
        key in source ? lines(systemId, key, source[key], setting) : [],
      ),
    }))
    .filter((entry) => entry.lines.length > 0);
}
