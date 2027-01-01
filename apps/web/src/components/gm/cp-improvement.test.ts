import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CpQuickAward } from './cp-improvement';

describe('Concessão rápida de PM', () => {
  it('permite quebrar o nome comprido sem limitar o botão a uma linha', () => {
    const name = 'PersonagemComUmApelidoMuitoCompridoSemEspaços';
    const html = renderToStaticMarkup(
      createElement(CpQuickAward, {
        campaignId: 'campanha',
        party: [{ id: 'personagem', name }],
      }),
    );
    expect(html).toContain(name);
    expect(html).toContain('whitespace-normal!');
    expect(html).toContain('h-auto!');
    expect(html).toContain('[overflow-wrap:anywhere]');
  });
});
