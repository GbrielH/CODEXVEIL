/**
 * Conversa com o servidor do site sobre o Spotify. O site guarda a conexão; o app nunca recebe o
 * token do Spotify.
 */
import type { CampaignMusic } from '@codexveil/database';
import { AppError } from '@codexveil/domain';
import { Linking } from 'react-native';
import { getSupabase, siteUrl } from './supabase';

export type SpotifyStatus =
  | 'ok'
  | 'sem_premium'
  | 'sem_aparelho'
  | 'reconectar'
  | 'nao_conectado'
  | 'nao_liberado'
  | 'ocupado';

export interface MusicState {
  /** O recurso está ligado no site. */
  ligado: boolean;
  conectado?: boolean;
  status?: SpotifyStatus;
  mestre?: boolean;
  musica?: CampaignMusic | null;
}

export const spotifyNotice: Record<Exclude<SpotifyStatus, 'ok'>, string> = {
  nao_conectado: 'Conecte o seu Spotify Premium para ouvir junto com a mesa.',
  sem_premium: 'O Spotify só deixa tocar por aqui com conta Premium. A mesa segue normal sem ela.',
  sem_aparelho: 'Abra o Spotify neste ou noutro aparelho, dê um play e toque em “Sincronizar”.',
  reconectar: 'O Spotify pediu para conectar de novo.',
  nao_liberado:
    'A sua conta do Spotify ainda não foi liberada. Peça a quem cuida do site para incluir o e-mail que você usa no Spotify.',
  ocupado: 'O Spotify não respondeu agora. Toque em “Sincronizar” em instantes.',
};

export async function spotifyRequest<T>(action: string, body?: unknown): Promise<T> {
  const token = (await getSupabase().auth.getSession()).data.session?.access_token ?? '';
  const response = await fetch(`${siteUrl}/api/spotify/${action}`, {
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok)
    throw new AppError('validation', data.error ?? 'O Spotify não respondeu agora. Tente de novo.');
  return data;
}

/**
 * Abre a autorização do Spotify no navegador. A volta é `codexveil://spotify?code=...&state=...`
 * (tela `app/spotify.tsx`); o servidor só aceita o código da conta que fez este pedido.
 */
export async function startSpotifyConnection(): Promise<void> {
  const { url } = await spotifyRequest<{ url: string }>('conectar', {});
  await Linking.openURL(url);
}
