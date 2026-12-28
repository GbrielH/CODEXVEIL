import { getSystem, type SystemId } from '@codexveil/rpg-systems';
import {
  ASSIM_APTITUDE_HELP,
  INSTINCTS,
  KNOWLEDGES,
  PRACTICES,
  aptitudeLabels,
} from '@codexveil/rpg-systems/assimilacao';
import { CP_SKILLS, cpSkillHelp } from '@codexveil/rpg-systems/cyberpunk-red';
import {
  ARMOR_COST_GP,
  SKILLS,
  SRD_ARMOR,
  SRD_BACKGROUNDS,
  SRD_CLASSES,
  SRD_FEATS,
  SRD_INVOCATIONS,
  SRD_ITEMS,
  SRD_LANGUAGES,
  SRD_METAMAGIC,
  SRD_SPECIES,
  SRD_SPELLS,
  SRD_WEAPONS,
  WEAPON_COST_GP,
  describeSrdMagicItem,
  describeSrdMonster,
  loadSrdMagicItems,
  loadSrdMonsters,
  loadSrdSpellTexts,
  skillDefinitions,
  spellNamePt,
  srdSlug,
} from '@codexveil/rpg-systems/dnd5e';
import {
  ORDEM2_FUMBLE_TABLE,
  ORDEM2_INJURY_TABLE,
  ORDEM2_TRAUMA_TABLE,
} from '@codexveil/rpg-systems/ordem2';
import {
  SDS_ABILITIES,
  SDS_CREDIT,
  SDS_MANEUVERS,
  SDS_SHOP,
  SDS_WEAPONS,
} from '@codexveil/rpg-systems/som-das-seis';
import { T20_SKILLS, T20_SKILL_IDS, t20SkillSummaries } from '@codexveil/rpg-systems/tormenta20';
import {
  TRIANGLE_QUALITIES,
  triangleQualityHelp,
  triangleQualityLabels,
} from '@codexveil/rpg-systems/triangle-agency';

export interface CatalogEntry {
  key: string;
  kind: string;
  name: string;
  source: string;
  data: unknown;
  description?: string;
  bookKey?: string;
  entryKey?: string;
  bookId?: string;
}

type AcceptKind = (kind: string) => boolean;

