/**
 * Quadros livres da campanha (canvas do mestre com blocos arrastáveis). O conteúdo é uma lista
 * JSON validada no editor; o banco limita o tamanho e garante que só o mestre lê e altera.
 */
import { AppError } from '@codexveil/domain';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import type { Json } from '../types.gen';

export interface BoardSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface Board extends BoardSummary {
  campaignId: string;
  sessionId: string | null;
  items: unknown[];
  version: number;
}

/** Quadros de uma sessão (o mestre planeja cada sessão no quadro dela). */
export async function listBoards(client: CodexveilClient, campaignId: string, sessionId: string): Promise<BoardSummary[]> {
  const { data, error } = await client
    .from('campaign_boards')
    .select('id, title, updated_at')
    .eq('campaign_id', campaignId)
    .eq('session_id', sessionId)
    .order('created_at');
  if (error) throw toAppError(error);
  return data.map((row) => ({ id: row.id, title: row.title, updatedAt: row.updated_at }));
}

/** Quadros da sessão com os cartões, para listar destinos dos botões de ramificação. */
export async function listBoardsWithItems(
  client: CodexveilClient,
  sessionId: string,
): Promise<{ id: string; title: string; items: unknown[] }[]> {
  const { data, error } = await client
    .from('campaign_boards')
    .select('id, title, items')
    .eq('session_id', sessionId)
    .order('created_at');
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    items: Array.isArray(row.items) ? row.items : [],
  }));
}

export async function getBoard(client: CodexveilClient, boardId: string): Promise<Board | null> {
  const { data, error } = await client
    .from('campaign_boards')
    .select('id, campaign_id, session_id, title, items, version, updated_at')
    .eq('id', boardId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;
  return {
    id: data.id,
    campaignId: data.campaign_id,
    sessionId: data.session_id,
    title: data.title,
    items: Array.isArray(data.items) ? data.items : [],
    version: data.version,
    updatedAt: data.updated_at,
  };
}

/** Só o número da versão: diz se vale a pena buscar o quadro inteiro. `null` = apagado. */
export async function getBoardVersion(
  client: CodexveilClient,
  boardId: string,
): Promise<number | null> {
  const { data, error } = await client
    .from('campaign_boards')
    .select('version')
    .eq('id', boardId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data?.version ?? null;
}

export async function createBoard(client: CodexveilClient, campaignId: string, sessionId: string, title: string): Promise<string> {
  const { data, error } = await client
    .from('campaign_boards')
    .insert({ campaign_id: campaignId, session_id: sessionId, title })
    .select('id')
    .single();
  if (error) throw toAppError(error);
  return data.id;
}

/**
 * Grava o conteúdo se ninguém salvou antes (mesma `version`); devolve a nova versão. Outra aba
 * do mestre que salvou no meio gera um conflito, em vez de apagar o trabalho dela.
 */
export async function saveBoardItems(
  client: CodexveilClient,
  boardId: string,
  items: readonly unknown[],
  version: number,
): Promise<number> {
  const { data, error } = await client
    .from('campaign_boards')
    .update({ items: items as unknown as Json, version: version + 1 })
    .eq('id', boardId)
    .eq('version', version)
    .select('version')
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) throw new AppError('conflict', 'O quadro mudou enquanto você salvava. Leia a versão atual e tente de novo.');
  return data.version;
}

export async function updateBoard(
  client: CodexveilClient,
  boardId: string,
  changes: { title: string },
): Promise<void> {
  const { error } = await client.from('campaign_boards').update(changes).eq('id', boardId);
  if (error) throw toAppError(error);
}

export async function deleteBoard(client: CodexveilClient, boardId: string): Promise<void> {
  const { error } = await client.from('campaign_boards').delete().eq('id', boardId);
  if (error) throw toAppError(error);
}
