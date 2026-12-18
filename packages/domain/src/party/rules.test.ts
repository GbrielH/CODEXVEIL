import { describe, expect, it } from 'vitest';
import {
  PARTY_CARDS,
  PARTY_HEROES,
  PARTY_OUTCOMES,
  PARTY_SAMPLE_ADVENTURE,
  findPartyCard,
  normalizePartyCode,
  partyCombatTurn,
  partyOutcome,
} from './rules';

describe('Modo Festa', () => {
  it('oito heróis e oito cartas, sem chave repetida', () => {
    expect(new Set(PARTY_HEROES.map((hero) => hero.key)).size).toBe(8);
    expect(PARTY_CARDS.filter((card) => card.kind === 'apoio')).toHaveLength(4);
    expect(PARTY_CARDS.filter((card) => card.kind === 'defesa')).toHaveLength(4);
    expect(PARTY_SAMPLE_ADVENTURE.scenes).toHaveLength(5);
  });

  it('as faixas do d20 cobrem de 1 a 20 sem buraco', () => {
    const covered = PARTY_OUTCOMES.flatMap((band) =>
      Array.from({ length: band.max - band.min + 1 }, (_, index) => band.min + index),
    );
    expect(covered).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
    expect(partyOutcome(1)).toBe('desastre');
    expect(partyOutcome(9)).toBe('parcial');
    expect(partyOutcome(20)).toBe('epico');
  });

  it('código sem letras ambíguas e sem espaços', () => {
    expect(normalizePartyCode(' ab-c d9 x')).toBe('ABCD9');
  });

  it('turno de combate: acerto, dano dobrado no 20, redução e inimigo derrotado', () => {
    const enemy = { hp: 30, damage: 3 };
    expect(partyCombatTurn(5, findPartyCard('grito'), enemy)).toEqual({
      hit: true,
      total: 10,
      enemyDamage: 6,
      heroDamage: 3,
      heal: 0,
    });
    expect(partyCombatTurn(20, findPartyCard('mira'), enemy).enemyDamage).toBe(22);
    expect(partyCombatTurn(1, findPartyCard('grito'), enemy).hit).toBe(false);
    expect(partyCombatTurn(4, findPartyCard('muralha'), enemy)).toMatchObject({
      hit: false,
      heroDamage: 0,
    });
    expect(partyCombatTurn(12, null, { hp: 5, damage: 3 })).toMatchObject({
      enemyDamage: 5,
      heroDamage: 0,
    });
  });
});
