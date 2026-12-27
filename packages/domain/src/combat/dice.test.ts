import { describe, expect, it } from 'vitest';
import {
  clipRollLabel,
  critRangeOf,
  d20Expression,
  describeDiceRoll,
  naturalCheck,
  parseDiceExpression,
  rollDiceLocally,
  withBonus,
  withCritRange,
  withoutFumble,
} from './dice';

/** Sequência fixa de valores aleatórios (0 ≤ x < 1). */
function sequence(...values: number[]) {
  let index = 0;
  return () => values[index++ % values.length] ?? 0;
}

describe('expressões de dados', () => {
  it('aceita as formas comuns e recusa o resto', () => {
    expect(parseDiceExpression('1d20+5')).toEqual([
      { sign: 1, count: 1, sides: 20, value: 0 },
      { sign: 1, count: null, sides: null, value: 5 },
    ]);
    expect(parseDiceExpression(' 2D6 + 1d4 - 1 ')).toHaveLength(3);
    expect(parseDiceExpression('d100')).toEqual([{ sign: 1, count: 1, sides: 100, value: 0 }]);
    for (const invalid of ['', '5', 'abc', '1d1', '101d6', '1d20;', '1d6+'.repeat(11) + '1']) {
      expect(parseDiceExpression(invalid), invalid).toBeNull();
    }
  });

  it('monta testes e danos com bônus', () => {
    expect(d20Expression(5)).toBe('1d20+5');
    expect(d20Expression(-1)).toBe('1d20-1');
    expect(d20Expression(0)).toBe('1d20');
    expect(withBonus('1d8', 3)).toBe('1d8+3');
    expect(withBonus('2d6', -1)).toBe('2d6-1');
    expect(withBonus('texto', 2)).toBeNull();
  });

  it('rola no aparelho com vantagem e desvantagem', () => {
    // 0,5 → 11; 0,9 → 19 no d20.
    const advantage = rollDiceLocally('1d20+2', 'advantage', sequence(0.5, 0.9));
    expect(advantage).toMatchObject({ mode: 'advantage', modifier: 2, total: 21 });
    expect(advantage?.dice[0]).toMatchObject({ values: [11, 19], kept: [19] });

    const disadvantage = rollDiceLocally('1d20', 'disadvantage', sequence(0.5, 0.9));
    expect(disadvantage?.total).toBe(11);

    const damage = rollDiceLocally('2d6-1', 'advantage', sequence(0, 0.99));
    expect(damage).toMatchObject({ mode: 'normal', total: 1 + 6 - 1 });
  });

  it('descreve o resultado e destaca o 20 natural', () => {
    const roll = rollDiceLocally('1d20+3', 'advantage', sequence(0.99, 0.1));
    expect(roll && describeDiceRoll(roll)).toBe('1d20 (20 | descartado: 3) + 3');
    expect(roll && naturalCheck(roll)).toEqual({ kind: 'critical', face: 20 });
    const two = rollDiceLocally('2d6-1d4', 'normal', sequence(0, 0.5, 0.75));
    expect(two && describeDiceRoll(two)).toBe('2d6 (1, 4) − 1d4 (4)');
  });
});

