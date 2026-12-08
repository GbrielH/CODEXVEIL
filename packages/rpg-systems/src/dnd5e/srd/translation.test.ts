import { describe, expect, it } from 'vitest';

// Auditoria 2026-12-08: inglês que escapou da tradução e unidades imperiais sem conversão.
describe('textos em português do SRD', () => {
  it('não têm frases em inglês residuais nas descrições de monstros', async () => {
    const text = JSON.stringify((await import('./data/monsters.pt.json')).default);
    for (const pattern of [/\blasts \d+ hours\b/, /\bends early\b/, /\bcasts the spell\b/])
      expect(text).not.toMatch(pattern);
  });

  it('volumes de itens mágicos estão em metros cúbicos', async () => {
    const text = JSON.stringify((await import('./data/magic-items.pt.json')).default);
    expect(text).not.toMatch(/p[ée]s c[úu]bicos/);
  });
});
