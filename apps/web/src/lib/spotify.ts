import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import {
  getCampaignMusic,
  getSpotifyAccount,
  updateSpotifyAccount,
  type CampaignMusic,
  type CodexveilClient,
  type MusicTrack,
  type SpotifyStatus,
} from '@codexveil/database';
import { siteUrl, spotifyConfig } from '@/lib/env';

/**
 * Spotify da mesa. Só no servidor: o token de cada pessoa é cifrado antes de ir para o banco, só
 * serve para tocar na conta dela mesma, e nunca volta ao navegador, ao app, à API do Muse nem ao
 * log.
 */

const ACCOUNTS = 'https://accounts.spotify.com';
const API = 'https://api.spotify.com/v1';
/** Tocar/pausar e saber em que aparelho. Nada de biblioteca, e-mail ou histórico. */
const SCOPES = 'user-modify-playback-state user-read-playback-state';
const TIMEOUT_MS = 8_000;

/** Erro com texto pronto para a tela. */
export class SpotifyError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

interface Config {
  clientId: string;
  clientSecret: string;
}

export function requireSpotify(): Config {
  const config = spotifyConfig();
  if (!config)
    throw new SpotifyError(
      'O Spotify ainda não está ligado neste site. Use “Copiar” para o bot do Discord.',
      503,
    );
  return config;
}

// --- Cifra ------------------------------------------------------------------------------------------

export interface SpotifyTokens {
  refresh: string;
  access: string;
  /** Época em ms. */
  expiresAt: number;
}

type SealPurpose = 'spotify-conexao-v1' | 'spotify-estado-app-v1';

const keyOf = (config: Config, purpose: SealPurpose) =>
  Buffer.from(hkdfSync('sha256', config.clientSecret, 'codexveil', purpose, 32));

/** AES-256-GCM, preso à conta (`userId`): a linha copiada para outra pessoa não abre. */
function seal(config: Config, purpose: SealPurpose, userId: string, value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyOf(config, purpose), iv).setAAD(
    Buffer.from(userId),
  );
  const body = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

/** `null` se a cifra não abre (segredo trocado, outra conta, texto adulterado). */
function unseal(config: Config, purpose: SealPurpose, userId: string, sealed: string): unknown {
  try {
    const raw = Buffer.from(sealed, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', keyOf(config, purpose), raw.subarray(0, 12))
      .setAAD(Buffer.from(userId))
      .setAuthTag(raw.subarray(12, 28));
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
    return JSON.parse(text.toString('utf8')) as unknown;
  } catch {
    return null;
  }
}

export const sealTokens = (config: Config, userId: string, tokens: SpotifyTokens): string =>
  `v1.${seal(config, 'spotify-conexao-v1', userId, tokens)}`;

export const openTokens = (config: Config, userId: string, sealed: string): SpotifyTokens | null =>
  unseal(config, 'spotify-conexao-v1', userId, sealed.replace(/^v1\./, '')) as SpotifyTokens | null;

const APP_STATE = 'app.';
const APP_STATE_MS = 10 * 60_000;

/**
 * `state` do pedido feito pelo app, que não tem o cookie do site. Vai cifrado e preso à conta: quem
 * conclui precisa ser a mesma pessoa que começou, senão alguém ligaria a conta dele à sua.
 */
export const sealAppState = (config: Config, userId: string): string =>
  `${APP_STATE}${seal(config, 'spotify-estado-app-v1', userId, { ate: Date.now() + APP_STATE_MS })}`;

export const isAppState = (state: string): boolean => state.startsWith(APP_STATE);

export function appStateMatches(config: Config, userId: string, state: string): boolean {
  if (!isAppState(state)) return false;
  const value = unseal(config, 'spotify-estado-app-v1', userId, state.slice(APP_STATE.length)) as {
    ate?: unknown;
  } | null;
  return typeof value?.ate === 'number' && value.ate > Date.now();
}

// --- Conta ------------------------------------------------------------------------------------------

export const spotifyRedirectUri = () => `${siteUrl()}/api/spotify/retorno`;

export function spotifyAuthorizeUrl(config: Config, state: string): string {
  return `${ACCOUNTS}/authorize?${new URLSearchParams({
    client_id: config.clientId,
    response_type: 'code',
    redirect_uri: spotifyRedirectUri(),
    scope: SCOPES,
    state,
  }).toString()}`;
}

interface TokenReply {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
}

async function tokenRequest(config: Config, form: Record<string, string>) {
  const response = await fetch(`${ACCOUNTS}/api/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(form).toString(),
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return { response, body: (await response.json().catch(() => ({}))) as TokenReply };
}

const expiry = (seconds: number | undefined) => Date.now() + (seconds ?? 3600) * 1000;

export async function exchangeSpotifyCode(config: Config, code: string): Promise<SpotifyTokens> {
  const { response, body } = await tokenRequest(config, {
    grant_type: 'authorization_code',
    code,
    redirect_uri: spotifyRedirectUri(),
  });
  if (!response.ok || !body.access_token || !body.refresh_token)
    throw new SpotifyError('O Spotify não confirmou a conexão. Tente de novo.', 502);
  return {
    access: body.access_token,
    refresh: body.refresh_token,
    expiresAt: expiry(body.expires_in),
  };
}

// --- Catálogo (token do próprio site, sem conta de ninguém) ---------------------------------------------

let appToken: { value: string; expiresAt: number } | null = null;

async function catalog(config: Config, path: string): Promise<unknown> {
  if (!appToken || appToken.expiresAt < Date.now() + 60_000) {
    const { response, body } = await tokenRequest(config, { grant_type: 'client_credentials' });
    if (!response.ok || !body.access_token)
      throw new SpotifyError('O Spotify não respondeu agora. Tente de novo em instantes.', 502);
    appToken = { value: body.access_token, expiresAt: expiry(body.expires_in) };
  }
  const response = await fetch(`${API}${path}`, {
    headers: { authorization: `Bearer ${appToken.value}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 401) appToken = null;
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok)
    throw new SpotifyError('O Spotify não respondeu agora. Tente de novo em instantes.', 502);
  return response.json();
}

