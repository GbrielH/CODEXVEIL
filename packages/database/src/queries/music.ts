/**
 * Música da mesa pelo Spotify. O banco guarda só a faixa e a posição; cada participante toca na
 * própria conta. A conexão (`sealed`) já chega cifrada do servidor do site.
 */
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  coverUrl: string | null;
  durationMs: number;
}

export interface CampaignMusic extends MusicTrack {
  runId: string;
  sessionId: string | null;
  state: 'tocando' | 'pausada';
  /** Posição agora, pela hora do banco. Negativa logo depois do play: a folga para todos carregarem. */
  positionMs: number;
}

export type SpotifyStatus = 'ok' | 'sem_premium' | 'sem_aparelho' | 'reconectar';

/** O que está tocando, ou `null` (nada, parada ou a faixa já acabou). */
export async function getCampaignMusic(
  client: CodexveilClient,
  campaignId: string,
): Promise<CampaignMusic | null> {
  const { data, error } = await client.rpc('current_music', { p_campaign_id: campaignId });
  if (error) throw toAppError(error);
  const row = data as {
    run_id: string;
    session_id: string | null;
    track_id: string;
    title: string;
    artist: string;
    cover_url: string | null;
    duration_ms: number;
    state: string;
    position_ms: number;
  } | null;
  if (!row) return null;
  return {
    runId: row.run_id,
    sessionId: row.session_id,
    id: row.track_id,
    title: row.title,
    artist: row.artist,
    coverUrl: row.cover_url,
    durationMs: row.duration_ms,
    state: row.state === 'pausada' ? 'pausada' : 'tocando',
    positionMs: Number(row.position_ms),
  };
}

/** Toca a faixa para a mesa (só o mestre). */
export async function playCampaignMusic(
  client: CodexveilClient,
  input: { campaignId: string; sessionId: string | null; track: MusicTrack; positionMs?: number },
): Promise<string> {
  const { track } = input;
  const { data, error } = await client.rpc('play_music', {
    p_campaign_id: input.campaignId,
    p_session_id: input.sessionId as string,
    p_track_id: track.id,
    p_title: track.title.slice(0, 300),
    p_artist: track.artist.slice(0, 300),
    p_cover_url: track.coverUrl as string,
    p_duration_ms: track.durationMs,
    p_position_ms: input.positionMs ?? 0,
  });
  if (error) throw toAppError(error);
  return data;
}

export async function controlCampaignMusic(
  client: CodexveilClient,
  campaignId: string,
  action: 'pausar' | 'retomar' | 'parar',
): Promise<void> {
  const { error } = await client.rpc('control_music', {
    p_campaign_id: campaignId,
    p_action: action,
  });
  if (error) throw toAppError(error);
}

/** Quem está na Call e ainda precisa conectar o Spotify (só o mestre recebe; os demais, vazio). */
export async function listCallMusicPending(
  client: CodexveilClient,
  roomId: string,
): Promise<string[]> {
  const { data, error } = await client.rpc('call_music_pending', { p_room_id: roomId });
  if (error) throw toAppError(error);
  // O gerador descreve a tabela de uma coluna como lista de textos; a API devolve `{ user_id }`.
  return (data as unknown as { user_id: string }[]).map((row) => row.user_id);
}

/** Conexão da própria conta (o RLS só entrega a dela). */
export async function getSpotifyAccount(
  client: CodexveilClient,
  userId: string,
): Promise<{ sealed: string; status: SpotifyStatus } | null> {
  const { data, error } = await client
    .from('spotify_accounts')
    .select('sealed, status')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data ? { sealed: data.sealed, status: data.status as SpotifyStatus } : null;
}

export async function saveSpotifyAccount(
  client: CodexveilClient,
  userId: string,
  sealed: string,
): Promise<void> {
  const row = { sealed, status: 'ok', connected_at: new Date().toISOString() };
  // Sem `upsert`: ele reescreveria `user_id`, que ninguém tem permissão de mudar.
  const { data, error: updateError } = await client
    .from('spotify_accounts')
    .update(row)
    .eq('user_id', userId)
    .select('user_id');
  if (updateError) throw toAppError(updateError);
  if (data.length > 0) return;
  const { error } = await client.from('spotify_accounts').insert({ user_id: userId, ...row });
  if (error) throw toAppError(error);
}

export async function updateSpotifyAccount(
  client: CodexveilClient,
  userId: string,
  patch: { sealed?: string; status?: SpotifyStatus },
): Promise<void> {
  const { error } = await client.from('spotify_accounts').update(patch).eq('user_id', userId);
  if (error) throw toAppError(error);
}

/** Desconectar apaga a linha inteira: não sobra token guardado. */
export async function deleteSpotifyAccount(client: CodexveilClient, userId: string): Promise<void> {
  const { error } = await client.from('spotify_accounts').delete().eq('user_id', userId);
  if (error) throw toAppError(error);
}
