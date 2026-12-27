import type { CodexveilClient } from '@codexveil/database';
import { describe, expect, it } from 'vitest';
import { parseBoardItems } from './items';
import { boardSections, freeSpot } from './order';
import { CardChangedError, editBoard, patchCard } from './save';

const card = (id: string, extra: object = {}) => ({
  id,
  type: 'note',
  x: 0,
  y: 0,
  w: 100,
  h: 100,
  color: 'amber',
  text: id,
  ...extra,
});

/** Banco de mentira: `rivals` salva por fora antes de cada gravação, como outra aba faria. */
function fakeClient(start: unknown[], rivals: ((items: unknown[]) => unknown[])[] = []) {
  const row = { items: start, version: 1 };
  const client = {
    from: () => {
      let values: { items: unknown[]; version: number } | null = null;
      let wanted = 0;
      const query = {
        select: () => query,
        eq: (column: string, value: number) => {
          if (column === 'version') wanted = value;
          return query;
        },
        update: (next: { items: unknown[]; version: number }) => {
          values = next;
          return query;
        },
        maybeSingle: () => {
          if (!values)
            return Promise.resolve({
              data: { id: 'q', campaign_id: 'c', session_id: 's', title: 'Quadro', ...row },
              error: null,
            });
          const rival = rivals.shift();
          if (rival) {
            row.items = rival(row.items);
            row.version += 1;
          }
          if (wanted !== row.version) return Promise.resolve({ data: null, error: null });
          Object.assign(row, values);
          return Promise.resolve({ data: { version: row.version }, error: null });
        },
      };
      return query;
    },
  };
  return { client: client as unknown as CodexveilClient, row };
}

describe('editBoard', () => {
  it('quem salvou no meio não perde nada: a mudança é refeita sobre a versão nova', async () => {
    const { client, row } = fakeClient(
      [card('a'), card('b')],
      [
        (items) =>
          items.map((item) => ((item as { id: string }).id === 'a' ? card('a', { x: 90 }) : item)),
        (items) => [...items, card('c')],
      ],
    );
    await editBoard(client, 'q', patchCard('a', { handoutId: 'h1' }));
    expect(row.items).toEqual([card('a', { x: 90, handoutId: 'h1' }), card('b'), card('c')]);
  });

  it('não descarta cartão de um tipo que este app não conhece', async () => {
    const future = { id: 'z', type: 'holograma', brilho: 3 };
    const { client, row } = fakeClient([card('a'), future]);
    await editBoard(client, 'q', patchCard('a', { text: 'novo' }));
    expect(row.items).toContainEqual(future);
  });

  it('recusa por cima do texto que outra pessoa acabou de escrever', async () => {
    const { client, row } = fakeClient([card('a', { text: 'do outro' })]);
    await expect(
      editBoard(client, 'q', patchCard('a', { text: 'meu' }, { text: 'antigo' })),
    ).rejects.toBeInstanceOf(CardChangedError);
    expect(row.items).toEqual([card('a', { text: 'do outro' })]);
  });

  it('avisa quando o cartão foi apagado', async () => {
    const { client } = fakeClient([card('a')]);
    await expect(editBoard(client, 'q', patchCard('x', {}))).rejects.toMatchObject({
      code: 'not_found',
    });
  });
});

describe('boardSections', () => {
  it('molduras viram seções e os cartões saem na ordem de leitura', () => {
    const items = parseBoardItems([
      card('direita', { x: 300, y: 10 }),
      card('esquerda', { x: 20, y: 0 }),
      card('fora', { x: 0, y: 900 }),
      { id: 'f', type: 'frame', x: 0, y: 0, w: 500, h: 300, color: 'sky', title: 'Cena 1' },
    ]);
    expect(
      boardSections(items).map((section) => [section.title, section.data.map((item) => item.id)]),
    ).toEqual([
      ['Cena 1', ['esquerda', 'direita']],
      ['Fora das molduras', ['fora']],
    ]);
    expect(freeSpot(items)).toEqual({ x: 0, y: 1040 });
  });
});
