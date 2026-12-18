/**
 * Leitor único de pacotes de livro: usado na importação e no reprocessamento do arquivo guardado.
 * Escolhe o módulo do sistema pelo `format` do arquivo.
 */
import { ASSIMILACAO_BOOK_PACK_FORMAT, parseAssimilacaoBookPack } from './assimilacao/books/pack';
import { CYBERPUNK_BOOK_PACK_FORMAT, parseCyberpunkBookPack } from './cyberpunk-red/books/pack';
import { BOOK_PACK_FORMAT, parseBookPack } from './dnd5e/books/pack';
import {
  ORDEM2_BOOK_PACK_FORMAT,
  parseOrdem2BookPack,
  type Ordem2BookAsset,
} from './ordem2/books/pack';
import { T20_BOOK_PACK_FORMAT, parseT20BookPack } from './tormenta20/books/pack';
import { TRIANGLE_BOOK_PACK_FORMAT, parseTriangleBookPack } from './triangle-agency/books/pack';

export { BOOK_PARSER_VERSIONS } from './book-versions';

export interface ReadBookEntry {
  kind: string;
  key: string;
  name: string;
  data: unknown;
}

export interface ReadBook {
  systemId: string;
  book: { id: string; name: string; category: string; edition: string; origin: string };
  entries: readonly ReadBookEntry[];
  /** Imagens do livro (Ordem Paranormal 2): vão para o bucket privado `book-assets`. */
  assets?: readonly Ordem2BookAsset[];
}

export interface ReadBookIssue {
  index: number;
  kind?: string;
  key?: string;
  message: string;
}

/**
 * Chaves que mudaram de nome, por livro: `{ 't20-jda': { 'species:golem-novo': 'golem' } }`.
 * A chave publicada primeiro é o identificador usado nas fichas (`livro:chave`) e vale para
 * sempre; se o leitor passar a produzir outra, registre aqui a nova → a original.
 */
export type BookKeyAliases = Readonly<Record<string, Readonly<Record<string, string>>>>;
export const BOOK_KEY_ALIASES: BookKeyAliases = {};

/** Devolve às entradas renomeadas a chave original. */
export function keepBookKeys(
  bookId: string,
  entries: readonly ReadBookEntry[],
  aliases: BookKeyAliases = BOOK_KEY_ALIASES,
): readonly ReadBookEntry[] {
  const renamed = aliases[bookId];
  if (!renamed) return entries;
  const seen = new Set<string>();
  return entries.flatMap((entry) => {
    const key = renamed[`${entry.kind}:${entry.key}`] ?? entry.key;
    const id = `${entry.kind}:${key}`;
    if (seen.has(id)) return [];
    seen.add(id);
    return [{ ...entry, key }];
  });
}

/** Sistemas com livro importável: formato do arquivo e leitor. */
const READERS = {
  dnd5e: { format: BOOK_PACK_FORMAT, parse: parseBookPack },
  tormenta20: { format: T20_BOOK_PACK_FORMAT, parse: parseT20BookPack },
  assimilacao: { format: ASSIMILACAO_BOOK_PACK_FORMAT, parse: parseAssimilacaoBookPack },
  'triangle-agency': { format: TRIANGLE_BOOK_PACK_FORMAT, parse: parseTriangleBookPack },
  ordem2: { format: ORDEM2_BOOK_PACK_FORMAT, parse: parseOrdem2BookPack },
  'cyberpunk-red': { format: CYBERPUNK_BOOK_PACK_FORMAT, parse: parseCyberpunkBookPack },
} as const;

export const BOOK_READER_SYSTEMS = Object.keys(READERS) as (keyof typeof READERS)[];

/** Lê e valida um pacote de qualquer sistema. Lança se o arquivo não for um pacote. */
export function readBookPack(input: unknown): { pack: ReadBook; issues: ReadBookIssue[] } {
  const format =
    input && typeof input === 'object' ? (input as { format?: unknown }).format : undefined;
  const systemId = BOOK_READER_SYSTEMS.find((id) => READERS[id].format === format) ?? 'dnd5e';
  const { pack, issues } = READERS[systemId].parse(input);
  return {
    pack: {
      systemId,
      book: pack.book,
      entries: keepBookKeys(pack.book.id, pack.entries),
      ...('assets' in pack ? { assets: pack.assets } : {}),
    },
    issues,
  };
}

/** Remonta o arquivo de um livro importado antes de o original ser guardado. */
export function writeBookPack({ systemId, book, entries }: ReadBook): unknown {
  const reader = READERS[systemId as keyof typeof READERS];
  if (!reader) throw new Error(`Sistema sem leitor de livros: ${systemId}`);
  return { format: reader.format, version: 1, book, entries };
}
