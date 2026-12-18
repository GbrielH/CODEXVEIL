import { describe, expect, it } from 'vitest';
import { arcaneSceneSvg, frontierSceneSvg, neonCitySceneSvg } from './scene';

describe('cena de faroeste', () => {
  it('é determinística pela semente e não vaza o texto dela', () => {
    const a = frontierSceneSvg('Bando do Coiote');
    expect(frontierSceneSvg('Bando do Coiote')).toBe(a);
    expect(frontierSceneSvg('Outra')).not.toBe(a);
    expect(a).not.toContain('Coiote');
    expect(a.startsWith('<svg')).toBe(true);
  });

  it('é distinta da cena arcana (sol do poente, sem castelo violeta)', () => {
    const svg = frontierSceneSvg('x');
    expect(svg).toContain('#FFD27A');
    expect(svg).not.toBe(arcaneSceneSvg('x'));
  });
});

describe('cidade de neon', () => {
  it('é determinística pela semente e não vaza o texto dela', () => {
    const a = neonCitySceneSvg('Bairro Alto');
    expect(neonCitySceneSvg('Bairro Alto')).toBe(a);
    expect(neonCitySceneSvg('Outra')).not.toBe(a);
    expect(a).not.toContain('Bairro');
    expect(a).not.toMatch(/NaN|undefined/);
  });
});
