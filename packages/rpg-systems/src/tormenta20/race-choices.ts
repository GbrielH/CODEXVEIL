/**
 * Escolhas da raça na ficha (Golem desperto, Moreau, Kallyanach): o que está escolhido e o que muda
 * ao trocar. As opções vêm do livro importado; as regras são as mesmas da criação.
 */
import type { AbilityEntryTemplate } from '../types';
import { T20_ATTRIBUTES, t20AttributeLabels, type T20Attribute } from './attributes';
import { plainT20, type T20Content } from './content';
import {
  createT20Draft,
  t20DraftIssues,
  t20PickedRaceChoices,
  t20RaceChoiceGroups,
  t20RaceChoiceOptions,
  t20RaceIgnoresArmorSlow,
  t20RaceModifiers,
  t20RaceOptionAttributeChoice,
  type T20Draft,
} from './creation';
import { computeT20Derived, t20HitPointsAfterConstitution } from './derived';
import { parseT20Sheet, t20Level, t20SizeLabels, type T20Sheet } from './sheet';

export interface T20RaceChoices {
  choices: Record<string, string[]>;
  /** Atributos da opção com bônus à escolha (chassi de Bronze). */
  attributes: T20Attribute[];
}

/** O mínimo de uma habilidade gravada na ficha. */
interface SheetAbility {
  id: string;
  kind: string;
  name: string;
  source: string;
}

export interface T20RaceChoicesPlan {
  sheet: T20Sheet;
  hitPointsMax: number;
  /** Habilidades da ficha que saem (as da opção anterior). */
  removed: string[];
  added: AbilityEntryTemplate[];
  /** O que muda nos números, para a pessoa conferir antes de confirmar. */
  changes: string[];
}

const SACRED_SPELL = (race: string) => `${race} (Fonte de energia: Sagrada)`;

/** Raça da ficha com opções à escolha, se o livro as traz. */
export function t20RaceWithChoices(content: T20Content, sheet: T20Sheet) {
  const race =
    content.races.find((entry) => entry.id === sheet.identity.raceKey) ??
    content.races.find((entry) => plainT20(entry.name) === plainT20(sheet.identity.race));
  return race?.choices.length ? race : undefined;
}

type RaceWithChoices = NonNullable<ReturnType<typeof t20RaceWithChoices>>;

const draftOf = (race: RaceWithChoices, value: T20RaceChoices): T20Draft => ({
  ...createT20Draft(),
  raceId: race.id,
  raceChoices: value.choices,
  raceOptionAttributeChoices: value.attributes,
});

/** Grupos a mostrar (o elemento só aparece com a fonte Elemental) e se a opção pede atributos. */
export function t20RaceChoiceForm(race: RaceWithChoices, value: T20RaceChoices) {
  const draft = draftOf(race, value);
  return {
    groups: t20RaceChoiceGroups(race, draft),
    attributeChoice: t20RaceOptionAttributeChoice(race, draft),
  };
}

/** O que a ficha já tem escolhido. Fichas antigas guardam só o chassi ("Chassi: Ferro"). */
export function t20SheetRaceChoices(sheet: T20Sheet): T20RaceChoices {
  const { raceChoices, raceChoiceAttributes, raceVariant } = sheet.identity;
  if (Object.keys(raceChoices).length > 0)
    return { choices: raceChoices, attributes: raceChoiceAttributes };
  const chassis = /^Chassi: (.+)$/.exec(raceVariant)?.[1];
  return { choices: chassis ? { Chassi: [chassis] } : {}, attributes: [] };
}

