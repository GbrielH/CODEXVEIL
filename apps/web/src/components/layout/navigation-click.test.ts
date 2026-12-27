import { describe, expect, it } from 'vitest';
import { startsNavigation } from './navigation-click';

const HERE = 'https://site.test/campanhas/1/jogo?s=2';

function click(
  href: string,
  { target = '', download = false, insideButton = false, ...event }: Record<string, unknown> = {},
): MouseEvent {
  const control = {};
  const link = {
    href,
    target,
    hasAttribute: (name: string) => name === 'download' && download,
    contains: (node: unknown) => node === control,
  };
  return {
    button: 0,
    ...event,
    target: {
      closest: (selector: string) =>
        selector === 'a[href]' ? link : insideButton ? control : null,
    },
  } as unknown as MouseEvent;
}

describe('clique que troca de página', () => {
  it('conta outra página e outra busca do mesmo site', () => {
    expect(startsNavigation(click('https://site.test/campanhas/1/mapa'), HERE)).toBe(true);
    expect(startsNavigation(click('https://site.test/campanhas/1/jogo?s=3'), HERE)).toBe(true);
  });

  it('ignora a mesma página, âncora e site externo', () => {
    expect(startsNavigation(click(HERE), HERE)).toBe(false);
    expect(startsNavigation(click(`${HERE}#revelacoes`), HERE)).toBe(false);
    expect(startsNavigation(click('https://outro.test/'), HERE)).toBe(false);
  });

  it('ignora nova aba, download e botão dentro do cartão', () => {
    const to = 'https://site.test/painel';
    expect(startsNavigation(click(to, { ctrlKey: true }), HERE)).toBe(false);
    expect(startsNavigation(click(to, { button: 1 }), HERE)).toBe(false);
    expect(startsNavigation(click(to, { target: '_blank' }), HERE)).toBe(false);
    expect(startsNavigation(click(to, { download: true }), HERE)).toBe(false);
    expect(startsNavigation(click(to, { insideButton: true }), HERE)).toBe(false);
  });
});
