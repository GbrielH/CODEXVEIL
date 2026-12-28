import { describe, expect, it } from 'vitest';
import { t20ArmorProficiencies, t20ConjuredMonster } from './defense-attribute';
import { computeT20Derived } from './derived';
import { t20DefenseFromItems, type T20GearItem } from './equipment-defense';
import { parseT20Sheet, type T20SheetInput } from './sheet';

const power = (name: string) => ({ key: '', name, source: 'Teste' });
const klass = (name: string, level: number) => ({ key: '', name, level });
const armor = (name: string, defense: number, isEquipped = true): T20GearItem => ({
  name,
  category: 'armor',
  description: `Defesa +${defense}, penalidade 0`,
  isEquipped,
});

/** A ficha como a tela lê: gravada, com a armadura do inventário por cima. */
const read = (sheet: T20SheetInput, items: T20GearItem[] = [], conditions: string[] = []) => {
  const parsed = parseT20Sheet(sheet);
  const gear = t20DefenseFromItems(items);
  return computeT20Derived(
    gear ? { ...parsed, defense: { ...gear, other: parsed.defense.other } } : parsed,
    conditions,
  );
};

/** Inventor 4 já gravado antes da correção: Int 5, Des 1 e armadura de couro. */
const inventor = {
  identity: { classes: [klass('Inventor', 4)] },
  attributes: { des: 1, int: 5 },
  defense: { armor: 2, useDexterity: true },
  powers: [power('Couraceiro')],
} satisfies T20SheetInput;

