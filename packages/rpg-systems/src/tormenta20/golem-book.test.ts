/**
 * Golem desperto lido de livros como os que estão importados: sem as opções estruturadas, só com o
 * texto. Os textos são inventados; só os nomes das regras e a forma seguem o livro.
 */
import { describe, expect, it } from 'vitest';
import { readBookPack, writeBookPack } from '../book-reader';
import { buildT20Content, type T20Content } from './content';
import { buildT20Character, createT20Draft, t20DraftIssues, type T20Draft } from './creation';
import { computeT20Derived } from './derived';
import { applyT20Grant, listT20Grants } from './grants';
import {
  planT20RaceChoices,
  t20ChassisRace,
  t20RaceChoiceForm,
  t20SheetRaceChoices,
} from './race-choices';
import { parseT20Sheet } from './sheet';

const CHASSIS = `Introdução do chassi.
- Barro. Constituição +2. Frase inventada.
- Bronze. +1 em dois atributos. Frase inventada.
- Carne. Constituição +2, Força +1, Carisma –1. Seu deslocamento é 6m, mas não é reduzido por uso de armadura.
- Ferro. Força +1 e Constituição +1. Seu deslocamento é 6m, mas não é reduzido por uso de armadura.`;
const SOURCE = `Introdução da fonte.
- Elemental. Frase inventada.
- Sagrada. Frase inventada.
- Vapor. Frase inventada.`;
const SIZE = `Introdução do tamanho.
- Pequeno. Destreza +1.
- Médio. Sem ajustes.
- Grande. Destreza –1.`;
/** A mesma regra como na seção do livro: linhas quebradas, quadro lateral e título colado. */
const SECTION = `Abertura inventada (cumulativo com Chassi

e Tamanho).

Chassi. Introdução do chassi.

- Barro. Constituição +2. Frase inventada.

- Bronze. +1 em dois atributos. Frase quebrada ao

meio.

Quadro Lateral Inventado

Este texto do quadro não é do Bronze.

- Carne. Constituição +2, Força +1, Carisma –1.

Seu deslo-

camento é 6m, mas não é reduzido por uso de armadura.

- Ferro. Força +1 e Constituição

+1. Seu deslocamento é 6m, mas não é reduzido por uso de armadura.

Criatura Artificial. Frase inventada.

Fonte de energia. Introdução da fonte.

- Elemental. Frase inventada.

- Sagrada. Frase inventada.

- Vapor. Frase inventada (fim do item). Propósito de Criação. Frase inventada.

Tamanho. Introdução do tamanho.

- Pequeno. Destreza +1.

- Médio. Sem ajustes.

- Grande. Destreza –1.

Longevidade. Inventada.`;

function bookWith(abilities: { name: string; text: string }[], body = 'Sem regra.') {
  return readBookPack({
    format: 'codexveil.tormenta20.book',
    version: 1,
    book: { id: 'livro', name: 'Livro', category: 'core', edition: 'Teste', origin: '' },
    entries: [
      { kind: 'section', key: 'golens', name: 'Golens', data: { body } },
      {
        kind: 'species',
        key: 'golem-desperto',
        name: 'Golem desperto',
        data: {
          attributes: { for: 1, car: -1 },
          abilities: [...abilities, { name: 'Propósito de Criação', text: 'Inventado.' }],
        },
      },
      { kind: 'species', key: 'outra', name: 'Outra raça', data: {} },
      { kind: 'feat', key: 'poder', name: 'Poder', data: { group: 'combate', text: 'Inventado.' } },
      ...(['divina', 'arcana'] as const).map((type) => ({
        kind: 'spell',
        key: `magia-${type}`,
        name: `Magia ${type}`,
        data: { circle: 1, type, school: 'Evocação', text: 'Inventada.' },
      })),
    ],
  }).pack;
}
/** Opções só no texto da habilidade (arquivo gerado antes de o campo existir). */
const inAbilities = bookWith([
  { name: 'Chassi', text: CHASSIS },
  { name: 'Fonte de energia', text: SOURCE },
  { name: 'Tamanho', text: SIZE },
]);
/** Opções perdidas na importação; a regra só existe na seção. */
const inSection = bookWith(
  [
    { name: 'Chassi', text: 'Introdução do chassi.' },
    { name: 'Fonte de energia', text: 'Introdução da fonte.' },
    { name: 'Tamanho', text: 'Introdução do tamanho.' },
  ],
  SECTION,
);
const contentOf = (pack: typeof inSection): T20Content =>
  buildT20Content([{ book: pack.book, entries: pack.entries }]);
const content = contentOf(inSection);
const golem = content.races.find((race) => race.name === 'Golem desperto')!;
const draft = (choices: Record<string, string[]>, patch: Partial<T20Draft> = {}): T20Draft => ({
  ...createT20Draft(),
  raceId: golem.id,
  raceChoices: choices,
  racePurposePower: content.powers[0]!.id,
  ...patch,
});
const raceIssues = (d: T20Draft) =>
  t20DraftIssues(content, d)
    .filter((issue) => issue.step === 'raca')
    .map((issue) => issue.message);

