/**
 * Livros importados pelo usuário (`book_packs`) e o conteúdo deles (`book_entries`).
 *
 * O dono importa o pacote do próprio exemplar; a validação do conteúdo fica no módulo do
 * sistema (`parseBookPack` em `@codexveil/rpg-systems`). Aqui só há leitura e gravação. O RLS
 * deixa a mesa ler os livros que o dono liberou nas campanhas dele.
 */
import { fixBookOrdinals, fixBookOrdinalsDeep } from '@codexveil/domain';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import type { Json, Tables } from '../types.gen';
import { uploadBookAssets, type BookAssetInput } from './book-assets';
import { removeBookSourcePath, uploadBookSource, type BookSourceFile } from './book-sources';

export interface BookPackSummary {
  id: string;
  ownerId: string;
  /** Sistema de RPG do livro (`dnd5e`, `tormenta20`). */
  systemId: string;
  bookKey: string;
  name: string;
  category: string;
  edition: string;
  origin: string;
  /** Quantidade de entradas por tipo (`spell`, `monster`…): só os tipos que a pessoa pode ler. */
  entryCounts: Record<string, number>;
  isReady: boolean;
  updatedAt: string;
  /** Versão do leitor que gerou o conteúdo (`BOOK_PARSER_VERSIONS`). */
  parserVersion: number;
  /** Versão do conteúdo mostrada ao dono. */
  dataVersion: number;
  /** Versão do leitor desfeita pelo dono (não é reaplicada sozinha). */
  heldParserVersion: number | null;
  /** O dono voltou uma atualização e ainda não a aceitou de novo. */
  updatesHeld: boolean;
}

export interface BookEntryRow {
  id: string;
  packId: string;
  kind: string;
  key: string;
  name: string;
  data: Json;
  sortOrder: number;
}

const PACK_COLUMNS =
  'id, owner_id, system_id, book_key, name, category, edition, origin, is_ready, updated_at, parser_version, data_version, held_parser_version, held_patch_version, held_edition_version, book_entry_counts(kind, total)' as const;

type PackRow = Pick<
  Tables<'book_packs'>,
  | 'id'
  | 'owner_id'
  | 'system_id'
  | 'book_key'
  | 'name'
  | 'category'
  | 'edition'
  | 'origin'
  | 'is_ready'
  | 'updated_at'
  | 'parser_version'
  | 'data_version'
  | 'held_parser_version'
  | 'held_patch_version'
  | 'held_edition_version'
> & { book_entry_counts: Pick<Tables<'book_entry_counts'>, 'kind' | 'total'>[] };

function toPack(row: PackRow): BookPackSummary {
  return {
    id: row.id,
    ownerId: row.owner_id,
    systemId: row.system_id,
    bookKey: row.book_key,
    name: row.name,
    category: row.category,
    edition: row.edition,
    origin: row.origin,
    entryCounts: Object.fromEntries(row.book_entry_counts.map(({ kind, total }) => [kind, total])),
    isReady: row.is_ready,
    updatedAt: row.updated_at,
    parserVersion: row.parser_version,
    dataVersion: row.data_version,
    heldParserVersion: row.held_parser_version,
    updatesHeld:
      row.held_parser_version !== null ||
      row.held_patch_version !== null ||
      row.held_edition_version !== null,
  };
}

/** Livros importados pelo usuário (prontos ou não), em ordem alfabética. */
export async function listMyBookPacks(
  client: CodexveilClient,
  ownerId: string,
): Promise<BookPackSummary[]> {
  const { data, error } = await client
    .from('book_packs')
    .select(PACK_COLUMNS)
    .eq('owner_id', ownerId)
    .order('name');
  if (error) throw toAppError(error);
  return data.map(toPack);
}

/**
 * Livros prontos do dono da campanha entre os liberados (`bookKeys`), na ordem de `bookKeys`.
 * Livros que o dono apagou (ou que o usuário não pode ver) simplesmente não voltam.
 */
export async function listCampaignBookPacks(
  client: CodexveilClient,
  ownerId: string,
  bookKeys: readonly string[],
): Promise<BookPackSummary[]> {
  if (bookKeys.length === 0) return [];
  const { data, error } = await client
    .from('book_packs')
    .select(PACK_COLUMNS)
    .eq('owner_id', ownerId)
    .eq('is_ready', true)
    .in('book_key', [...bookKeys]);
  if (error) throw toAppError(error);
  return data.map(toPack).sort((a, b) => bookKeys.indexOf(a.bookKey) - bookKeys.indexOf(b.bookKey));
}

