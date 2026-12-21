import { describe, expect, it } from 'vitest';
import { defaultEmblemColors, emblemShapes, emblemSvg } from './brand';
import { SYSTEM_SYMBOLS, defaultSymbolColors, systemSymbol } from './symbols';

describe('emblemSvg', () => {
  it('gera um SVG quadrado com todas as partes do emblema', () => {
    const svg = emblemSvg({ size: 512 });
    expect(svg).toMatch(/^<svg [^>]*width="512" height="512" viewBox="0 0 64 64">/);
    for (const shape of emblemShapes) {
      expect(svg).toContain(`d="${shape.d}"`);
    }
    expect(svg).toContain(defaultEmblemColors.gold);
  });

  it('aplica fundo e escala para ícones adaptativos', () => {
    const svg = emblemSvg({ background: '#171719', scale: 0.5 });
    expect(svg).toContain('<rect width="64" height="64" fill="#171719"/>');
    expect(svg).toContain('translate(16 16) scale(0.5)');
  });

  it('versão monocromática usa apenas uma cor', () => {
    const svg = emblemSvg({ monochrome: '#FFFFFF' });
    const colorsUsed = new Set(svg.match(/#[0-9A-Fa-f]{6}/g));
    expect([...colorsUsed]).toEqual(['#FFFFFF']);
  });
});

describe('símbolos dos sistemas', () => {
  it('todo sistema tem um desenho próprio, com cores da paleta', () => {
    const drawings = Object.values(SYSTEM_SYMBOLS).map((shapes) => shapes.map((s) => s.d).join(''));
    expect(new Set(drawings).size).toBe(7);
    for (const shapes of Object.values(SYSTEM_SYMBOLS))
      for (const shape of shapes as readonly { stroke?: string; fill?: string }[]) {
        const used = [shape.stroke, shape.fill].filter(Boolean) as string[];
        expect(used.length).toBeGreaterThan(0);
        for (const color of used) expect(Object.keys(defaultSymbolColors)).toContain(color);
      }
  });
  it('sistema desconhecido cai num dado genérico', () => {
    expect(systemSymbol('outro').length).toBeGreaterThan(0);
  });
});