/** Troca as escolhas: a ficha nova, o PV máximo e as habilidades que entram e saem. */
export function planT20RaceChoices(
  content: T20Content,
  sheet: T20Sheet,
  abilities: readonly SheetAbility[],
  hitPointsMax: number,
  next: T20RaceChoices,
): T20RaceChoicesPlan | { error: string } {
  const race = t20RaceWithChoices(content, sheet);
  if (!race) return { error: 'O livro desta ficha não traz as opções da raça.' };
  const issue = t20DraftIssues(content, draftOf(race, next)).find((entry) =>
    ['raceChoices', 'raceOptionAttributeChoices'].includes(entry.path),
  );
  if (issue) return { error: issue.message };

  const before = draftOf(race, t20SheetRaceChoices(sheet));
  const after = draftOf(race, next);
  const oldOptions = t20RaceChoiceOptions(race, before);
  const options = t20RaceChoiceOptions(race, after);
  const picked = t20PickedRaceChoices(options);

  const oldMods = t20RaceModifiers(content, before);
  const newMods = t20RaceModifiers(content, after);
  const attributes = Object.fromEntries(
    T20_ATTRIBUTES.map((key) => [key, sheet.attributes[key] + newMods[key] - oldMods[key]]),
  ) as Record<T20Attribute, number>;

  // O valor do livro para cada conjunto de opções. Só o que a troca muda vai para a ficha: ajustes
  // feitos à mão no resto continuam.
  const speedOf = (list: typeof options) => {
    const slowed =
      !sheet.defense.useDexterity && !t20RaceIgnoresArmorSlow([...race.abilities, ...list]);
    return Math.max(
      0,
      (list.find((option) => option.speed)?.speed ?? race.speed) - (slowed ? 3 : 0),
    );
  };
  const sizeOf = (list: typeof options) => list.find((option) => option.size)?.size ?? race.size;
  const source = sheet.identity.race;
  const losesSacred =
    oldOptions.some((option) => option.name === 'Sagrada') &&
    !options.some((option) => option.name === 'Sagrada');
  const nextHitPoints = t20HitPointsAfterConstitution(
    hitPointsMax,
    sheet.attributes.con,
    attributes.con,
    t20Level(sheet),
  );
  const known = losesSacred
    ? sheet.spells.known.filter((spell) => spell.source !== SACRED_SPELL(source))
    : sheet.spells.known;
  // Sem a magia Sagrada, quem não conjura volta a não ter atributo-chave.
  const classAttribute = known.length < sheet.spells.known.length ? null : sheet.spells.attribute;
  const nextSheet = parseT20Sheet({
    ...sheet,
    identity: {
      ...sheet.identity,
      raceVariant: picked.Chassi ? `Chassi: ${picked.Chassi[0]}` : sheet.identity.raceVariant,
      raceChoices: picked,
      raceChoiceAttributes: options.some((option) => option.attributeChoice) ? next.attributes : [],
      speed: speedOf(options) === speedOf(oldOptions) ? sheet.identity.speed : speedOf(options),
      size: sizeOf(options) === sizeOf(oldOptions) ? sheet.identity.size : sizeOf(options),
    },
    attributes,
    hitPoints: {
      ...sheet.hitPoints,
      max: t20HitPointsAfterConstitution(
        sheet.hitPoints.max,
        sheet.attributes.con,
        attributes.con,
        t20Level(sheet),
      ),
    },
    spells: {
      ...sheet.spells,
      known,
      attribute: known.length ? sheet.spells.attribute : classAttribute,
    },
  });

  // Habilidades "Grupo: Opção": entram as que faltam e saem as que não valem mais. Repetir a mesma
  // escolha conserta uma gravação interrompida, sem somar de novo.
  const groups = [...race.choices.map((group) => group.name), 'Elemento da fonte'];
  const wanted = options.map((option) => `${option.group}: ${option.name}`);
  const choiceAbilities = abilities.filter(
    (ability) =>
      ability.kind === 'species_trait' &&
      groups.some((group) => ability.name.startsWith(`${group}: `)),
  );
  const removed = [
    ...choiceAbilities.filter((ability) => !wanted.includes(ability.name)),
    ...(losesSacred
      ? abilities.filter(
          (ability) => ability.kind === 'spell' && ability.source === SACRED_SPELL(source),
        )
      : []),
  ].map((ability) => ability.id);
  const added = options
    .filter(
      (option) =>
        !choiceAbilities.some((ability) => ability.name === `${option.group}: ${option.name}`),
    )
    .map((option) => ({
      kind: 'species_trait' as const,
      name: `${option.group}: ${option.name}`,
      source,
      description: option.text,
      data: {},
      sortOrder: 0,
    }));

  const oldDerived = computeT20Derived(sheet);
  const newDerived = computeT20Derived(nextSheet);
  const meters = (value: number) => `${String(value).replace('.', ',')} m`;
  const change = (label: string, from: string | number, to: string | number) =>
    from === to ? [] : [`${label}: ${from} → ${to}`];
  return {
    sheet: nextSheet,
    hitPointsMax: nextHitPoints,
    removed,
    added,
    changes: [
      ...T20_ATTRIBUTES.flatMap((key) =>
        change(t20AttributeLabels[key].name, sheet.attributes[key], attributes[key]),
      ),
      ...change('Defesa', oldDerived.defense, newDerived.defense),
      ...change('Deslocamento', meters(oldDerived.speed), meters(newDerived.speed)),
      ...change(
        'Tamanho',
        t20SizeLabels[sheet.identity.size],
        t20SizeLabels[nextSheet.identity.size],
      ),
      ...change('PV máximos', hitPointsMax, nextHitPoints),
    ],
  };
}
