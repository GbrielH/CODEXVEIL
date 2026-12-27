import type { CampaignMusic, MusicTrack } from '@codexveil/database';
import { AppError } from '@codexveil/domain';

/** Situação do Spotify da própria pessoa, como o servidor responde (nunca com o token). */
export type MusicStatus =
  | 'ok'
  | 'sem_premium'
  | 'sem_aparelho'
  | 'reconectar'
  | 'nao_conectado'
  | 'nao_liberado'
  | 'ocupado';

export type MusicState =
  | { ligado: false }
  | {
      ligado: true;
      conectado: boolean;
      status: MusicStatus;
      mestre: boolean;
      musica: CampaignMusic | null;
    };

/** Situação da própria conta, sem campanha (Perfil e página da Call). */
export type SpotifyState =
  { ligado: false } | { ligado: true; conectado: boolean; status: MusicStatus };

/** O que a pessoa lê. Nada aqui a impede de seguir na mesa. */
export const musicNotice: Record<Exclude<MusicStatus, 'ok'>, string> = {
  nao_conectado: 'Conecte o seu Spotify Premium para ouvir junto com a mesa.',
  sem_premium: 'O Spotify só deixa tocar por aqui com conta Premium. A mesa segue normal sem ela.',
  sem_aparelho: 'Abra o Spotify neste ou noutro aparelho, dê um play e toque em “Sincronizar”.',
  reconectar: 'O Spotify pediu para conectar de novo.',
  nao_liberado:
    'A sua conta do Spotify ainda não foi liberada para este site. Peça a quem cuida do site para incluir o e-mail que você usa no Spotify.',
  ocupado: 'O Spotify não respondeu agora. Toque em “Sincronizar” em instantes.',
};

async function request<T>(action: string, body?: unknown, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/spotify/${action}`, {
    ...(body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }),
    cache: 'no-store',
    ...init,
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok)
    throw new AppError('validation', data.error ?? 'O Spotify não respondeu agora. Tente de novo.');
  return data;
}

export const loadSpotifyState = () => request<SpotifyState>('estado');

export const loadMusicState = (campaignId: string) =>
  request<MusicState>(`estado?campanha=${campaignId}`);

export const syncMyMusic = (campaignId: string, stop = false) =>
  request<{ status: MusicStatus; musica: CampaignMusic | null }>(
    'sincronizar',
    { campanha: campaignId, parar: stop },
    // Também ao sair da página: o pedido de silêncio precisa chegar.
    { keepalive: true },
  );

export const disconnectMusic = () => request<{ ok: true }>('desconectar', {});

export const playForTable = async (input: {
  campaignId: string;
  sessionId: string | null;
  link: string;
  name: string;
}): Promise<MusicTrack> =>
  (
    await request<{ musica: MusicTrack }>('tocar', {
      campanha: input.campaignId,
      sessao: input.sessionId,
      link: input.link,
      nome: input.name,
    })
  ).musica;
