/**
 * Organização da Biblioteca pelo mestre: grupos de NPCs/inimigos ("MaxTac") e pastas livres da aba
 * Personalizada (ficha, item, mapa, imagem ou anotação). O RLS só entrega ao mestre.
 */
import { AppError } from '@codexveil/domain';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';

export type LibraryFolderKind = 'grupo' | 'pasta';

export interface LibraryEntry {
  id: string;
  folderId: string;
  creatureId: string | null;
  characterId: string | null;
  itemId: string | null;
  mapId: string | null;
  imagePath: string | null;
  title: string;
  body: string;
  sortOrder: number;
}

export interface LibraryFolder {
  id: string;
  campaignId: string;
  kind: LibraryFolderKind;
  name: string;
  sortOrder: number;
  /** Grupo ou pasta em que este fica (um nível só); `null` = principal. */
  parentId: string | null;
  entries: LibraryEntry[];
}

/** O que entra numa pasta: uma referência da campanha, uma imagem ou uma anotação com título. */
export interface LibraryEntryInput {
  creatureId?: string;
  characterId?: string;
  itemId?: string;
  mapId?: string;
  imagePath?: string;
  title?: string;
  body?: string;
}

const ENTRY_COLUMNS =
  'id, folder_id, creature_id, character_id, item_id, map_id, image_path, title, body, sort_order' as const;

export async function listLibraryFolders(
  client: CodexveilClient,
  campaignId: string,
): Promise<LibraryFolder[]> {
  const [folders, entries] = await Promise.all([
    client
      .from('library_folders')
      .select('id, campaign_id, kind, name, sort_order, parent_id')
      .eq('campaign_id', campaignId)
      .order('sort_order')
      .order('name'),
    client
      .from('library_entries')
      .select(ENTRY_COLUMNS)
      .eq('campaign_id', campaignId)
      .order('sort_order')
      .order('created_at')
      .limit(3000),
  ]);
  if (folders.error) throw toAppError(folders.error);
  if (entries.error) throw toAppError(entries.error);
  return folders.data.map((row) => ({
    id: row.id,
    campaignId: row.campaign_id,
    kind: row.kind === 'pasta' ? 'pasta' : 'grupo',
    name: row.name,
    sortOrder: row.sort_order,
    parentId: row.parent_id,
    entries: entries.data
      .filter((entry) => entry.folder_id === row.id)
      .map((entry) => ({
        id: entry.id,
        folderId: entry.folder_id,
        creatureId: entry.creature_id,
        characterId: entry.character_id,
        itemId: entry.item_id,
        mapId: entry.map_id,
        imagePath: entry.image_path,
        title: entry.title,
        body: entry.body,
        sortOrder: entry.sort_order,
      })),
  }));
}

export async function createLibraryFolder(
  client: CodexveilClient,
  campaignId: string,
  input: { kind: LibraryFolderKind; name: string; sortOrder?: number; parentId?: string | null },
): Promise<string> {
  const { data, error } = await client
    .from('library_folders')
    .insert({
      campaign_id: campaignId,
      kind: input.kind,
      name: input.name.trim(),
      sort_order: input.sortOrder ?? 0,
      parent_id: input.parentId ?? null,
    })
    .select('id')
    .single();
  if (error) throw toAppError(error);
  return data.id;
}

export async function updateLibraryFolder(
  client: CodexveilClient,
  folderId: string,
  changes: { name?: string; sortOrder?: number; parentId?: string | null },
): Promise<void> {
  const { data, error } = await client
    .from('library_folders')
    .update({
      ...(changes.name === undefined ? {} : { name: changes.name.trim() }),
      ...(changes.sortOrder === undefined ? {} : { sort_order: changes.sortOrder }),
      ...(changes.parentId === undefined ? {} : { parent_id: changes.parentId }),
    })
    .eq('id', folderId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/** Apaga só a pasta: o que estava nela continua na Biblioteca, e os subgrupos viram principais. */
export async function deleteLibraryFolder(
  client: CodexveilClient,
  folderId: string,
): Promise<void> {
  const { data, error } = await client
    .from('library_folders')
    .delete()
    .eq('id', folderId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/** Põe na pasta (`null` se já estava nela). Num grupo, a ficha sai do grupo anterior. */
export async function addLibraryEntry(
  client: CodexveilClient,
  folder: { id: string; campaignId: string },
  input: LibraryEntryInput,
): Promise<string | null> {
  const { data, error } = await client
    .from('library_entries')
    .insert({
      folder_id: folder.id,
      campaign_id: folder.campaignId,
      creature_id: input.creatureId ?? null,
      character_id: input.characterId ?? null,
      item_id: input.itemId ?? null,
      map_id: input.mapId ?? null,
      image_path: input.imagePath ?? null,
      title: input.title?.trim() ?? '',
      body: input.body?.trim() ?? '',
    })
    .select('id')
    .single();
  if (error?.code === '23505') return null;
  if (error) throw toAppError(error);
  return data.id;
}

/** Move para outra pasta da mesma campanha, ou muda o título e o texto. */
export async function updateLibraryEntry(
  client: CodexveilClient,
  entryId: string,
  changes: { folderId?: string; title?: string; body?: string; sortOrder?: number },
): Promise<void> {
  const { data, error } = await client
    .from('library_entries')
    .update({
      ...(changes.folderId === undefined ? {} : { folder_id: changes.folderId }),
      ...(changes.title === undefined ? {} : { title: changes.title.trim() }),
      ...(changes.body === undefined ? {} : { body: changes.body.trim() }),
      ...(changes.sortOrder === undefined ? {} : { sort_order: changes.sortOrder }),
    })
    .eq('id', entryId)
    .select('id');
  if (error?.code === '23505') {
    // Já estava na pasta de destino: basta tirar da antiga.
    await removeLibraryEntry(client, entryId);
    return;
  }
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

export async function removeLibraryEntry(client: CodexveilClient, entryId: string): Promise<void> {
  const { data, error } = await client
    .from('library_entries')
    .delete()
    .eq('id', entryId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}