describe('Golem desperto em livros sem as opções estruturadas', () => {
  it.each([
    ['no texto da habilidade', inAbilities],
    ['só na seção do livro', inSection],
  ])('lê chassi, fonte e tamanho: %s', (_label, pack) => {
    const race = contentOf(pack).races.find((entry) => entry.name === 'Golem desperto')!;
    expect(race.choices.map((group) => [group.name, group.options.map((o) => o.name)])).toEqual([
      ['Chassi', ['Barro', 'Bronze', 'Carne', 'Ferro']],
      ['Fonte de energia', ['Elemental', 'Sagrada', 'Vapor']],
      ['Tamanho', ['Pequeno', 'Médio', 'Grande']],
    ]);
    const [chassis, , size] = race.choices;
    expect(chassis!.options).toMatchObject([
      { attributes: { con: 2 } },
      { attributeChoice: { count: 2, value: 1 } },
      { attributes: { con: 2, for: 1, car: -1 }, speed: 6 },
      { attributes: { for: 1, con: 1 }, speed: 6 },
    ]);
    expect(size!.options.map((option) => [option.attributes, option.size])).toEqual([
      [{ des: 1 }, 'pequeno'],
      [{}, 'medio'],
      [{ des: -1 }, 'grande'],
    ]);
    expect(race.speed).toBe(9);
    expect(race.abilities[0]!.text).toBe('Introdução do chassi.');
  });

  it('o quadro lateral e a habilidade seguinte não entram no texto da opção', () => {
    const texts = golem.choices.flatMap((group) => group.options.map((option) => option.text));
    expect(texts.join(' ')).not.toMatch(/quadro|Propósito/i);
    expect(texts).toContain('Bronze. +1 em dois atributos. Frase quebrada ao meio.');
    expect(texts).toContain('Vapor. Frase inventada (fim do item).');
  });

  it('reler o livro já corrigido não muda nada', () => {
    expect(readBookPack(writeBookPack(inSection)).pack.entries).toEqual(inSection.entries);
  });

  it('a lista incompleta não vira escolha pela metade', () => {
    const race = contentOf(bookWith([{ name: 'Chassi', text: CHASSIS }])).races[0]!;
    expect(race.choices).toEqual([]);
  });
});

describe('Golem desperto na criação, com o livro lido do texto', () => {
  it('pede chassi, fonte e tamanho, e bloqueia a combinação proibida', () => {
    expect(raceIssues(draft({}))).toEqual([
      'Escolha: Chassi.',
      'Escolha: Fonte de energia.',
      'Escolha: Tamanho.',
    ]);
    const choices = { Chassi: ['Carne'], 'Fonte de energia': ['Vapor'], Tamanho: ['Médio'] };
    expect(raceIssues(draft(choices))).toEqual([
      'O chassi de Carne não pode usar a fonte de energia Vapor.',
    ]);
    expect(raceIssues(draft({ ...choices, 'Fonte de energia': ['Sagrada'] }))).toEqual([]);
  });

  it('a ficha nasce com as escolhas e os bônus do chassi', () => {
    const built = buildT20Character(
      content,
      draft({ Chassi: ['Ferro'], 'Fonte de energia': ['Vapor'], Tamanho: ['Médio'] }),
    );
    const derived = computeT20Derived(built.sheet);
    expect(built.sheet.identity.raceChoices).toEqual({
      Chassi: ['Ferro'],
      'Fonte de energia': ['Vapor'],
      Tamanho: ['Médio'],
    });
    expect(derived.defense).toBe(12);
    expect(derived.speed).toBe(6);
    expect(built.sheet.attributes).toMatchObject({ for: 2, con: 1, car: -1 });
  });
});

