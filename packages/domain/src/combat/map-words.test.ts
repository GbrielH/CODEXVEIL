import { describe, expect, it } from 'vitest';
import { mapConditionsFor, mapWords } from './map-words';

describe('palavras do mapa por sistema', () => {
  it('magia e masmorra só aparecem nos sistemas de fantasia', () => {
    expect(mapWords('dnd5e')).toEqual({ area: 'Área de magia', dungeon: 'masmorra' });
    expect(mapWords('tormenta20').area).toBe('Área de magia');
    for (const system of ['cyberpunk-red', 'som-das-seis', 'ordem2', 'assimilacao', 'outro'])
      expect(Object.values(mapWords(system)).join(' ')).not.toMatch(/magia|masmorra/i);
  });
  it('a lista de condições do Cyberpunk não tem as de fantasia', () => {
    const keys = mapConditionsFor('cyberpunk-red').map((condition) => condition.key);
    expect(keys).toContain('grappled');
    expect(keys).not.toContain('charmed');
    expect(keys).not.toContain('exhaustion');
    expect(mapConditionsFor('dnd5e').map((condition) => condition.key)).toContain('exhaustion');
  });
});
