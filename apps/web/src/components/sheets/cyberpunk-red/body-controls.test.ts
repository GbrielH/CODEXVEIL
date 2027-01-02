import { chromeRegionCounts } from '@codexveil/rpg-systems/cyberpunk-red';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BodyMap } from './body-map';
import { BodySwapEntry } from './body-swap';

describe('entrada da troca de corpo', () => {
  it('não entrega o controle nem a explicação ao jogador', () => {
    const html = renderToStaticMarkup(
      createElement(BodySwapEntry, { isGm: false, campaignId: 'campanha' }, 'Controle reservado'),
    );
    expect(html).toBe('');
  });

  it('mostra ao mestre como abrir, o que muda e como desfazer', () => {
    const html = renderToStaticMarkup(
      createElement(BodySwapEntry, { isGm: true, campaignId: 'campanha' }, 'Controle reservado'),
    );
    expect(html).toContain('Trocar de corpo');
    expect(html).toContain('Abrir troca de corpo');
    expect(html).toContain('Só o mestre pode fazer a troca.');
    expect(html).toContain('PM gasto em perícia física no outro corpo não volta.');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('Desfazer');
    expect(html).toContain('a mente');
    expect(html).not.toContain('Controle reservado');
  });

  it('explica ao mestre como voltar à campanha sem montar o controle', () => {
    const html = renderToStaticMarkup(
      createElement(BodySwapEntry, { isGm: true, campaignId: null }, 'Controle reservado'),
    );
    expect(html).toContain('fora da campanha');
    expect(html).toContain('Jogo');
    expect(html).not.toContain('Controle reservado');
    expect(html).not.toContain('Abrir troca de corpo');
  });
});

describe('mapa do corpo', () => {
  it('mantém o nome completo e permite quebrar a linha no quadro estreito', () => {
    const counts = chromeRegionCounts({ cyberware: [] });
    counts.borg = { pieces: 2, options: 3 };
    const html = renderToStaticMarkup(
      createElement(BodyMap, { counts, selected: 'borg', onSelect: () => undefined }),
    );
    expect(html).toContain('Corpo inteiro');
    expect(html).toContain('aria-label="Corpo inteiro: 2 peças com 3 opções"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('grid-cols-2');
    expect(html).toContain('whitespace-normal');
    expect(html).not.toContain('truncate');
  });
});
