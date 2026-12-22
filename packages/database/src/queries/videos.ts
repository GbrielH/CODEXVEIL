/**
 * Vídeos (cutscenes) da campanha. Aqui fica só o registro e o estado do que está tocando; o arquivo
 * mora no bucket privado do Cloudflare R2, e só o servidor do site assina os endereços.
 */
import { AppError } from '@codexveil/domain';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';

export const VIDEO_TYPES = ['video/mp4', 'video/webm'] as const;
export type VideoType = (typeof VIDEO_TYPES)[number];
/** Tamanho máximo de um vídeo (o banco recusa acima disso). */
export const VIDEO_MAX_BYTES = 500 * 1024 * 1024;
/** Espaço de vídeo do Codexveil inteiro (plano grátis do R2). */
export const VIDEO_TOTAL_BYTES = 10 * 1000 * 1000 * 1000;

export interface CampaignVideo {
  id: string;
  campaignId: string;
  sessionId: string | null;
  name: string;
  contentType: VideoType;
  sizeBytes: number;
  durationSeconds: number | null;
  thumbnail: string | null;
  /** `false` enquanto o envio não terminou. */
  ready: boolean;
  createdAt: string;
}

/** O que está tocando agora na campanha (posição já corrigida pela hora do banco). */
export interface Cutscene {
  runId: string;
  state: 'tocando' | 'pausada';
  position: number;
  duration: number | null;
  contentType: VideoType;
  objectKey: string;
}

const VIDEO_COLUMNS =
  'id, campaign_id, session_id, name, content_type, size_bytes, duration_seconds, thumbnail, status, created_at' as const;

const videoType = (value: string): VideoType =>
  value === 'video/webm' ? 'video/webm' : 'video/mp4';

interface VideoRow {
  id: string;
  campaign_id: string;
  session_id: string | null;
  name: string;
  content_type: string;
  size_bytes: number;
  duration_seconds: number | null;
  thumbnail: string | null;
  status: string;
  created_at: string;
}

const toVideo = (row: VideoRow): CampaignVideo => ({
  id: row.id,
  campaignId: row.campaign_id,
  sessionId: row.session_id,
  name: row.name,
  contentType: videoType(row.content_type),
  sizeBytes: Number(row.size_bytes),
  durationSeconds: row.duration_seconds,
  thumbnail: row.thumbnail,
  ready: row.status === 'pronto',
  createdAt: row.created_at,
});

/** Vídeos da campanha (só mestre: o RLS não entrega ao jogador). */
export async function listCampaignVideos(
  client: CodexveilClient,
  campaignId: string,
): Promise<CampaignVideo[]> {
  const { data, error } = await client
    .from('campaign_videos')
    .select(VIDEO_COLUMNS)
    .eq('campaign_id', campaignId)
    .order('created_at', { ascending: false });
  if (error) throw toAppError(error);
  return data.map(toVideo);
}

/** Os vídeos pedidos que existem nesta campanha (cards do Quadro). */
export async function listVideosById(
  client: CodexveilClient,
  campaignId: string,
  videoIds: readonly string[],
): Promise<CampaignVideo[]> {
  if (videoIds.length === 0) return [];
  const { data, error } = await client
    .from('campaign_videos')
    .select(VIDEO_COLUMNS)
    .eq('campaign_id', campaignId)
    .in('id', [...new Set(videoIds)]);
  if (error) throw toAppError(error);
  return data.map(toVideo);
}

/** Vídeos usados em algum quadro da campanha, ou só no quadro indicado. */
export async function listBoardVideoIds(
  client: CodexveilClient,
  campaignId: string,
  boardId?: string,
): Promise<Set<string>> {
  const query = client.from('campaign_boards').select('items').eq('campaign_id', campaignId);
  const { data, error } = await (boardId ? query.eq('id', boardId) : query);
  if (error) throw toAppError(error);
  const ids = new Set<string>();
  for (const { items } of data)
    for (const item of Array.isArray(items) ? items : [])
      if (
        item &&
        typeof item === 'object' &&
        'videoId' in item &&
        'type' in item &&
        item.type === 'video' &&
        typeof item.videoId === 'string'
      )
        ids.add(item.videoId);
  return ids;
}