describe('naturalCheck: o dado de acerto de cada sistema', () => {
  const group = (sides: number, value: number, count = 1) => ({
    sign: 1 as const,
    count,
    sides,
    values: Array.from({ length: count }, () => value),
    kept: Array.from({ length: count }, () => value),
  });
  const one = (sides: number, value: number, label = '') => ({
    dice: [group(sides, value)],
    label,
  });

  it('d20: 20 e 1, com a margem da arma', () => {
    expect(naturalCheck(one(20, 20), 'dnd5e')).toEqual({ kind: 'critical', face: 20 });
    expect(naturalCheck(one(20, 1), 'tormenta20')).toEqual({ kind: 'fumble', face: 1 });
    expect(naturalCheck(one(20, 19), 'dnd5e')).toBeNull();
    expect(naturalCheck(one(20, 19), 'dnd5e', 19)).toEqual({ kind: 'critical', face: 19 });
    expect(naturalCheck(one(10, 10), 'dnd5e')).toBeNull();
  });

  it('a margem 19–20 viaja no nome da rolagem e vale para quem só recebe a rolagem', () => {
    const label = withCritRange('Ataque: Adaga', 19);
    expect(label).toBe('Ataque: Adaga: crítico 19–20');
    expect(critRangeOf(label)).toBe(19);
    expect(naturalCheck(one(20, 19, label), 'dnd5e')).toEqual({ kind: 'critical', face: 19 });
    expect(naturalCheck(one(20, 18, label), 'dnd5e')).toBeNull();
    expect(naturalCheck(one(20, 19, 'Ataque: Adaga'), 'dnd5e')).toBeNull();
    expect(withCritRange('Ataque: Maça', 20)).toBe('Ataque: Maça');
    expect(withCritRange(label, 18)).toBe('Ataque: Adaga: crítico 18–20');
  });

  it('nome comprido e nome de NPC não perdem a margem', () => {
    const label = clipRollLabel(withCritRange(`Capitão: Ataque: ${'Espada '.repeat(20)}`, 18));
    expect(label.length).toBeLessThanOrEqual(80);
    expect(critRangeOf(label)).toBe(18);
  });

  it('dano não dispara nem com d20 ou margem', () => {
    for (const label of ['Dano: Lança', 'Dano crítico: Lança', 'Raio: dano elétrico'])
      for (const system of ['dnd5e', 'tormenta20'])
        for (const value of [1, 20]) {
          expect(naturalCheck(one(20, value, withCritRange(label, 19)), system, 19)).toBeNull();
        }
  });

  it('no Cyberpunk a margem não muda o d10', () => {
    expect(naturalCheck(one(10, 9, withCritRange('Pistola', 9)), 'cyberpunk-red', 9)).toBeNull();
  });

  it('Cyberpunk RED: d10, 10 e 1; o d20 não conta', () => {
    expect(naturalCheck(one(10, 10, 'Armas Longas'), 'cyberpunk-red')).toEqual({
      kind: 'critical',
      face: 10,
    });
    expect(naturalCheck(one(10, 1), 'cyberpunk-red')).toEqual({ kind: 'fumble', face: 1 });
    expect(naturalCheck(one(10, 9), 'cyberpunk-red')).toBeNull();
    expect(naturalCheck(one(20, 20), 'cyberpunk-red')).toBeNull();
  });

  it('dado de dano não dispara', () => {
    for (const system of ['dnd5e', 'cyberpunk-red'])
      for (const value of [1, 6]) {
        expect(naturalCheck(one(6, value), system)).toBeNull();
        expect(naturalCheck({ dice: [group(6, value, 3)] }, system)).toBeNull();
      }
  });

  it('Cyberpunk RED: segundo d10, Iniciativa e Teste de Morte ficam de fora', () => {
    for (const label of [
      'Atirar: crítico, some',
      'Atirar: falha crítica, subtraia',
      'Smasher: Iniciativa',
      'Teste de Morte',
    ])
      expect(naturalCheck(one(10, 10, label), 'cyberpunk-red')).toBeNull();
  });

  it('Cyberpunk RED: 1d10 de dano fica de fora', () => {
    expect(naturalCheck(one(10, 10, 'Dano: Lança'), 'cyberpunk-red')).toBeNull();
  });

  it('Solo que ignora a falha: o 1 não é falha e o 10 segue crítico', () => {
    const label = withoutFumble('Ataque: Pistola');
    expect(naturalCheck(one(10, 1, label), 'cyberpunk-red')).toBeNull();
    expect(naturalCheck(one(10, 10, label), 'cyberpunk-red')?.kind).toBe('critical');
  });

  it('nome comprido perde o começo, não o final que diz o tipo da rolagem', () => {
    const label = clipRollLabel(`Ataque: ${'Fuzil '.repeat(20)}: falha crítica, subtraia`);
    expect(label.length).toBeLessThanOrEqual(80);
    expect(naturalCheck(one(10, 1, label), 'cyberpunk-red')).toBeNull();
    expect(clipRollLabel('Atletismo')).toBe('Atletismo');
  });
});
