import type { CharacterAbility, CharacterItem } from '@codexveil/database';
import { parseT20Sheet } from '@codexveil/rpg-systems/tormenta20';
import { describe, expect, it } from 'vitest';
import {
  calculatedNumbers,
  contentsForTomo,
  sheetForTomo,
  splitAbilities,
} from './character-contents';

const ability = (name: string, kind: CharacterAbility['kind'], data = {}): CharacterAbility => ({
  id: name,
  kind,
  name,
  source: 'Bardo 1º nível',
  description: `Texto de ${name}.`,
  data,
  resourceId: null,
  sortOrder: 0,
});

const item = (name: string, extra: Partial<CharacterItem> = {}): CharacterItem => ({
  id: name,
  name,
  category: 'gear',
  quantity: 1,
  weight: null,
  description: '',
  notes: '',
  isEquipped: false,
  sortOrder: 0,
  ...extra,
});

const sheet = parseT20Sheet({
  identity: {
    classes: [{ key: 'bardo', name: 'Bardo', level: 3 }],
    history: 'Era uma vez. '.repeat(600),
  },
  attributes: { for: 0, des: 2, con: 1, int: 1, sab: 0, car: 4 },
  skills: { trained: ['diplomacia'], bonuses: { diplomacia: 3 }, crafts: [] },
});
const abilities = [
  ability('Inspiração', 'class_feature'),
  ability('Sono', 'spell', { circle: 1, cost: 1 }),
];

describe('o que a tela mostra também vai para a API e para o Tomo', () => {
  it('separa magias das outras habilidades', () => {
    const split = splitAbilities(abilities);
    expect(split.abilities.map((entry) => entry.name)).toEqual(['Inspiração']);
    expect(split.spells.map((entry) => entry.name)).toEqual(['Sono']);
  });

  it('os números saem dos atributos gravados, com a origem de cada bônus', () => {
    const numbers = calculatedNumbers('tormenta20', sheet, [], [])!;
    expect(numbers.attributes).toEqual(sheet.attributes);
    const diplomacy = numbers.skills.find((skill) => skill.skill === 'diplomacia')!;
    expect(diplomacy.total).toBe(1 + 4 + 2 + 3);
    expect(diplomacy.parts).toContainEqual({ label: 'Bônus anotado na ficha', value: 3 });
    expect(calculatedNumbers('dnd5e', {}, [], [])).toBeNull();
  });

  it('Tormenta 20: Couraceiro e o monstro conjurado saem da mesma conta da tela', () => {
    const inventor = parseT20Sheet({
      identity: { classes: [{ name: 'Inventor', level: 4 }] },
      attributes: { des: 1, int: 5 },
      powers: [{ name: 'Couraceiro' }],
    });
    const items = [
      item('Armadura de couro', {
        category: 'armor',
        description: 'Defesa +2, penalidade 0',
        isEquipped: true,
      }),
    ];
    const entries = [ability('Conjurar Monstro', 'class_feature')];
    expect(calculatedNumbers('tormenta20', inventor, items, [], entries)).toMatchObject({
      defense: 17,
      conjuredMonster: { defense: 17 },
      armorProficiencies: ['leves', 'pesadas', 'escudos'],
    });
    expect(calculatedNumbers('tormenta20', inventor, items, [])).not.toHaveProperty(
      'conjuredMonster',
    );
    const lines = contentsForTomo('tormenta20', inventor, items, entries, []).join('\n');
    expect(lines).toContain('Defesa 17 (Base 10, Inteligência +5');
    expect(lines).toContain('Monstro do Conjurar Monstro: Defesa 17');
  });

  it('história longa não tira os atributos do que o Tomo lê', () => {
    const text = sheetForTomo({ identity: sheet.identity, attributes: sheet.attributes });
    expect(text.length).toBeLessThan(2000);
    expect(JSON.parse(text)).toMatchObject({ attributes: { car: 4, for: 0 } });
  });

  it('o Tomo recebe itens, habilidades, magias e perícias', () => {
    const text = contentsForTomo(
      'tormenta20',
      sheet,
      [item('Alaúde', { isEquipped: true, notes: 'Presente do mestre' })],
      abilities,
      [],
    ).join('\n');
    expect(text).toContain('1x Alaúde (equipado) [Presente do mestre]');
    expect(text).toContain('Inspiração (Bardo 1º nível): Texto de Inspiração.');
    expect(text).toContain('Magias: Sono (Bardo 1º nível, 1 PM)');
    expect(text).toMatch(/Diplomacia \+10/);
  });

  it('a mochila vestida entra na carga, como na aba Inventário', () => {
    const bag = item('Mochila de aventureiro', { isEquipped: true });
    const base = calculatedNumbers('tormenta20', sheet, [], [])!.carryCapacity;
    expect(calculatedNumbers('tormenta20', sheet, [bag], [])!.carryCapacity).toBe(base + 2);
  });

  it('o Tomo sabe a magia, os usos e o limite da engenhoca', () => {
    const gadget = (uses: number, limit: number | null) =>
      contentsForTomo(
        'tormenta20',
        sheet,
        [],
        [ability('Lança-luz', 'other', { gadget: { spell: 'Luz', cost: 1, uses, limit } })],
        [],
      ).join('\n');
    expect(gadget(1, 2)).toContain('engenhoca que imita Luz, usada 1 de 2 hoje');
    expect(gadget(3, null)).toContain('engenhoca que imita Luz, usada 3 hoje, sem limite');
  });
});
