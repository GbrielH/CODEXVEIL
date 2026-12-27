import { describe, expect, it } from 'vitest';
import { describeStats, revealGroupsFor } from './reveal-groups';

describe('partes da ficha liberadas ao jogador', () => {
  it('mostra só as chaves que vieram do banco', () => {
    const parts = describeStats('cyberpunk-red', {
      spBody: 11,
      attacks: [{ name: 'Fuzil', bonus: 14, damage: '5d6', notes: '' }],
    });
    expect(parts).toEqual([
      { id: 'armor', label: 'Blindagem (SP)', lines: ['Corpo 11'] },
      { id: 'attacks', label: 'Ataques', lines: ['Fuzil · +14 · 5d6'] },
    ]);
  });

  it('não mostra nada quando nada foi liberado ou o sistema não tem partes', () => {
    expect(describeStats('dnd5e', {})).toEqual([]);
    expect(describeStats('dnd5e', null)).toEqual([]);
    expect(describeStats('som-das-seis', { hp: 9, notes: 'segredo' })).toEqual([]);
    expect(revealGroupsFor('triangle-agency')).toEqual([]);
  });

  it('escreve atributos e números com o nome de cada sistema', () => {
    const t20 = describeStats('tormenta20', {
      attributes: { for: 4, des: -1, con: null, int: 0, sab: 1, car: 2 },
      initiative: 5,
    });
    expect(t20.find((part) => part.id === 'senses')?.lines).toEqual(['Iniciativa +5']);
    expect(t20.find((part) => part.id === 'attributes')?.lines[0]).toContain('+4');
    expect(describeStats('assimilacao', { pool: { d6: 0, d10: 2, d12: 1 } })[0]?.lines).toEqual([
      '2d10 + 1d12',
    ]);
  });
});
