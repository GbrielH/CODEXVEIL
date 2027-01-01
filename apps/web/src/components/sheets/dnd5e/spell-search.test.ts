import { SRD_SPELLS, spellNamePt } from '@codexveil/rpg-systems/dnd5e';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { SrdSpellSearch } from './features-tab';

it('usa como exemplo uma magia da lista com o nome em português', () => {
  const html = renderToStaticMarkup(createElement(SrdSpellSearch, { onPick: () => undefined }));
  const example = /placeholder="Ex\.: ([^"]+)"/.exec(html)?.[1];
  expect(example).toBe('Bola de Fogo');
  expect(SRD_SPELLS.some((spell) => spellNamePt(spell.name) === example)).toBe(true);
});