/** Conteúdo do aplicativo, sem ativar os livros de outra ficha. */
export async function systemCatalog(systemId: SystemId, accepts: AcceptKind) {
  const entries: CatalogEntry[] = [];
  const system = getSystem(systemId);
  const add = (
    kind: string,
    key: string,
    name: string,
    data: unknown,
    description = '',
    source = 'Codexveil',
  ) => {
    if (!accepts(kind)) return;
    entries.push({ kind, key: `base:${kind}:${key}`, name, data, description, source });
  };

  for (const condition of system.conditions) {
    add('condition', condition.key, condition.label, condition, condition.summary);
  }

  if (systemId === 'tormenta20') {
    for (const key of T20_SKILL_IDS) {
      add('skill', key, T20_SKILLS[key].label, T20_SKILLS[key], t20SkillSummaries[key]);
    }
  }

  if (systemId === 'cyberpunk-red') {
    for (const skill of CP_SKILLS) {
      add('skill', skill.key, skill.label, skill, cpSkillHelp[skill.key] ?? '');
    }
  }

  if (systemId === 'assimilacao') {
    for (const key of [...INSTINCTS, ...KNOWLEDGES, ...PRACTICES]) {
      add('aptitude', key, aptitudeLabels[key], { key }, ASSIM_APTITUDE_HELP[key]);
    }
  }

  if (systemId === 'triangle-agency') {
    for (const key of TRIANGLE_QUALITIES) {
      add('quality', key, triangleQualityLabels[key], { key }, triangleQualityHelp[key]);
    }
  }

  if (systemId === 'ordem2') {
    for (const [kind, rows] of [
      ['fumble', ORDEM2_FUMBLE_TABLE],
      ['injury', ORDEM2_INJURY_TABLE],
      ['trauma', ORDEM2_TRAUMA_TABLE],
    ] as const) {
      for (const row of rows) add(kind, row.key, row.label, row, row.text);
    }
  }

  if (systemId === 'som-das-seis') {
    for (const ability of SDS_ABILITIES) {
      add('ability', ability.key, ability.name, ability, ability.text, SDS_CREDIT);
    }
    for (const maneuver of SDS_MANEUVERS) {
      add('maneuver', maneuver.key, maneuver.name, maneuver, maneuver.text, SDS_CREDIT);
    }
    for (const weapon of SDS_WEAPONS) {
      add('weapon', weapon.key, weapon.name, weapon, weapon.damage, SDS_CREDIT);
    }
    for (const [index, item] of SDS_SHOP.entries()) {
      add('equipment', `${index}-${srdSlug(item.name)}`, item.name, item, item.effect, SDS_CREDIT);
    }
  }

  if (systemId !== 'dnd5e') return entries;

  const srd = (kind: string, key: string, name: string, data: unknown, description = '') =>
    add(kind, key, name, data, description, 'D&D 5e · SRD 5.2.1');

  for (const key of SKILLS) {
    const skill = skillDefinitions[key];
    srd('skill', key, skill.label, skill);
  }
  for (const klass of Object.values(SRD_CLASSES)) {
    srd('class', klass.id, klass.name, klass, klass.summary);
    const sub = klass.subclass;
    if (sub.id) {
      srd(
        'subclass',
        `${klass.id}-${sub.id}`,
        sub.name,
        { ...sub, classId: klass.id },
        sub.description,
      );
    }
    for (const [index, feature] of klass.features.entries()) {
      srd('feature', `${klass.id}-${index}-${srdSlug(feature.name)}`, feature.name, {
        ...feature,
        classId: klass.id,
      });
    }
  }
  for (const item of SRD_SPECIES) srd('species', item.id, item.name, item, item.summary);
  for (const item of SRD_BACKGROUNDS) srd('background', item.id, item.name, item, item.summary);
  for (const item of SRD_FEATS) srd('feat', item.id, item.name, item, item.description);
  for (const item of SRD_LANGUAGES) srd('language', item.id, item.name, item);
  for (const item of SRD_INVOCATIONS) {
    srd('class_option', `invocation-${item.id}`, item.name, { ...item, classId: 'warlock' });
  }
  for (const item of SRD_METAMAGIC) {
    srd('class_option', `metamagic-${item.id}`, item.name, { ...item, classId: 'sorcerer' });
  }
  for (const item of Object.values(SRD_WEAPONS)) {
    srd('weapon', item.id, item.name, { ...item, cost: WEAPON_COST_GP[item.id] }, item.damage);
  }
  for (const item of Object.values(SRD_ARMOR)) {
    srd('armor', item.id, item.name, { ...item, cost: ARMOR_COST_GP[item.id] });
  }
  for (const item of Object.values(SRD_ITEMS)) {
    srd('equipment', item.id, item.name, item, item.description);
  }

  // As descrições extensas só são carregadas para os tipos pedidos.
  if (accepts('spell')) {
    const texts = await loadSrdSpellTexts();
    for (const spell of SRD_SPELLS) {
      srd(
        'spell',
        srdSlug(spell.name),
        spellNamePt(spell.name),
        spell,
        texts[spell.name]?.join('\n\n') ?? '',
      );
    }
  }
  if (accepts('magic_item')) {
    for (const item of await loadSrdMagicItems()) {
      srd(
        'magic_item',
        srdSlug(item.name),
        item.namePt || item.name,
        item,
        describeSrdMagicItem(item),
      );
    }
  }
  if (accepts('monster')) {
    for (const monster of await loadSrdMonsters()) {
      srd(
        'monster',
        srdSlug(monster.name),
        monster.namePt || monster.name,
        monster,
        describeSrdMonster(monster),
      );
    }
  }
  return entries;
}