describe('Defesa do Tormenta20 pelos poderes da ficha', () => {
  it('Blindagem e Armadura Brilhante somam o atributo com armadura pesada', () => {
    const heavy = { armor: 8, useDexterity: false };
    const read8 = (name: string) =>
      read({
        ...inventor,
        attributes: { des: 1, int: 5, car: 3 },
        defense: heavy,
        powers: [power(name)],
      });
    expect(read8('Blindagem').defense).toBe(23);
    expect(read8('Armadura Brilhante').defense).toBe(21);
    expect(read8('Couraceiro').defense).toBe(18);
  });
  it('condições com a mesma penalidade não se acumulam: vale a pior', () => {
    const base = read(inventor).defense;
    expect(read(inventor, [], ['desprevenido', 'vulneravel']).defense).toBe(base - 5);
  });
  it('Couraceiro: Inteligência no lugar da Destreza, também em ficha antiga', () => {
    const derived = read(inventor, [armor('Armadura de couro', 2)]);
    expect(derived.defense).toBe(17);
    expect(derived.defenseParts).toEqual([
      'Base 10',
      'Inteligência +5 (Couraceiro, no lugar da Destreza)',
      'Armadura +2',
    ]);
    expect(read(inventor).defense).toBe(17);
    expect(read({ ...inventor, powers: [] }).defense).toBe(13);
  });

  it('Couraceiro com armadura pesada: nenhum atributo soma, como no livro', () => {
    const derived = read(inventor, [armor('Meia armadura', 8)]);
    expect(derived.defense).toBe(18);
    expect(derived.defenseParts[1]).toContain('não soma (armadura pesada');
    expect(derived.defenseParts[1]).toContain('Couraceiro');
  });

  it('Couraceiro sem armadura, ou com Destreza maior, fica com a Destreza e diz por quê', () => {
    const bare = read(inventor, [armor('Armadura de couro', 2, false)]);
    expect(bare.defense).toBe(11);
    expect(bare.defenseParts[1]).toBe('Destreza +1 (o Couraceiro só vale vestindo armadura)');
    const agile = read({ ...inventor, attributes: { des: 6, int: 5 } });
    expect(agile.defense).toBe(18);
    expect(agile.defenseParts[1]).toContain('Destreza +6');
  });

  it('subir Inteligência ou Destreza muda a Defesa na hora', () => {
    expect(read({ ...inventor, attributes: { des: 1, int: 6 } }).defense).toBe(18);
    expect(read({ attributes: { des: 2 } }).defense).toBe(12);
  });

  it('Esquiva soma +2 na Defesa e em Reflexos', () => {
    const before = read(inventor);
    const after = read({ ...inventor, powers: [...inventor.powers, power('Esquiva')] });
    expect(after.defense).toBe(19);
    expect(after.defenseParts).toContain('Esquiva +2');
    expect(after.skills.reflexos.total - before.skills.reflexos.total).toBe(2);
  });

  it('Encouraçado: +2 com armadura pesada, e +2 por poder que depende dele', () => {
    const heavy = [armor('Brunea', 5)];
    expect(read({ powers: [power('Encouraçado')] }, heavy).defense).toBe(17);
    expect(
      read({ powers: [power('Encouraçado'), power('Inexpugnável'), power('Fanático')] }, heavy)
        .defense,
    ).toBe(21);
    expect(read({ powers: [power('Encouraçado')] }, [armor('Armadura de couro', 2)]).defense).toBe(
      12,
    );
  });

  it('escudo: Estilo de Arma e Escudo e Solidez', () => {
    const shield = [armor('Escudo pesado', 2)];
    const both = { powers: [power('Estilo de Arma e Escudo'), power('Solidez')] };
    const derived = read(both, shield);
    expect(derived.defense).toBe(14);
    expect(derived.skills.reflexos.total).toBe(4);
    expect(read(both).defense).toBe(10);
    expect(read(both).skills.reflexos.total).toBe(0);
  });

  it('Autoconfiança e Insolência: Carisma entra uma vez só', () => {
    const noble = { identity: { classes: [klass('Nobre', 3)] }, attributes: { car: 4, des: 1 } };
    expect(read(noble).defense).toBe(14);
    const swashbuckler = {
      identity: { classes: [klass('Bucaneiro', 2)] },
      attributes: { car: 4, des: 1 },
    };
    expect(read(swashbuckler).defense).toBe(13);
    expect(read(swashbuckler, [armor('Brunea', 5)]).defense).toBe(15);
    // Imóvel tira a Insolência (e o Desprevenido que vem junto tira mais 5).
    expect(read(swashbuckler, [], ['imovel']).defenseParts.join()).not.toContain('Insolência');
    const both = read({
      identity: { classes: [klass('Bucaneiro', 2), klass('Nobre', 3)] },
      attributes: { car: 4, des: 1 },
    });
    expect(both.defense).toBe(15);
    // Des 1 e o Carisma só pela Insolência: trocar a Destreza por ele não daria mais.
    expect(both.defenseParts).toContain('Bucaneiro: Insolência +4');
    expect(both.defenseParts.join()).not.toContain('Carisma +');
  });

  it('Braços Calejados só sem armadura, limitado pelo nível', () => {
    const fighter = {
      identity: { classes: [klass('Lutador', 2)] },
      attributes: { for: 4 },
      powers: [power('Braços Calejados')],
    };
    expect(read(fighter).defense).toBe(12);
    expect(read(fighter, [armor('Armadura de couro', 2)]).defense).toBe(12);
  });

  it('raças de Ameaças de Arton com Defesa', () => {
    const race = (name: string, extra: T20SheetInput = {}) =>
      read({ identity: { race: name, classes: [klass('Guerreiro', 2)] }, ...extra });
    expect(race('Ceratops').defense).toBe(11);
    expect(race('Nagah').defense).toBe(11);
    expect(race('Yidishan').defense).toBe(12);
    expect(race('Kappa', { attributes: { con: 5 } }).defense).toBe(12);
  });

  it('Couraceiro dá proficiência com armaduras pesadas e escudos', () => {
    expect(t20ArmorProficiencies(parseT20Sheet(inventor))).toEqual(['leves', 'pesadas', 'escudos']);
    expect(t20ArmorProficiencies(parseT20Sheet({}))).toEqual(['leves']);
  });

  it('o monstro do Conjurar Monstro acompanha a Defesa e os Reflexos do conjurador', () => {
    const derived = read(inventor);
    expect(t20ConjuredMonster(['Conjurar Monstro'], derived)).toMatchObject({
      defense: 17,
      reflexes: derived.skills.reflexos.total,
    });
    const dodge = read({ ...inventor, powers: [...inventor.powers, power('Esquiva')] });
    expect(t20ConjuredMonster(['Robozinho', 'Conjurar Monstro'], dodge)?.defense).toBe(19);
    expect(t20ConjuredMonster(['Armadura Arcana', null], derived)).toBeNull();
  });
});
