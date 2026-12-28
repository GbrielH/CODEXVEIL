/**
 * Características derivadas do Tormenta20: perícias, Defesa, iniciativa, CD de magias, limite de
 * PM e carga. Valor de perícia = metade do nível + atributo-chave + treinamento (+2/+4/+6) +
 * bônus; Defesa = 10 + Destreza (ou o
 * atributo que um poder põe no lugar) + armadura + escudo + outros.
 */
import {
  sumT20Bonuses,
  t20AutomaticBonuses,
  type T20AutomaticBonus,
  type T20BonusEffect,
} from './bonuses';
import { T20_ATTRIBUTES, t20AttributeLabels, type T20Attribute } from './attributes';
import { t20DefenseAttribute } from './defense-attribute';
import { t20ConditionEffects } from './conditions';
import { t20ManaLimit, t20Tier, type T20Tier } from './progression';
import { T20_SKILLS, T20_SKILL_IDS, t20TrainingBonus, type T20Skill } from './skills';
import { t20Level, type T20Sheet } from './sheet';

export interface T20SkillValue {
  skill: T20Skill;
  label: string;
  attribute: T20Attribute;
  trained: boolean;
  /** Pode ser usada (perícias "apenas treinadas" exigem treino). */
  usable: boolean;
  total: number;
  /** De onde vem cada pedaço do total (somados, dão o `total`), para mostrar ao jogador. */
  parts: { label: string; value: number }[];
}

export interface T20Derived {
  level: number;
  halfLevel: number;
  trainingBonus: number;
  tier: T20Tier;
  attributes: Record<T20Attribute, number>;
  skills: Record<T20Skill, T20SkillValue>;
  defense: number;
  /** De onde vem a Defesa ("Brunea +5", "Escamas Dracônicas +2"…), para mostrar ao jogador. */
  defenseParts: string[];
  initiative: number;
  hitPointsMax: number;
  manaPointsMax: number;
  manaLimit: number;
  /** CD para resistir às magias e habilidades do personagem. */
  spellDc: number | null;
  /** Espaços de carga: 10 + 2 por ponto de Força positivo (ou –1 por ponto negativo). */
  carryCapacity: number;
  /** Deslocamento em metros, já com as condições. */
  speed: number;
  /** Bônus que valem sempre (raça, classe, poderes), já somados acima; com a origem de cada um. */
  automaticBonuses: T20AutomaticBonus[];
  /** PV e PM máximos a mais dados por habilidades (a ficha soma às trilhas de PV/PM). */
  abilityHitPoints: number;
  abilityManaPoints: number;
}

const PHYSICAL: readonly T20Attribute[] = ['for', 'des', 'con'];

/**
 * `situational`: bônus de situação ligados pelo jogador (somam como os automáticos; as notas de
 * ataque e dano ficam só como lembrete).
 */
