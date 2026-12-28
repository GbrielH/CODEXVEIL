import { describe, expect, it } from 'vitest';
import { computeT20Derived } from './derived';
import { t20GadgetLimit, t20GadgetSummary } from './gadgets';
import { createDefaultT20Sheet, type T20Sheet } from './sheet';

/** Inventor de Int 5, Des 1 e couro (+2) com Couraceiro: Defesa 17. */
function inventor(powers: string[] = ['Engenhoqueiro', 'Couraceiro']): T20Sheet {
  const sheet = createDefaultT20Sheet();
  return {
    ...sheet,
    identity: {
      ...sheet.identity,
      classes: [{ ...sheet.identity.classes[0], key: 'inventor', name: 'Inventor', level: 4 }],
    },
    attributes: { ...sheet.attributes, int: 5, des: 1 },
    skills: { ...sheet.skills, trained: ['oficio', 'reflexos'] },
    defense: { ...sheet.defense, armor: 2, useDexterity: true },
    powers: powers.map((name) => ({
      key: name,
      name,
      level: 3,
      source: 'Inventor',
    })),
  };
}
const summary = (spell: string, sheet = inventor(), uses = 0) =>
  t20GadgetSummary({ spell, cost: 1, uses, limit: null }, null, sheet, computeT20Derived(sheet));
const value = (list: readonly { label: string; value: string }[], label: string) =>
  list.find((fact) => fact.label.startsWith(label))?.value;

describe('Engenhocas do Tormenta20', () => {
  it('o limite é a Inteligência, e a Manutenção Eficiente soma 3 com a origem', () => {
    expect(t20GadgetLimit(inventor())).toEqual({ limit: 5, parts: ['Inteligência 5'] });
    expect(t20GadgetLimit(inventor(['Manutenção Eficiente']))).toEqual({
      limit: 8,
      parts: ['Inteligência 5', 'Manutenção Eficiente +3'],
    });
  });
  it('Conjurar Monstro mostra os números do monstro, com a Defesa de agora', () => {
    const now = summary('Conjurar Monstro');
    expect(now.highlights.map((fact) => fact.value)).toEqual(['20', '17', '9 m', '2d4+2']);
    expect(value(now.rows, 'Atributos')).toContain('Força +2, Destreza +3');
    expect(now.orders.map((order) => order.name)).toEqual(['Mover', 'Atacar', 'Lançar Magia']);
    expect(now.orders[0]!.text).toContain('18 m');
    // Trocou a armadura: o monstro acompanha sem gravar nada.
    const bare = { ...inventor(), defense: { ...inventor().defense, armor: 0 } };
    expect(value(summary('Conjurar Monstro', bare).highlights, 'Defesa')).toBe('11');
  });
  it('lê os números do texto do livro quando ele está liberado', () => {
    const sheet = inventor();
    const spell = {
      name: 'Conjurar Monstro',
      execution: 'completa',
      range: 'curto',
      target: '',
      area: '',
      effect: '',
      duration: 'sustentada',
      resistance: '',
      text: 'deslocamento 12m, causa 3d6 pontos de dano, For 4, Des 2, 35 pontos de vida',
    };
    const read = t20GadgetSummary(
      { spell: 'conjurar monstro', cost: 1, uses: 0, limit: null },
      spell,
      sheet,
      computeT20Derived(sheet),
    );
    expect(read.highlights.map((fact) => fact.value)).toEqual(['35', '17', '12 m', '3d6']);
  });
  it('Armadura Arcana não soma com a armadura vestida: 17 vira 20', () => {
    const arcane = summary('Armadura Arcana');
    expect(arcane.highlights.map((fact) => fact.value)).toEqual(['+5 Defesa', '20']);
  });
  it('Toque Chocante mostra dano e o teste do alvo', () => {
    const shock = summary('Toque Chocante');
    expect(value(shock.highlights, 'Dano')).toBe('2d8+2');
    expect(value(shock.highlights, 'O alvo testa')).toBe('Fortitude CD 17 reduz à metade');
  });
  it('Descobrir Fraqueza diz o que revela, a duração e que veio de fora do livro', () => {
    const weak = summary('Descobrir fraqueza');
    expect(value(weak.rows, 'O que revela')).toBeTruthy();
    expect(value(weak.rows, 'Duração')).toBe('instantânea');
    expect(weak.note).toContain('Heróis de Arton');
  });
  it('ativar fica 5 mais difícil a cada uso do dia', () => {
    expect(value(summary('Toque Chocante').rows, 'Ativar')).toContain('CD 16');
    expect(value(summary('Toque Chocante', inventor(), 2).rows, 'Ativar')).toContain('CD 26');
  });
  it('ativar é no mínimo uma ação padrão e sofre a penalidade da armadura', () => {
    expect(value(summary('Descobrir Fraqueza').rows, 'Ativar')).toMatch(/^ação padrão/);
    const sheet = inventor();
    const craft = computeT20Derived(sheet).skills.oficio.total;
    const heavy = { ...sheet, defense: { ...sheet.defense, armorPenalty: -4 } };
    expect(value(summary('Toque Chocante', heavy).rows, 'Ativar')).toContain(
      `+${craft - 4} (já com -4 da armadura)`,
    );
  });
  it('magia desconhecida não inventa número', () => {
    const unknown = summary('Magia da Casa');
    expect(unknown).toMatchObject({ known: false, highlights: [], orders: [] });
  });
});
