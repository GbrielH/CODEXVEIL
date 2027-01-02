import { describe, expect, it } from 'vitest';
import {
  createDefaultCyberpunkSheet,
  improveRole,
  improveSkill,
  parseCyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { cpAwardValues } from '../src/queries/cp-contacts-ip';
import { withSecrets } from '../src/queries/characters';

describe('PM e Humanidade na ficha', () => {
  const people = [
    { id: 'a', name: 'Ana' },
    { id: 'b', name: 'Bia' },
  ];

  it('aceita um ou vários ganhos e ignora campos vazios', () => {
    expect(cpAwardValues(people, { a: '40', b: '' })).toEqual({ a: 40 });
    expect(cpAwardValues(people, { a: '40', b: '20' })).toEqual({ a: 40, b: 20 });
    expect(cpAwardValues(people, { a: '20', estranho: '999' })).toEqual({ a: 20 });
    for (const value of ['0', '-1', '2.5', '1e3', '1000001', ''])
      expect(cpAwardValues(people, { a: value })).toBeNull();
  });

  it('continua gastando os PM concedidos conforme a evolução', () => {
    const sheet = { ...createDefaultCyberpunkSheet(), improvementPoints: 360 };
    const first = improveSkill(sheet, 'handgun')!;
    expect(first.improvementPoints).toBe(340);
    const double = improveSkill(first, 'autofire')!;
    expect(double.improvementPoints).toBe(300);
    expect(improveRole(double, 'solo')?.improvementPoints).toBe(0);
    expect(improveRole(createDefaultCyberpunkSheet(), 'solo')).toBeNull();
  });

  it('abre a projeção atual e a antiga sem confundir o sinal com a perda real', () => {
    const piece = { id: 'c1', name: 'Olho', key: 'olho' };
    const publicSheet = {
      humanity: { current: 40, masked: true, rev: 3 },
      cyberware: [{ ...piece, costsHumanity: true }],
    };
    expect(parseCyberpunkSheet(publicSheet).cyberware[0]?.humanityLost).toBe(1);
    expect(
      parseCyberpunkSheet({
        ...publicSheet,
        cyberware: [{ ...piece, humanityLost: 7, humanityDice: '2d6' }],
      }).cyberware[0],
    ).not.toHaveProperty('humanityDice');
    const master = parseCyberpunkSheet(
      withSecrets(publicSheet, {
        data: {
          current: 43,
          permanentLoss: 0,
          lost: { c1: 7 },
          vessel: { name: 'Corpo secreto', humanityBonus: 10 },
        },
      }),
    );
    expect(master.cyberware[0]?.humanityLost).toBe(7);
    expect(master.humanity.current).toBe(43);
    expect(master.vessel?.name).toBe('Corpo secreto');
    // Quem não pode ver o saldo não recebe nem zero.
    expect(parseCyberpunkSheet({}).improvementPoints).toBeUndefined();
  });
});
