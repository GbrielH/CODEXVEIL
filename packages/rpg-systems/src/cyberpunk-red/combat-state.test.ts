import { describe, expect, it } from 'vitest';
import { blockSpeedMeters, characterSpeedMeters } from '../speed';
import { blockCombatState, sheetCombatState } from './combat-state';
import { createDefaultCyberpunkSheet } from './sheet';
import { parseCyberpunkStatBlock } from './system';

const base = createDefaultCyberpunkSheet();
const sheet = { ...base, stats: { ...base.stats, move: 8, body: 6 } };

describe('ferimento fora da ficha', () => {
  it('gravemente ferido: −2 em tudo, MOVE inteiro', () => {
    const status = sheetCombatState(sheet, 10, 40);
    expect(status).toMatchObject({
      state: 'grave',
      penalty: -2,
      move: { move: 8, reduced: false },
      deathSave: null,
    });
  });

  it('mortalmente ferido: −4, MOVE 8 vira 2 e Teste de Morte com o acumulado', () => {
    const status = sheetCombatState({ ...sheet, deathPenalty: 2 }, 0, 40);
    expect(status).toMatchObject({
      state: 'mortal',
      penalty: -4,
      move: { move: 2, meters: 4, reduced: true },
      deathSave: { target: 6, penalty: 2 },
    });
  });

  it('o inimigo básico segue a mesma regra, com MOVE mínimo 1', () => {
    const block = parseCyberpunkStatBlock({ hp: 40, move: 5, body: 7 });
    expect(blockCombatState(block, 40)).toMatchObject({ state: 'ileso', penalty: 0 });
    expect(blockCombatState(block, 19)).toMatchObject({ penalty: -2, move: { move: 5 } });
    expect(blockCombatState(block, 0)).toMatchObject({
      penalty: -4,
      move: { move: 1, meters: 2 },
      deathSave: { target: 7 },
    });
  });

  it('o limite do mapa usa o MOVE de agora', () => {
    expect(characterSpeedMeters('cyberpunk-red', sheet)).toBe(16);
    expect(characterSpeedMeters('cyberpunk-red', sheet, { hp: 0, maxHp: 40 })).toBe(4);
    expect(blockSpeedMeters({ hp: 40, move: 8, spBody: 7 }, { hp: 0, maxHp: 40 })).toBe(4);
    expect(blockSpeedMeters({ speed: '9 m' })).toBe(9);
    expect(blockSpeedMeters(null)).toBeNull();
  });
});
