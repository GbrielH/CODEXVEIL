import { describe, expect, it } from 'vitest';
import { countsOfKinds, readableBookKinds } from './books';

const SYSTEMS = [
  'dnd5e',
  'tormenta20',
  'assimilacao',
  'triangle-agency',
  'ordem2',
  'cyberpunk-red',
];
const HIDDEN = [
  'monster',
  'magic_item',
  'table',
  'event',
  'locked_document',
  'mission',
  'creature',
  'map',
  'cp_gm',
];

describe('o que o jogador lê de um livro', () => {
  it.each(SYSTEMS)('%s: ameaças, missões e páginas do mestre ficam com o mestre', (systemId) => {
    const pack = { systemId, category: 'core' };
    const player = readableBookKinds(pack, false);
    expect(player.filter((kind) => HIDDEN.includes(kind))).toEqual([]);
    expect(player).toContain('section');
    const all = readableBookKinds(pack, true);
    expect(all).toEqual(expect.arrayContaining(player));
    expect(all.some((kind) => HIDDEN.includes(kind))).toBe(true);
    // O texto de uma aventura também é do mestre.
    expect(readableBookKinds({ systemId, category: 'adventure' }, false)).not.toContain('section');
  });

  it('a contagem do que é do mestre não passa adiante', () => {
    const kinds = readableBookKinds({ systemId: 'tormenta20', category: 'core' }, false);
    expect(countsOfKinds({ species: 17, monster: 84 }, kinds)).toEqual({ species: 17 });
  });
});
