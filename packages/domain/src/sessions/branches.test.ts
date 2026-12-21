import { describe, expect, it } from 'vitest';
import { parseBranchButtons, parseBranchTarget } from './branches';

const id = '11111111-2222-4333-8444-555555555555';

describe('botões de ramificação', () => {
  it('lê os dois tipos de destino e recusa o resto', () => {
    expect(parseBranchTarget(`bloco:${id}`)).toEqual({ kind: 'bloco', blockId: id });
    expect(parseBranchTarget(`quadro:${id}:cartao-1`)).toEqual({
      kind: 'quadro',
      boardId: id,
      itemId: 'cartao-1',
    });
    expect(parseBranchTarget('https://exemplo.com')).toBeNull();
    expect(parseBranchTarget('bloco:x')).toBeNull();
  });

  it('descarta botão sem rótulo, sem destino ou repetido', () => {
    const good = { id: 'a', label: ' perderam ', target: `bloco:${id}` };
    expect(
      parseBranchButtons([good, good, { ...good, id: 'b', label: ' ' }, { id: 'c' }, null]),
    ).toEqual([{ id: 'a', label: 'perderam', target: `bloco:${id}` }]);
    expect(parseBranchButtons('x')).toEqual([]);
  });
});