describe('Golem desperto na ficha', () => {
  /** A ficha do teste ao vivo: criada sem nenhuma escolha. */
  const plain = parseT20Sheet({
    identity: {
      race: 'Golem desperto',
      raceKey: golem.id,
      classes: [{ key: 'x', name: 'Guerreiro', level: 2 }],
    },
    attributes: { for: 1, car: -1 },
    hitPoints: { max: 25 },
  });
  const choose = (
    sheet: typeof plain,
    choices: Record<string, string[]>,
    hitPoints = 25,
    abilities: Parameters<typeof planT20RaceChoices>[2] = [],
    attributes: ('des' | 'sab')[] = [],
  ) => planT20RaceChoices(content, sheet, abilities, hitPoints, { choices, attributes });
  const ok = (plan: ReturnType<typeof choose>) => {
    if ('error' in plan) throw new Error(plan.error);
    return plan;
  };
  const IRON = { Chassi: ['Ferro'], 'Fonte de energia': ['Vapor'], Tamanho: ['Médio'] };

  it('escolher pela primeira vez soma os bônus e cria as habilidades', () => {
    const plan = ok(choose(plain, IRON));
    expect(plan.sheet.attributes).toMatchObject({ for: 2, con: 1, car: -1 });
    expect(plan.hitPointsMax).toBe(27);
    expect(computeT20Derived(plan.sheet)).toMatchObject({ defense: 12, speed: 6 });
    expect(plan.changes).toEqual([
      'Força: 1 → 2',
      'Constituição: 0 → 1',
      'Defesa: 10 → 12',
      'Deslocamento: 9 m → 6 m',
      'PV máximos: 25 → 27',
    ]);
    expect(plan.added.map((ability) => ability.name)).toEqual([
      'Chassi: Ferro',
      'Fonte de energia: Vapor',
      'Tamanho: Médio',
    ]);
  });

  it('trocar devolve os bônus do chassi anterior; repetir a escolha não soma de novo', () => {
    const iron = ok(choose(plain, IRON));
    const abilities = iron.added.map((ability, index) => ({ id: String(index), ...ability }));
    const again = ok(choose(iron.sheet, IRON, 27, abilities));
    expect(again).toMatchObject({ changes: [], removed: [], added: [], sheet: iron.sheet });
    // Gravação interrompida antes das habilidades: confirmar de novo só completa o que falta.
    expect(ok(choose(iron.sheet, IRON, 27, abilities.slice(0, 1)))).toMatchObject({
      changes: [],
      added: [{ name: 'Fonte de energia: Vapor' }, { name: 'Tamanho: Médio' }],
    });

    const clay = ok(choose(iron.sheet, { ...IRON, Chassi: ['Barro'] }, 27, abilities));
    expect(clay.sheet.attributes).toMatchObject({ for: 1, con: 2 });
    expect(clay.hitPointsMax).toBe(29);
    expect(computeT20Derived(clay.sheet)).toMatchObject({ defense: 10, speed: 9 });
    expect(clay.removed).toEqual(['0']);
    expect(clay.added.map((ability) => ability.name)).toEqual(['Chassi: Barro']);
  });

  it('recusa a combinação proibida e a escolha incompleta', () => {
    expect(choose(plain, { ...IRON, Chassi: ['Carne'] })).toEqual({
      error: 'O chassi de Carne não pode usar a fonte de energia Vapor.',
    });
    expect(choose(plain, { Chassi: ['Ferro'] })).toEqual({ error: 'Escolha: Fonte de energia.' });
  });

  it('Bronze pede dois atributos e guarda quais foram', () => {
    const bronze = { ...IRON, Chassi: ['Bronze'] };
    expect(choose(plain, bronze)).toHaveProperty('error');
    const plan = ok(choose(plain, bronze, 25, [], ['des', 'sab']));
    expect(plan.sheet.attributes).toMatchObject({ des: 1, sab: 1 });
    expect(ok(choose(plan.sheet, IRON)).sheet.attributes).toMatchObject({ des: 0, sab: 0, con: 1 });
  });

  it('a fonte Elemental mostra o elemento', () => {
    const race = t20ChassisRace(content, plain)!;
    const groups = (source: string) =>
      t20RaceChoiceForm(race, {
        choices: { 'Fonte de energia': [source] },
        attributes: [],
      }).groups.map((group) => group.name);
    expect(groups('Elemental')).toContain('Elemento da fonte');
    expect(groups('Vapor')).not.toContain('Elemento da fonte');
  });

  it('a fonte Sagrada dá uma magia divina de 1º círculo com Sabedoria; trocar a fonte a retira', () => {
    const sacred = ok(choose(plain, { ...IRON, 'Fonte de energia': ['Sagrada'] }));
    const spells = (sheet: typeof plain) =>
      listT20Grants(content, sheet).filter((grant) => grant.kind === 'spell');
    expect(spells(ok(choose(plain, IRON)).sheet)).toEqual([]);
    const [grant] = spells(sacred.sheet);
    expect(grant!.options.map((option) => option.name)).toEqual(['Magia divina']);
    const applied = applyT20Grant(sacred.sheet, grant!, [grant!.options[0]!.id]);
    if ('error' in applied) throw new Error(applied.error);
    expect(applied.sheet.spells.attribute).toBe('sab');
    expect(spells(applied.sheet)).toEqual([]);

    const abilities = applied.abilities.map((ability) => ({ id: 'magia', ...ability }));
    const steam = ok(choose(applied.sheet, IRON, 27, abilities));
    expect(steam.removed).toEqual(['magia']);
    expect(steam.sheet.spells).toMatchObject({ known: [], attribute: null });
  });

  it('a ficha que só guardou o chassi continua reconhecida', () => {
    const old = parseT20Sheet({ identity: { raceVariant: 'Chassi: Ferro' } });
    expect(t20SheetRaceChoices(old).choices).toEqual({ Chassi: ['Ferro'] });
  });
});