/** Registro com a chave do arquivo (uso do servidor). */
export async function getCampaignVideo(
  client: CodexveilClient,
  videoId: string,
): Promise<(CampaignVideo & { objectKey: string }) | null> {
  const { data, error } = await client
    .from('campaign_videos')
    .select(`${VIDEO_COLUMNS}, object_key`)
    .eq('id', videoId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data ? { ...toVideo(data), objectKey: data.object_key } : null;
}

/** Abre o registro do vídeo antes do envio; o banco escolhe a chave do arquivo. */
export async function createCampaignVideo(
  client: CodexveilClient,
  input: {
    campaignId: string;
    sessionId: string | null;
    name: string;
    contentType: VideoType;
    sizeBytes: number;
  },
): Promise<{ id: string; objectKey: string }> {
  const { data, error } = await client
    .from('campaign_videos')
    .insert({
      campaign_id: input.campaignId,
      session_id: input.sessionId,
      name: input.name.trim(),
      content_type: input.contentType,
      size_bytes: input.sizeBytes,
      // `object_key` é do gatilho do banco: a permissão de coluna nem deixa mandar.
    } as never)
    .select('id, object_key')
    .single();
  if (error) throw toAppError(error);
  return { id: data.id, objectKey: data.object_key };
}

export async function updateCampaignVideo(
  client: CodexveilClient,
  videoId: string,
  changes: {
    name?: string;
    sessionId?: string | null;
    durationSeconds?: number | null;
    thumbnail?: string | null;
    ready?: true;
  },
): Promise<void> {
  const { data, error } = await client
    .from('campaign_videos')
    .update({
      ...(changes.name === undefined ? {} : { name: changes.name.trim() }),
      ...(changes.sessionId === undefined ? {} : { session_id: changes.sessionId }),
      ...(changes.durationSeconds === undefined
        ? {}
        : { duration_seconds: changes.durationSeconds }),
      ...(changes.thumbnail === undefined ? {} : { thumbnail: changes.thumbnail }),
      ...(changes.ready ? { status: 'pronto' } : {}),
    })
    .eq('id', videoId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/** Apaga o registro; a chave do arquivo vai para a lista de limpeza que o servidor esvazia. */
export async function deleteCampaignVideo(client: CodexveilClient, videoId: string): Promise<void> {
  const { data, error } = await client
    .from('campaign_videos')
    .delete()
    .eq('id', videoId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

export async function listVideoTrash(client: CodexveilClient): Promise<string[]> {
  const { data, error } = await client.rpc('list_video_trash');
  if (error) throw toAppError(error);
  return data ?? [];
}

export async function clearVideoTrash(
  client: CodexveilClient,
  keys: readonly string[],
): Promise<void> {
  const { error } = await client.rpc('clear_video_trash', { p_keys: [...keys] });
  if (error) throw toAppError(error);
}

export async function getVideoUsage(
  client: CodexveilClient,
  campaignId: string,
): Promise<{ campaign: number; total: number }> {
  const { data, error } = await client.rpc('video_storage_usage', { p_campaign_id: campaignId });
  if (error) throw toAppError(error);
  const usage = data as { campaign?: number; total?: number } | null;
  return { campaign: Number(usage?.campaign ?? 0), total: Number(usage?.total ?? 0) };
}

/** Dá play para a mesa inteira. */
export async function playCutscene(client: CodexveilClient, videoId: string): Promise<string> {
  const { data, error } = await client.rpc('play_cutscene', { p_video_id: videoId });
  if (error) throw toAppError(error);
  return data;
}

export async function controlCutscene(
  client: CodexveilClient,
  campaignId: string,
  runId: string,
  action: 'pausar' | 'retomar' | 'encerrar',
): Promise<void> {
  const { error } = await client.rpc('control_cutscene', {
    p_campaign_id: campaignId,
    p_run_id: runId,
    p_action: action,
  });
  if (error) throw toAppError(error);
}

/** Pausa, retoma ou fecha para a mesa, só se é este vídeo que está tocando. */
export async function controlCampaignVideo(
  client: CodexveilClient,
  videoId: string,
  action: 'pausar' | 'retomar' | 'encerrar',
): Promise<void> {
  const video = await getCampaignVideo(client, videoId);
  if (!video) throw new AppError('not_found', 'Este vídeo não existe mais.');
  const scene = await getCurrentCutscene(client, video.campaignId);
  if (scene?.objectKey !== video.objectKey)
    throw new AppError('conflict', 'Este vídeo não está tocando para a mesa agora.');
  await controlCutscene(client, video.campaignId, scene.runId, action);
}

export async function getCurrentCutscene(
  client: CodexveilClient,
  campaignId: string,
): Promise<Cutscene | null> {
  const { data, error } = await client.rpc('current_cutscene', { p_campaign_id: campaignId });
  if (error) throw toAppError(error);
  const row = data as {
    run_id: string;
    state: string;
    position: number;
    duration: number | null;
    content_type: string;
    object_key: string;
  } | null;
  if (!row) return null;
  return {
    runId: row.run_id,
    state: row.state === 'pausada' ? 'pausada' : 'tocando',
    position: Number(row.position),
    duration: row.duration === null ? null : Number(row.duration),
    contentType: videoType(row.content_type),
    objectKey: row.object_key,
  };
}
