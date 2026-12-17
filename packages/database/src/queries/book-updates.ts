/**
 * Atualização automática dos livros já importados. Roda com a sessão do dono, no site e no app:
 * lê o arquivo que ele guardou com o leitor atual e troca o conteúdo numa transação do banco.
 * A errata (`book_patches`) é aplicada só pelo banco; nada dela chega aqui.
 */
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import type { Json } from '../types.gen';
import { readBookSource, saveBookSource } from './book-sources';
import {
  bookEntryBatches,
  contentPackIds,
  listMyBookPacks,
  readAll,
  type BookImportInput,
  type BookPackSummary,
} from './books';

type BookFile = Required<Pick<BookImportInput, 'systemId' | 'book' | 'entries'>>;

/** Leitor de pacotes (`@codexveil/rpg-systems/book-reader`), recebido para não criar dependência. */
export interface BookFileReader {
  readBookPack(input: unknown): { pack: BookFile };
  writeBookPack(pack: BookFile): unknown;
}

/** Livros cujo conteúdo foi gerado por um leitor anterior ao atual. */
export function outdatedBookPacks(
  packs: readonly BookPackSummary[],
  versions: Readonly<Record<string, number>>,
): BookPackSummary[] {
  return packs.filter(
    (pack) =>
      pack.isReady &&
      (versions[pack.systemId] ?? 0) > Math.max(pack.parserVersion, pack.heldParserVersion ?? 0),
  );
}

/** Conteúdo atual do livro no banco. */
async function storedEntries(client: CodexveilClient, pack: BookPackSummary) {
  const contentId = (await contentPackIds(client, [pack.id])).get(pack.id) ?? pack.id;
  return readAll((from, to) =>
    client
      .from('book_entries')
      .select('kind, key, name, data')
      .eq('pack_id', contentId)
      .order('sort_order')
      .order('kind')
      .order('key')
      .range(from, to),
  );
}

/**
 * A leitura nova diz o mesmo que está gravado: só difere em campos novos vazios (o leitor passou a
 * conhecer o campo) ou em espaços nas pontas. Sem isso, a pessoa receberia o aviso de centenas de
 * registros "corrigidos" que não mudaram.
 */
function sameContent(stored: unknown, read: unknown): boolean {
  if (stored === undefined)
    return (
      read === '' || read === null || (typeof read === 'object' && Object.keys(read).length === 0)
    );
  if (typeof stored === 'string' && typeof read === 'string') return stored.trim() === read.trim();
  if (!stored || !read || typeof stored !== 'object' || typeof read !== 'object')
    return stored === read;
  if (Array.isArray(stored) !== Array.isArray(read)) return false;
  if (Array.isArray(stored) && stored.length !== (read as unknown[]).length) return false;
  const [before, after] = [stored, read] as Record<string, unknown>[];
  return [...new Set([...Object.keys(before!), ...Object.keys(after!)])].every((key) =>
    sameContent(before![key], after![key]),
  );
}

/** Livro importado antes de o original ser guardado: remonta o arquivo do conteúdo da conta. */
async function rebuildSource(
  client: CodexveilClient,
  pack: BookPackSummary,
  entries: BookFile['entries'],
  reader: BookFileReader,
): Promise<string> {
  const { bookKey: id, name, category, edition, origin, systemId } = pack;
  const text = JSON.stringify(
    reader.writeBookPack({ systemId, book: { id, name, category, edition, origin }, entries }),
  );
  await saveBookSource(client, pack.ownerId, pack.id, {
    fileName: `${id}.book.json`,
    bytes: new TextEncoder().encode(text).buffer,
    reconstructed: true,
  });
  return text;
}

/** Reprocessa um livro. Devolve `true` se o conteúdo mudou. */
export async function reprocessBookPack(
  client: CodexveilClient,
  pack: BookPackSummary,
  parserVersion: number,
  reader: BookFileReader,
): Promise<boolean> {
  const { data, error } = await client.rpc('begin_book_update', {
    p_pack_id: pack.id,
    p_parser_version: parserVersion,
  });
  if (error) throw toAppError(error);
  const token = data as string | null;
  if (!token) return false;
  try {
    const current = await storedEntries(client, pack);
    const text =
      (await readBookSource(client, pack.id)) ??
      (await rebuildSource(client, pack, current, reader));
    const { pack: file } = reader.readBookPack(JSON.parse(text) as unknown);
    const stored = new Map(current.map((entry) => [`${entry.kind}:${entry.key}`, entry]));
    const entries = file.entries.map((entry) => {
      const before = stored.get(`${entry.kind}:${entry.key}`);
      // `JSON` tira os campos `undefined`, que o banco também não guarda.
      const data = JSON.parse(JSON.stringify(entry.data ?? {})) as unknown;
      return before && before.name === entry.name && sameContent(before.data, data)
        ? { ...entry, data: before.data }
        : entry;
    });
    for (const batch of bookEntryBatches(entries)) {
      const { error: stageError } = await client.rpc('stage_book_update', {
        p_token: token,
        p_entries: batch as unknown as Json,
      });
      if (stageError) throw toAppError(stageError);
    }
    const { data: revision, error: commitError } = await client.rpc('commit_book_update', {
      p_token: token,
    });
    if (commitError) throw toAppError(commitError);
    return Boolean(revision as string | null);
  } catch (failure) {
    // O conteúdo anterior continua valendo; libera o livro para a próxima tentativa.
    await client.rpc('cancel_book_update', { p_token: token });
    throw failure;
  }
}

