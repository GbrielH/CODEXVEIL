import { describe, expect, it } from 'vitest';
import { GUIDE_SECTIONS, SYSTEM_QUICK_GUIDES, guideCardText, searchGuide } from './guides';
import { SYSTEM_IDS } from './registry';

describe.each(SYSTEM_IDS)('Guia do sistema: %s', (id) => {
  const guide = SYSTEM_QUICK_GUIDES[id];
  const all = guide.cards.map(guideCardText).join('\n');

  it('tem fonte, exemplos e um cartão de cada assunto', () => {
    expect(guide.source).not.toBe('');
    expect(guide.examples).not.toBe('');
    for (const section of GUIDE_SECTIONS)
      expect(
        guide.cards.some((card) => card.section === section),
        section,
      ).toBe(true);
    expect(new Set(guide.cards.map((card) => card.key)).size).toBe(guide.cards.length);
  });
  it('as tabelas têm linhas do tamanho do cabeçalho e textos curtos', () => {
    for (const card of guide.cards)
      for (const block of card.blocks) {
        if (block.type === 'tabela')
          for (const row of block.rows)
            expect(row.length, `${card.key}: ${block.title}`).toBe(block.head.length);
        if (block.type === 'texto' || block.type === 'dica')
          expect(block.text.length, `${card.key}: ${block.text.slice(0, 40)}`).toBeLessThan(361);
        if (block.type === 'numeros')
          for (const item of block.items)
            expect(item.value.length, `${card.key}: ${item.value}`).toBeLessThan(25);
      }
  });
  it('explica na tela, sem mandar ninguém para o livro', () => {
    expect(all).not.toMatch(/(veja|consulte|confira|leia|abra)[^.]{0,25}\blivro/i);
    expect(all).not.toMatch(/p[áa]gina \d|p\. ?\d/i);
  });
  it('a busca acha como se defender, como testar e o que fazer no turno', () => {
    for (const query of ['defesa', 'teste', 'turno'])
      expect(searchGuide(guide.cards, query).length, query).toBeGreaterThan(0);
    expect(searchGuide(guide.cards, 'xyzabc')).toHaveLength(0);
  });
});
