import { describe, expect, it } from 'vitest';
import { characterSpeedMeters, speedTextMeters, tokenSpeedMeters } from './speed';

describe('deslocamento em metros', () => {
  it('personagens de D&D (metros ou pés) e de Tormenta20', () => {
    expect(characterSpeedMeters('dnd5e', { combat: { speed: 9, speedUnit: 'm' } })).toBe(9);
    expect(characterSpeedMeters('dnd5e', { combat: { speed: 30, speedUnit: 'ft' } })).toBe(9);
    expect(characterSpeedMeters('tormenta20', { identity: { speed: 6 } })).toBe(6);
  });

  it('texto de deslocamento das criaturas', () => {
    expect(speedTextMeters('12 m, voo 18 m')).toBe(12);
    expect(speedTextMeters('30 ft., fly 60 ft.')).toBe(9);
    expect(speedTextMeters('40 pés')).toBe(12);
    expect(speedTextMeters('')).toBeNull();
  });

  it('cada token: ficha, bloco e instância da cena pelo nome', () => {
    const token = (
      id: string,
      label: string,
      characterId: string | null,
      creatureId: string | null,
    ) => ({
      id,
      label,
      characterId,
      creatureId,
    });
    const speeds = tokenSpeedMeters(
      [
        token('a', 'Ana', 'p', null),
        token('b', 'Capanga 2', null, 'c'),
        token('m', 'Porta', null, null),
      ],
      {
        characters: {
          p: { systemId: 'tormenta20', sheet: { identity: { speed: 6 } }, health: null },
        },
        creatures: { c: { move: 6, hp: 20, body: 5 } },
        scene: [
          { creatureId: 'c', name: 'Capanga 1', hp: 20, maxHp: 20 },
          { creatureId: 'c', name: 'Capanga 2', hp: 0, maxHp: 20 },
        ],
      },
    );
    expect(speeds.a).toBe(6);
    // Mortalmente ferido: MOVE 6 − 6, mínimo 1 → 2 m.
    expect(speeds.b).toBe(2);
    expect(speeds.m).toBeUndefined();
  });
});