/**
 * Deixa os livros do usuário em dia: errata pendente e reprocessamento. Um livro com erro não
 * impede os outros. `loadReader` só é chamado quando há algo a reprocessar (o leitor é pesado).
 */
export async function updateMyBooks(
  client: CodexveilClient,
  ownerId: string,
  versions: Readonly<Record<string, number>>,
  loadReader: () => Promise<BookFileReader>,
): Promise<{ changed: number; failed: number }> {
  const result = { changed: 0, failed: 0 };
  const packs = await listMyBookPacks(client, ownerId);
  if (packs.length === 0) return result;
  const { data: patched, error } = await client.rpc('apply_my_book_patches');
  if (error) {
    console.warn('[codexveil] a errata dos livros não foi aplicada', error);
    result.failed += 1;
  } else result.changed += patched;
  const outdated = outdatedBookPacks(packs, versions);
  if (outdated.length === 0) return result;
  const reader = await loadReader();
  for (const pack of outdated) {
    try {
      if (await reprocessBookPack(client, pack, versions[pack.systemId] ?? 1, reader))
        result.changed += 1;
    } catch (failure) {
      console.warn(`[codexveil] o livro ${pack.bookKey} não foi atualizado`, failure);
      result.failed += 1;
    }
  }
  return result;
}

// ------------------------------------------------------------------------------ Histórico

export interface BookRevisionItem {
  kind: string;
  key: string;
  name: string;
  isNew: boolean;
  /** Campos alterados; `from`/`to` só em números (null = não havia valor). */
  fields: { field: string; from?: number | null; to?: number | null }[];
}

export interface BookRevision {
  id: string;
  packId: string;
  bookName: string;
  version: number;
  fromVersion: number;
  added: number;
  changed: number;
  /** Entradas que o leitor novo não trouxe e foram mantidas para não quebrar fichas. */
  kept: number;
  notes: string[];
  items: BookRevisionItem[];
  undoable: boolean;
  undone: boolean;
  seen: boolean;
  createdAt: string;
}

/** Atualizações dos livros do usuário, da mais nova para a mais antiga. */
export async function listMyBookRevisions(
  client: CodexveilClient,
  options: { unseenOnly?: boolean } = {},
): Promise<BookRevision[]> {
  let query = client
    .from('book_revisions')
    .select(
      'id, pack_id, version, from_version, summary, undoable, undone_at, seen_at, created_at, book_packs(name)',
    )
    .order('created_at', { ascending: false })
    .order('version', { ascending: false })
    .limit(200);
  if (options.unseenOnly) query = query.is('seen_at', null).is('undone_at', null);
  const { data, error } = await query;
  if (error) throw toAppError(error);
  return data.map((row) => {
    // Formato gravado pelo banco (`private.apply_book_staging`).
    const summary = row.summary as unknown as Pick<
      BookRevision,
      'added' | 'changed' | 'kept' | 'notes' | 'items'
    >;
    return {
      id: row.id,
      packId: row.pack_id,
      bookName: row.book_packs?.name ?? 'Livro',
      version: row.version,
      fromVersion: row.from_version,
      added: summary.added,
      changed: summary.changed,
      kept: summary.kept,
      notes: summary.notes,
      items: summary.items,
      undoable: row.undoable,
      undone: row.undone_at !== null,
      seen: row.seen_at !== null,
      createdAt: row.created_at,
    };
  });
}

/** "2 registros corrigidos e 1 novo." */
export function describeBookRevision(revision: Pick<BookRevision, 'added' | 'changed'>): string {
  const parts: string[] = [];
  if (revision.changed)
    parts.push(
      revision.changed === 1 ? '1 registro corrigido' : `${revision.changed} registros corrigidos`,
    );
  if (revision.added)
    parts.push(revision.added === 1 ? '1 registro novo' : `${revision.added} registros novos`);
  return `${parts.join(' e ')}.`;
}

export async function markBookUpdatesSeen(client: CodexveilClient): Promise<void> {
  const { error } = await client.rpc('mark_book_updates_seen');
  if (error) throw toAppError(error);
}

/** Volta a última atualização do livro; ela só volta com `resumeBookUpdates` ou versão mais nova. */
export async function rollbackBookUpdate(client: CodexveilClient, packId: string): Promise<void> {
  const { error } = await client.rpc('rollback_book_update', { p_pack_id: packId });
  if (error) throw toAppError(error);
}

export async function resumeBookUpdates(client: CodexveilClient, packId: string): Promise<void> {
  const { error } = await client.rpc('resume_book_updates', { p_pack_id: packId });
  if (error) throw toAppError(error);
}
