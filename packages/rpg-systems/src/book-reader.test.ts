import { describe, expect, it } from 'vitest';
import {
  BOOK_PARSER_VERSIONS,
  BOOK_READER_SYSTEMS,
  keepBookKeys,
  readBookPack,
  writeBookPack,
} from './book-reader';
import { BOOK_PACK_EXAMPLE } from './dnd5e/books/example';

describe('leitor único de pacotes', () => {
  it('o arquivo remontado é lido com o mesmo resultado', () => {
    const { pack, issues } = readBookPack(BOOK_PACK_EXAMPLE);
    expect(issues).toEqual([]);
    expect(pack.systemId).toBe('dnd5e');
    const again = readBookPack(JSON.parse(JSON.stringify(writeBookPack(pack))));
    expect(again.issues).toEqual([]);
    expect(again.pack).toEqual(pack);
  });

  it('todo sistema com livro tem versão do leitor e relê o próprio arquivo', () => {
    expect(Object.keys(BOOK_PARSER_VERSIONS).sort()).toEqual([...BOOK_READER_SYSTEMS].sort());
    const book = { id: 'livro', name: 'Livro', category: 'core', edition: '2014', origin: '' };
    for (const systemId of BOOK_READER_SYSTEMS)
      expect(readBookPack(writeBookPack({ systemId, book, entries: [] })).pack).toMatchObject({
        systemId,
        book,
      });
  });

  it('entrada renomeada pelo leitor mantém a chave usada nas fichas', () => {
    const entry = { kind: 'species', key: 'golem-novo', name: 'Golem', data: {} };
    const aliases = { livro: { 'species:golem-novo': 'golem' } };
    expect(keepBookKeys('livro', [entry], aliases)).toEqual([{ ...entry, key: 'golem' }]);
    expect(keepBookKeys('outro', [entry], aliases)).toEqual([entry]);
  });
});