export function computeT20Derived(
  sheet: T20Sheet,
  conditions: readonly string[] = [],
  situational: readonly T20BonusEffect[] = [],
): T20Derived {
  const level = t20Level(sheet);
  const halfLevel = Math.floor(level / 2);
  const trainingBonus = t20TrainingBonus(level);
  const effects = t20ConditionEffects(conditions);
  const attributes = Object.fromEntries(
    T20_ATTRIBUTES.map((key) => [key, sheet.attributes[key]]),
  ) as Record<T20Attribute, number>;
  const trained = new Set(sheet.skills.trained);
  const automaticBonuses = t20AutomaticBonuses(sheet, attributes, conditions);
  const automatic = sumT20Bonuses([
    ...automaticBonuses,
    ...situational.map((effect) => ({ source: '', effect })),
  ]);

  const skills = Object.fromEntries(
    T20_SKILL_IDS.map((skill) => {
      const definition = T20_SKILLS[skill];
      const isTrained = trained.has(skill);
      const parts = [
        { label: 'Metade do nível', value: halfLevel },
        {
          label: t20AttributeLabels[definition.attribute].name,
          value: attributes[definition.attribute],
        },
        { label: 'Treinamento', value: isTrained ? trainingBonus : 0 },
        ...automaticBonuses.map((bonus) => ({
          label: bonus.source,
          value: bonus.effect.skills?.[skill] ?? 0,
        })),
        ...situational.map((effect) => ({
          label: 'Bônus de situação ligado',
          value: effect.skills?.[skill] ?? 0,
        })),
        { label: 'Bônus anotado na ficha', value: sheet.skills.bonuses[skill] ?? 0 },
        {
          label: 'Penalidade de armadura',
          value: definition.armorPenalty
            ? sheet.defense.armorPenalty + effects.armorPenalty + automatic.armorPenalty
            : 0,
        },
        {
          label: 'Condições',
          value:
            effects.skills +
            (PHYSICAL.includes(definition.attribute) ? effects.physical : effects.mental) +
            (skill === 'reflexos' ? effects.reflexes : 0) +
            (skill === 'percepcao' ? effects.perception : 0) +
            (skill === 'iniciativa' ? effects.initiative : 0),
        },
      ].filter((part, index) => index < 2 || part.value !== 0);
      return [
        skill,
        {
          skill,
          label: definition.label,
          attribute: definition.attribute,
          trained: isTrained,
          usable: isTrained || !definition.trainedOnly,
          total: parts.reduce((sum, part) => sum + part.value, 0),
          parts,
        },
      ];
    }),
  ) as Record<T20Skill, T20SkillValue>;

  // Destreza, ou o atributo que um poder põe no lugar dela; com armadura pesada, nenhum.
  const defenseAttribute = t20DefenseAttribute(sheet, attributes);
  const defense =
    10 +
    defenseAttribute.value +
    sheet.defense.armor +
    sheet.defense.shield +
    sheet.defense.other +
    automatic.defense +
    effects.defense;
  const signed = (value: number) => (value < 0 ? `${value}` : `+${value}`);
  const defenseParts = [
    'Base 10',
    defenseAttribute.label,
    sheet.defense.armor ? `Armadura ${signed(sheet.defense.armor)}` : '',
    sheet.defense.shield ? `Escudo ${signed(sheet.defense.shield)}` : '',
    sheet.defense.other ? `Outros ${signed(sheet.defense.other)}` : '',
    ...automaticBonuses
      .filter((bonus) => bonus.effect.defense)
      .map((bonus) => `${bonus.source} ${signed(bonus.effect.defense!)}`),
    ...situational
      .filter((effect) => effect.defense)
      .map((effect) => `Situação ${signed(effect.defense!)}`),
    effects.defense ? `Condições ${signed(effects.defense)}` : '',
  ].filter(Boolean);
  const spellAttribute = sheet.spells.attribute;
  const speed =
    effects.speed === 'zero'
      ? 0
      : effects.speed === 'half'
        ? Math.floor((sheet.identity.speed + automatic.speed) / 2 / 1.5) * 1.5
        : sheet.identity.speed + automatic.speed;

  return {
    level,
    halfLevel,
    trainingBonus,
    tier: t20Tier(level),
    attributes,
    skills,
    defense,
    defenseParts,
    initiative: skills.iniciativa.total,
    hitPointsMax: sheet.hitPoints.max,
    manaPointsMax: sheet.manaPoints.max,
    manaLimit: t20ManaLimit(level),
    spellDc: spellAttribute ? 10 + halfLevel + attributes[spellAttribute] : null,
    carryCapacity: Math.max(1, 10 + (attributes.for >= 0 ? 2 * attributes.for : attributes.for)),
    speed,
    automaticBonuses,
    abilityHitPoints: automatic.hitPoints,
    abilityManaPoints: automatic.manaPoints,
  };
}

/** PV máximos: PV iniciais da classe + Con no 1º nível, e PV por nível + Con (mínimo 1) depois. */
export function t20HitPointsFor(
  classes: readonly { pvInitial: number; pvPerLevel: number; level: number; first?: boolean }[],
  constitution: number,
  extra = 0,
): number {
  let total = 0;
  let counted = 0;
  for (const entry of classes) {
    for (let level = 1; level <= entry.level; level += 1) {
      const firstOfCharacter = counted === 0 && (entry.first ?? true);
      total += firstOfCharacter
        ? entry.pvInitial + constitution
        : Math.max(1, entry.pvPerLevel + constitution);
      counted += 1;
    }
  }
  return Math.max(1, total + extra);
}

/**
 * PV máximos depois de mudar a Constituição: o modificador entra em cada nível (no 1º, com os PV
 * iniciais; nos outros, com os PV por nível), então a diferença vale vezes o nível. Usado ao
 * editar os atributos na ficha, para o PV acompanhar a CON como na criação e na subida.
 */
export function t20HitPointsAfterConstitution(
  currentMax: number,
  oldConstitution: number,
  newConstitution: number,
  level: number,
): number {
  return Math.max(1, currentMax + (newConstitution - oldConstitution) * Math.max(1, level));
}

/** PM máximos: soma dos PM por nível de cada classe. */
export function t20ManaPointsFor(
  classes: readonly { pmPerLevel: number; level: number }[],
  extra = 0,
): number {
  return Math.max(
    0,
    classes.reduce((sum, entry) => sum + entry.pmPerLevel * entry.level, 0) + extra,
  );
}