export async function getBookPack(
  client: CodexveilClient,
  packId: string,
): Promise<BookPackSummary | null> {
  const { data, error } = await client
    .from('book_packs')
    .select(PACK_COLUMNS)
    .eq('id', packId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data ? toPack(data) : null;
}

export async function deleteBookPack(client: CodexveilClient, packId: string): Promise<void> {
  const { data, error } = await client.rpc('remove_book_pack', { p_pack_id: packId });
  if (error) throw toAppError(error);
  await removeBookSourcePath(client, data);
}

const PAGE = 1000;

/**
 * Livros com conteúdo idêntico guardam as entradas uma vez só (`content_pack_id`): devolve, para
 * cada livro pedido, o livro onde estão as entradas.
 */
export async function contentPackIds(
  client: CodexveilClient,
  packIds: readonly string[],
): Promise<Map<string, string>> {
  const map = new Map(packIds.map((id) => [id, id]));
  if (packIds.length === 0) return map;
  const { data, error } = await client
    .from('book_packs')
    .select('id, content_pack_id')
    .in('id', [...packIds]);
  if (error) throw toAppError(error);
  for (const row of data ?? []) if (row.content_pack_id) map.set(row.id, row.content_pack_id);
  return map;
}

/** Repete as entradas do conteúdo para cada livro pedido que aponta para ele. */
function spreadToPacks<T extends { packId: string }>(
  rows: readonly T[],
  map: Map<string, string>,
): T[] {
  const result: T[] = [];
  for (const [packId, contentId] of map) {
    for (const row of rows) if (row.packId === contentId) result.push({ ...row, packId });
  }
  return result;
}

/** Lê todas as linhas de uma consulta paginada (o PostgREST devolve no máximo 1000 por vez). */
export async function readAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw toAppError(error);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

/** Entradas completas dos livros indicados, dos tipos pedidos (ex.: os usados na criação de personagens). */
export async function listBookEntries(
  client: CodexveilClient,
  packIds: readonly string[],
  kinds: readonly string[],
  original = false,
): Promise<BookEntryRow[]> {
  if (packIds.length === 0 || kinds.length === 0) return [];
  const map = await contentPackIds(client, packIds);
  const ids = [...new Set(map.values())];
  const rows = await readAll<Tables<'book_entries'>>((from, to) => {
    if (!original && kinds.some((kind) => kind === 'cp_cyberware' || kind === 'cp_role'))
      return client
        .rpc('cp_book_rows', { p_pack_ids: ids, p_kinds: [...kinds] })
        .order('pack_id')
        .order('kind')
        .order('sort_order')
        .order('key')
        .range(from, to);
    return client
      .from('book_entries')
      .select('id, pack_id, kind, key, name, data, sort_order')
      .in('pack_id', ids)
      .in('kind', [...kinds])
      .order('pack_id')
      .order('kind')
      .order('sort_order')
      .order('key')
      .range(from, to);
  });
  return spreadToPacks(
    rows.map((row) => ({
      id: row.id,
      packId: row.pack_id,
      kind: row.kind,
      key: row.key,
      name: fixBookOrdinals(row.name),
      data: fixBookOrdinalsDeep(row.data),
      sortOrder: row.sort_order,
    })),
    map,
  );
}

export interface BookEntryListing {
  id: string;
  packId: string;
  kind: string;
  key: string;
  name: string;
  sortOrder: number;
  /** Campos curtos para listas: capítulo e página (texto), ND e tipo (monstros), raridade (itens), círculo (magias). */
  meta: Record<string, string>;
}

const META_FIELDS: Record<string, string> = {
  section: 'chapter:data->>chapter, page:data->>page',
  // D&D (cr, size, rarity, level) e Tormenta20 (challenge, itemKind, price, circle, spellType, group…).
  monster: 'cr:data->>cr, type:data->>type, size:data->>size, challenge:data->>challenge',
  magic_item: 'rarity:data->>rarity, type:data->>type, itemKind:data->>kind, price:data->>price',
  spell: 'level:data->>level, school:data->>school, circle:data->>circle, spellType:data->>type',
  subclass: 'classId:data->>classId',
  class_option: 'classId:data->>classId, level:data->>level',
  feat: 'category:data->>category, group:data->>group, prerequisite:data->>prerequisite',
  deity: 'energy:data->>energy',
  equipment: 'group:data->>group, category:data->>category, price:data->>price',
  species: 'size:data->>size',
  // Cyberpunk RED: `gearKind` é o código do tipo ou do grupo (a tela traduz).
  cp_gear: 'gearKind:data->>type, cost:data->>cost',
  cp_cyberware: 'gearKind:data->>group, cost:data->>cost',
  cp_program: 'cost:data->>cost',
};

/** Lista leve (sem o conteúdo) de um tipo de entrada, para índices e buscas. */
export async function listBookEntryIndex(
  client: CodexveilClient,
  packIds: readonly string[],
  kind: string,
): Promise<BookEntryListing[]> {
  if (packIds.length === 0) return [];
  if (kind === 'cp_cyberware' || kind === 'cp_role') {
    const rows = await listBookEntries(client, packIds, [kind]);
    return rows.map(({ id, packId, key, name, sortOrder, data }) => {
      const entry = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
      const meta: Record<string, string> = {};
      if (typeof entry.group === 'string') meta.gearKind = entry.group;
      if (typeof entry.cost === 'number') meta.cost = String(entry.cost);
      return { id, packId, kind, key, name, sortOrder, meta };
    });
  }
  const extra = META_FIELDS[kind];
  const map = await contentPackIds(client, packIds);
  const rows = await readAll((from, to) =>
    client
      .from('book_entries')
      .select(`id, pack_id, kind, key, name, sort_order${extra ? `, ${extra}` : ''}`)
      .in('pack_id', [...new Set(map.values())])
      .eq('kind', kind)
      .order('pack_id')
      .order('sort_order')
      .order('name')
      .range(from, to),
  );
  const listing = (rows as unknown as Record<string, unknown>[]).map((row) => {
    const meta: Record<string, string> = {};
    for (const [field, value] of Object.entries(row)) {
      if (['id', 'pack_id', 'kind', 'key', 'name', 'sort_order'].includes(field)) continue;
      if (typeof value === 'string' || typeof value === 'number') meta[field] = String(value);
    }
    return {
      id: String(row.id),
      packId: String(row.pack_id),
      kind: String(row.kind),
      key: String(row.key),
      name: String(row.name),
      sortOrder: Number(row.sort_order),
      meta,
    };
  });
  return spreadToPacks(listing, map);
}

/** Trecho de livro achado para uma pergunta (o RLS e `kinds` limitam o que a pessoa pode ler). */
export interface BookPassage {
  packId: string;
  kind: string;
  name: string;
  data: unknown;
  /** Total antes do recorte, quando a busca pede uma página. */
  total?: number;
}

/** Entradas dos livros que mais falam da pergunta, da mais próxima à menos. */
export async function searchBookEntries(
  client: CodexveilClient,
  packIds: readonly string[],
  kinds: readonly string[],
  question: string,
  limit = 6,
  offset?: number,
): Promise<BookPassage[]> {
  if (packIds.length === 0 || kinds.length === 0 || !question.trim()) return [];
  const map = await contentPackIds(client, packIds);
  const args = {
    p_pack_ids: [...new Set(map.values())],
    p_kinds: [...kinds],
    p_question: question,
    p_limit: limit,
  };
  const { data, error } =
    offset === undefined
      ? await client.rpc('search_book_entries', args)
      : await client.rpc('search_book_entries_page', { ...args, p_offset: offset });
  if (error) throw toAppError(error);
  // O gerador de tipos não descreve funções que devolvem tabela: o formato é o da migração.
  const rows = data as {
    pack_id: string;
    kind: string;
    name: string;
    data: Json;
    total?: number;
  }[];
  return rows.map((row) => ({
    packId: row.pack_id,
    kind: row.kind,
    name: fixBookOrdinals(row.name),
    data: fixBookOrdinalsDeep(row.data),
    ...(row.total === undefined ? {} : { total: Number(row.total) }),
  }));
}

export async function getBookEntry(
  client: CodexveilClient,
  packId: string,
  kind: string,
  key: string,
): Promise<BookEntryRow | null> {
  if (kind === 'cp_cyberware' || kind === 'cp_role') {
    const rows = await listBookEntries(client, [packId], [kind]);
    return rows.find((entry) => entry.key === key) ?? null;
  }
  const contentId = (await contentPackIds(client, [packId])).get(packId) ?? packId;
  const { data, error } = await client
    .from('book_entries')
    .select('id, pack_id, kind, key, name, data, sort_order')
    .eq('pack_id', contentId)
    .eq('kind', kind)
    .eq('key', key)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data
    ? {
        id: data.id,
        packId,
        kind: data.kind,
        key: data.key,
        name: fixBookOrdinals(data.name),
        data: fixBookOrdinalsDeep(data.data),
        sortOrder: data.sort_order,
      }
    : null;
}

// ----------------------------------------------------------------------------- Importação

export interface BookImportInput {
  /** Sistema do pacote; padrão `dnd5e` (pacotes antigos). */
  systemId?: string;
  book: { id: string; name: string; category: string; edition: string; origin: string };
  entries: readonly { kind: string; key: string; name: string; data: unknown }[];
  /** Versão do leitor que produziu `entries`. */
  parserVersion?: number;
  /** Arquivo original, guardado na área privada do usuário para reprocessar depois. */
  source?: BookSourceFile;
  /** Imagens identificadas pelo conteúdo, compartilhadas entre exemplares. */
  assets?: readonly BookAssetInput[];
}

/** Uma edição por chamada. Cada livro com erro conta uma vez por visita. */
export async function applyMyBookPatches(
  client: CodexveilClient,
  failedIds = new Set<string>(),
): Promise<{ changed: number; failed: number }> {
  const result = { changed: 0, failed: 0 };
  for (let round = 0; round < 12; round += 1) {
    try {
      const { data, error } = await client.rpc('apply_my_book_patches_report', {
        p_skip: [...failedIds],
      });
      if (error) throw error;
      const report = data as { changed: number; failed: number; failedIds: string[] };
      for (const id of report.failedIds) failedIds.add(id);
      result.failed += report.failed;
      result.changed += report.changed;
      if (report.changed === 0) break;
    } catch (failure) {
      console.warn('[codexveil] as atualizações publicadas não foram aplicadas', failure);
      result.failed += 1;
      break;
    }
  }
  return result;
}

/** Tamanho máximo aproximado de cada lote enviado (o corpo das requisições tem limite). */
const BATCH_BYTES = 900_000;
const BATCH_ROWS = 400;

export interface BookEntryBatchRow {
  kind: string;
  key: string;
  name: string;
  data: Json;
  sort_order: number;
}

/** Divide as entradas em lotes que cabem numa requisição. */
export function* bookEntryBatches(
  entries: BookImportInput['entries'],
): Generator<BookEntryBatchRow[]> {
  let batch: BookEntryBatchRow[] = [];
  let bytes = 0;
  for (const [index, entry] of entries.entries()) {
    const data = (entry.data ?? {}) as Json;
    const size = JSON.stringify(data).length + entry.name.length + 100;
    if (batch.length > 0 && (bytes + size > BATCH_BYTES || batch.length >= BATCH_ROWS)) {
      yield batch;
      batch = [];
      bytes = 0;
    }
    batch.push({ kind: entry.kind, key: entry.key, name: entry.name, data, sort_order: index });
    bytes += size;
  }
  if (batch.length > 0) yield batch;
}

/** Prepara o arquivo e as entradas. O banco troca o exemplar inteiro de uma vez. */
export async function importBookPack(
  client: CodexveilClient,
  ownerId: string,
  input: BookImportInput,
  onProgress?: (done: number, total: number) => void,
): Promise<BookPackSummary> {
  const systemId = input.systemId ?? 'dnd5e';
  const assets = input.assets ?? [];
  const total = input.entries.length + assets.length;
  const { data: token, error } = await client.rpc('begin_book_import', {
    p_owner_id: ownerId,
    p_system_id: systemId,
    p_book: input.book,
    p_total: input.entries.length,
    p_has_source: Boolean(input.source),
  });
  if (error) throw toAppError(error);

  let committed: { pack: PackRow; oldPath: string | null };
  try {
    let done = 0;
    onProgress?.(done, total);
    const source = input.source
      ? await uploadBookSource(client, ownerId, token, input.source)
      : null;

    for (const batch of bookEntryBatches(input.entries)) {
      const { error: stageError } = await client.rpc('stage_book_import', {
        p_token: token,
        p_entries: batch as unknown as Json,
      });
      if (stageError) throw toAppError(stageError);
      done += batch.length;
      onProgress?.(done, total);
    }

    if (assets.length > 0) {
      await uploadBookAssets(client, systemId, input.book.id, assets, (uploaded) =>
        onProgress?.(done + uploaded, total),
      );
    }

    const { data, error: commitError } = await client.rpc('commit_book_import', {
      p_token: token,
      p_parser_version: input.parserVersion ?? 1,
      p_source: source,
    });
    if (commitError) throw toAppError(commitError);
    committed = data as unknown as { pack: PackRow; oldPath: string | null };
  } catch (failure) {
    try {
      // Se a confirmação já venceu, o banco não devolve caminho para apagar.
      const { data: path, error: cancelError } = await client.rpc('cancel_book_import', {
        p_token: token,
      });
      if (cancelError) throw cancelError;
      await removeBookSourcePath(client, path);
    } catch (cleanupError) {
      console.warn('[codexveil] não foi possível cancelar a importação', cleanupError);
    }
    throw failure;
  }

  await removeBookSourcePath(client, committed.oldPath);
  await applyMyBookPatches(client);
  return toPack(committed.pack);
}
