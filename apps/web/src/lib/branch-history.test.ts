import { describe, expect, it } from 'vitest';
import { parseSteps, stepHref } from './branch-history';

const page = '/campanhas/c/quadro?s=1&quadro=a&painel=elenco&cartao=velho';

describe('volta das ramificações', () => {
  it('reabre o quadro de origem no cartão de onde saiu, com o mesmo painel', () => {
    expect(
      stepHref({ from: { kind: 'cartao', boardId: 'a', itemId: 'x1' }, page, view: null }),
    ).toBe('/campanhas/c/quadro?s=1&quadro=a&painel=elenco&cartao=x1');
  });

  it('reabre o bloco do roteiro de onde saiu', () => {
    expect(stepHref({ from: { kind: 'bloco', blockId: 'b9' }, page, view: null })).toBe(
      '/campanhas/c/quadro?s=1&quadro=a&painel=elenco#bloco-b9',
    );
  });

  it('nunca sai do site e aguenta histórico estragado', () => {
    const href = stepHref({
      from: { kind: 'bloco', blockId: 'b' },
      page: 'https://outro.example/x',
      view: null,
    });
    expect(href.startsWith('/')).toBe(true);
    expect(parseSteps('{')).toEqual([]);
    expect(parseSteps('')).toEqual([]);
  });
});