interface TrackReply {
  id: string;
  name: string;
  duration_ms: number;
  artists?: { name: string }[];
  album?: { images?: { url: string; width?: number | null }[] };
}

const COVER = /^https:\/\/[a-z0-9.-]+\.(scdn\.co|spotifycdn\.com)\//;

function toTrack(track: TrackReply): MusicTrack {
  const covers = (track.album?.images ?? []).filter((image) => COVER.test(image.url));
  return {
    id: track.id,
    title: track.name,
    artist: (track.artists ?? []).map((artist) => artist.name).join(', '),
    coverUrl: (covers.find((image) => (image.width ?? 0) <= 300) ?? covers.at(-1))?.url ?? null,
    durationMs: track.duration_ms,
  };
}

export type MusicQuery =
  | { kind: 'faixa'; id: string }
  | { kind: 'nome'; text: string }
  | { kind: 'erro'; message: string };

/** O que o mestre pôs na caixinha: link de faixa do Spotify, ou só o nome. */
export function readMusicQuery(link: string, name: string): MusicQuery {
  const url = link.trim();
  const track =
    /^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]{22})(?:[/?#]|$)/i.exec(
      url,
    )?.[1] ?? /^spotify:track:([A-Za-z0-9]{22})$/.exec(url)?.[1];
  if (track) return { kind: 'faixa', id: track };
  if (/open\.spotify\.com\/|^spotify:/i.test(url))
    return {
      kind: 'erro',
      message: 'O link precisa ser de uma música do Spotify, não de álbum, playlist ou artista.',
    };
  // Link de outro lugar (YouTube): só serve ao bot do Discord; aqui vale o nome.
  const text = (name.trim() || (/^https?:\/\//i.test(url) ? '' : url)).replace(/\s+/g, ' ');
  if (text) return { kind: 'nome', text: text.slice(0, 200) };
  return {
    kind: 'erro',
    message: url
      ? 'Este link não é do Spotify. Escreva o nome da música, ou cole o link da faixa no Spotify.'
      : 'Diga o nome da música ou cole o link dela no Spotify.',
  };
}

export async function findSpotifyTrack(link: string, name: string): Promise<MusicTrack> {
  const query = readMusicQuery(link, name);
  if (query.kind === 'erro') throw new SpotifyError(query.message);
  const config = requireSpotify();
  if (query.kind === 'faixa') {
    const track = (await catalog(config, `/tracks/${query.id}`)) as TrackReply | null;
    if (!track) throw new SpotifyError('Esta música não existe mais no Spotify.', 404);
    return toTrack(track);
  }
  const search = new URLSearchParams({ q: query.text, type: 'track', limit: '1', market: 'BR' });
  const found = (await catalog(config, `/search?${search.toString()}`)) as {
    tracks?: { items?: TrackReply[] };
  } | null;
  const track = found?.tracks?.items?.[0];
  if (!track) throw new SpotifyError(`Não achei “${query.text}” no Spotify.`, 404);
  return toTrack(track);
}

// --- Tocar na conta de cada um ---------------------------------------------------------------------------

/** `nao_liberado`: a conta não está na lista de testadores do app no Spotify (modo de teste). */
export type SyncStatus = SpotifyStatus | 'nao_conectado' | 'nao_liberado' | 'ocupado';

async function accessToken(
  client: CodexveilClient,
  config: Config,
  userId: string,
  sealed: string,
  force = false,
): Promise<{ token: string } | { problem: 'reconectar' | 'ocupado' }> {
  const tokens = openTokens(config, userId, sealed);
  if (!tokens) return { problem: 'reconectar' };
  if (!force && tokens.expiresAt > Date.now() + 60_000) return { token: tokens.access };
  const { response, body } = await tokenRequest(config, {
    grant_type: 'refresh_token',
    refresh_token: tokens.refresh,
  });
  if (body.error === 'invalid_grant') return { problem: 'reconectar' };
  // Queda do Spotify não derruba a conexão: tenta de novo depois.
  if (!response.ok || !body.access_token) return { problem: 'ocupado' };
  const next = {
    access: body.access_token,
    refresh: body.refresh_token ?? tokens.refresh,
    expiresAt: expiry(body.expires_in),
  };
  await updateSpotifyAccount(client, userId, { sealed: sealTokens(config, userId, next) });
  return { token: next.access };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Põe a conta da própria pessoa no ponto em que a mesa está (ou pausa). Cada navegador ou app chama
 * por si, com a própria sessão: ninguém comanda a conta de outra pessoa.
 */
export async function syncSpotify(
  client: CodexveilClient,
  userId: string,
  campaignId: string,
  stop: boolean,
): Promise<{ status: SyncStatus; music: CampaignMusic | null }> {
  const config = requireSpotify();
  const account = await getSpotifyAccount(client, userId);
  const read = () => (stop ? Promise.resolve(null) : getCampaignMusic(client, campaignId));
  if (!account) return { status: 'nao_conectado', music: await read() };

  const finish = async (status: SyncStatus, music: CampaignMusic | null) => {
    const saved =
      status === 'nao_conectado' || status === 'nao_liberado' || status === 'ocupado'
        ? null
        : status;
    if (saved && saved !== account.status)
      await updateSpotifyAccount(client, userId, { status: saved });
    return { status, music };
  };

  let access = await accessToken(client, config, userId, account.sealed);
  const call = async (method: string, path: string, body?: unknown) => {
    const send = () =>
      fetch(`${API}/me/player${path}`, {
        method,
        headers: {
          authorization: `Bearer ${'token' in access ? access.token : ''}`,
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    const response = await send();
    if (response.status !== 401) return response;
    // O token guardado pode ter mudado agora há pouco (outra aba): renova uma vez.
    access = await accessToken(client, config, userId, account.sealed, true);
    return 'token' in access ? send() : response;
  };

  try {
    if ('problem' in access) return await finish(access.problem, await read());
    const music = await read();
    if (music?.state !== 'tocando') {
      // Já pausado ou sem aparelho responde erro, e não faz diferença: o silêncio já está lá.
      const response = await call('PUT', '/pause');
      const revoked = response.status === 401;
      return await finish(revoked ? 'reconectar' : account.status, music);
    }
    const readAt = Date.now();
    // A mesa marca o começo um instante à frente, para todos soltarem juntos.
    if (music.positionMs < 0) await pause(Math.min(2_000, -music.positionMs));
    const play = (device?: string) =>
      call('PUT', `/play${device ? `?device_id=${encodeURIComponent(device)}` : ''}`, {
        uris: [`spotify:track:${music.id}`],
        position_ms: Math.max(0, Math.round(music.positionMs + (Date.now() - readAt))),
      });
    let response = await play();
    if (response.status === 404) {
      // Nenhum aparelho em uso: serve qualquer um com o Spotify aberto.
      const list = (await (await call('GET', '/devices')).json().catch(() => ({}))) as {
        devices?: { id: string | null; is_restricted: boolean }[];
      };
      const device = list.devices?.find((entry) => entry.id && !entry.is_restricted)?.id;
      if (!device) return await finish('sem_aparelho', music);
      response = await play(device);
    }
    if (response.ok) return await finish('ok', music);
    if (response.status === 401) return await finish('reconectar', music);
    if (response.status === 404) return await finish('sem_aparelho', music);
    if (response.status === 403) {
      const text = await response.text();
      if (/premium/i.test(text)) return await finish('sem_premium', music);
      if (/not registered|developer/i.test(text)) return await finish('nao_liberado', music);
      return await finish('sem_aparelho', music);
    }
    return await finish('ocupado', music);
  } catch (error) {
    // Rede ou demora do Spotify. Sem detalhe no log: a mensagem poderia levar o endereço chamado.
    if (error instanceof SpotifyError) throw error;
    console.error('[codexveil] spotify: chamada falhou', error instanceof Error ? error.name : '');
    return { status: 'ocupado', music: await read().catch(() => null) };
  }
}
