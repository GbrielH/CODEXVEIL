import { describe, expect, it } from 'vitest';
import { firstMap, isPartyToken, mapRevealSummary, isUnderFog } from './map-reveal';

const party = new Set(['nina']);
const token = (label: string, characterId: string | null, isHidden: boolean) => ({
  kind: characterId ? ('character' as const) : ('marker' as const),
  characterId,
  isHidden,
  label,
});

describe('mostrar o mapa aos jogadores', () => {
  it('NPC de ficha completa oculto não aparece junto com os personagens dos jogadores', () => {
    const tokens = [
      token('Nina', 'nina', true),
      token('Chefe', 'npc-1', true),
      token('Baú', null, false),
    ];
    expect(
      tokens.filter((entry) => isPartyToken(entry, party)).map((entry) => entry.label),
    ).toEqual(['Nina']);
    expect(mapRevealSummary({ fogEnabled: false, lineOfSight: false }, tokens, party)).toEqual({
      background: 'A névoa está desligada: eles veem a imagem inteira.',
      shown: ['Nina', 'Baú'],
      hidden: ['Chefe'],
    });
  });
});

describe('mapa que abre primeiro', () => {
  const maps = [
    { id: 'a', sessionId: 's2', isActive: false },
    { id: 'b', sessionId: 's1', isActive: true },
  ];
  it('o que os jogadores veem ganha da sessão da vez', () => {
    expect(firstMap(maps, 's2')).toMatchObject({ id: 'b', sessionId: 's1' });
  });
  it('sem mapa à mostra, o da sessão da vez; sem nenhum, nada', () => {
    const prepared = maps.map((entry) => ({ ...entry, isActive: false }));
    expect(firstMap(prepared, 's2')).toMatchObject({ id: 'a' });
    expect(firstMap(prepared, 's9')).toBeNull();
  });
});

describe('token sob a névoa', () => {
  it('some só quando nenhum quadrado dele está aberto', () => {
    const open = new Set(['3,3']);
    expect(isUnderFog({ x: 2, y: 2 }, 1, open)).toBe(true);
    expect(isUnderFog({ x: 2, y: 2 }, 2, open)).toBe(false);
    expect(isUnderFog({ x: 4, y: 3 }, 1, open)).toBe(true);
  });
});
