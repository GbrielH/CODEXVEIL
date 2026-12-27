import type { CodexveilClient } from '@codexveil/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  appStateMatches,
  findSpotifyTrack,
  isAppState,
  openTokens,
  readMusicQuery,
  sealAppState,
  sealTokens,
  syncSpotify,
} from './spotify';

const config = { clientId: 'app-de-teste', clientSecret: 'segredo-de-teste' };
const ana = '11111111-1111-4111-8111-111111111111';
const bia = '22222222-2222-4222-8222-222222222222';
const track = '4uLU6hMCjMI75M1A2tKUQC';
const tokens = { access: 'acesso-da-ana', refresh: 'renovar-da-ana', expiresAt: Date.now() + 3e6 };

describe('conexão guardada', () => {
  it('abre só para a dona, com o mesmo segredo, e não deixa o token à vista', () => {
    const sealed = sealTokens(config, ana, tokens);
    expect(openTokens(config, ana, sealed)).toEqual(tokens);
    expect(openTokens(config, bia, sealed)).toBeNull();
    expect(openTokens({ ...config, clientSecret: 'outro' }, ana, sealed)).toBeNull();
    expect(openTokens(config, ana, `${sealed.slice(0, -4)}AAAA`)).toBeNull();
    expect(Buffer.from(sealed.slice(3), 'base64url').toString('latin1')).not.toContain('ana');
    expect(sealTokens(config, ana, tokens)).not.toBe(sealed);
  });
});

describe('o que o mestre escreve na caixinha', () => {
  it('entende o link da faixa, nas formas que o Spotify dá', () => {
    for (const link of [
      `https://open.spotify.com/track/${track}?si=abc`,
      `https://open.spotify.com/intl-pt/track/${track}`,
      `spotify:track:${track}`,
    ])
      expect(readMusicQuery(link, 'nome')).toEqual({ kind: 'faixa', id: track });
  });

  it('usa o nome quando não há link do Spotify', () => {
    expect(readMusicQuery('', ' Perseguição  tensa ')).toEqual({
      kind: 'nome',
      text: 'Perseguição tensa',
    });
    expect(readMusicQuery('https://youtu.be/abc', 'Chuva')).toEqual({
      kind: 'nome',
      text: 'Chuva',
    });
    expect(readMusicQuery('Clair de Lune', '')).toEqual({ kind: 'nome', text: 'Clair de Lune' });
  });

  it('explica o que não serve', () => {
    const playlist = readMusicQuery('https://open.spotify.com/playlist/37i9dQZF1DX', 'x');
    expect(playlist).toMatchObject({ kind: 'erro' });
    expect(readMusicQuery('https://youtu.be/abc', '')).toMatchObject({ kind: 'erro' });
    expect(readMusicQuery('', '')).toMatchObject({ kind: 'erro' });
  });
});

describe('tocar na própria conta', () => {
  let calls: { url: string; method: string; auth: string; body: unknown }[];
  let answers: (url: string, method: string) => Response;
  let saved: Record<string, unknown>[];
  let account: { sealed: string; status: string } | null;
  let position: number;

  const client = () =>
    ({
      rpc: () =>
        Promise.resolve({
          data: {
            run_id: 'r',
            session_id: null,
            track_id: track,
            title: 'T',
            artist: 'A',
            cover_url: null,
            duration_ms: 200_000,
            state: 'tocando',
            position_ms: position,
          },
          error: null,
        }),
      from: () => ({
        select: () => ({
          eq: () => ({ maybeSingle: () => Promise.resolve({ data: account, error: null }) }),
        }),
        update: (patch: Record<string, unknown>) => {
          saved.push(patch);
          return { eq: () => Promise.resolve({ error: null }) };
        },
      }),
    }) as unknown as CodexveilClient;

  beforeEach(() => {
    calls = [];
    saved = [];
    position = 42_000;
    account = { sealed: sealTokens(config, ana, tokens), status: 'ok' };
    answers = () => new Response(null, { status: 204 });
    vi.stubEnv('SPOTIFY_CLIENT_ID', config.clientId);
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', config.clientSecret);
    vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) => {
      const headers = init.headers as Record<string, string>;
      const text = typeof init.body === 'string' ? init.body : '';
      calls.push({
        url,
        method: init.method ?? 'GET',
        auth: headers.authorization ?? '',
        body: text.startsWith('{') ? JSON.parse(text) : text,
      });
      return Promise.resolve(answers(url, init.method ?? 'GET'));
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('entra no ponto da mesa, com o token da própria pessoa', async () => {
    const result = await syncSpotify(client(), ana, 'campanha', false);
    expect(result.status).toBe('ok');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      method: 'PUT',
      auth: 'Bearer acesso-da-ana',
      body: { uris: [`spotify:track:${track}`] },
    });
    const sent = (calls[0]!.body as { position_ms: number }).position_ms;
    expect(sent).toBeGreaterThanOrEqual(42_000);
    expect(sent).toBeLessThan(42_500);
    expect(JSON.stringify(result)).not.toContain('acesso-da-ana');
  });

  it('espera a largada para todos soltarem juntos', async () => {
    position = -300;
    const before = Date.now();
    await syncSpotify(client(), ana, 'campanha', false);
    expect(Date.now() - before).toBeGreaterThanOrEqual(280);
    expect((calls[0]!.body as { position_ms: number }).position_ms).toBeLessThan(200);
  });

  it('sem aparelho em uso, tenta o que estiver aberto; sem nenhum, avisa', async () => {
    let devices = [{ id: 'pc', is_restricted: false }];
    answers = (url) =>
      url.endsWith('/devices')
        ? Response.json({ devices })
        : new Response(null, { status: url.includes('device_id=pc') ? 204 : 404 });
    expect((await syncSpotify(client(), ana, 'c', false)).status).toBe('ok');
    devices = [];
    expect((await syncSpotify(client(), ana, 'c', false)).status).toBe('sem_aparelho');
    expect(saved.at(-1)).toEqual({ status: 'sem_aparelho' });
  });

  it('separa conta sem Premium de conta fora da lista do app', async () => {
    answers = () =>
      Response.json({ error: { status: 403, reason: 'PREMIUM_REQUIRED' } }, { status: 403 });
    expect((await syncSpotify(client(), ana, 'c', false)).status).toBe('sem_premium');
    answers = () => new Response('User not registered in the Developer Dashboard', { status: 403 });
    expect((await syncSpotify(client(), ana, 'c', false)).status).toBe('nao_liberado');
  });

  it('renova o token vencido e guarda o novo, cifrado', async () => {
    account!.sealed = sealTokens(config, ana, { ...tokens, expiresAt: 0 });
    answers = (url) =>
      url.includes('/api/token')
        ? Response.json({ access_token: 'novo', refresh_token: 'renovar-2', expires_in: 3600 })
        : new Response(null, { status: 204 });
    expect((await syncSpotify(client(), ana, 'c', false)).status).toBe('ok');
    expect(calls[1]!.auth).toBe('Bearer novo');
    const sealed = saved[0]!.sealed as string;
    expect(openTokens(config, ana, sealed)).toMatchObject({ access: 'novo', refresh: 'renovar-2' });
  });

  it('conexão desfeita no Spotify pede para conectar; queda do Spotify não', async () => {
    account!.sealed = sealTokens(config, ana, { ...tokens, expiresAt: 0 });
    answers = () => Response.json({ error: 'invalid_grant' }, { status: 400 });
    expect((await syncSpotify(client(), ana, 'c', false)).status).toBe('reconectar');
    saved = [];
    answers = () => new Response('', { status: 503 });
    expect((await syncSpotify(client(), ana, 'c', false)).status).toBe('ocupado');
    expect(saved).toEqual([]);
  });

  it('parar só pausa, e quem não conectou não chama o Spotify', async () => {
    await syncSpotify(client(), ana, 'c', true);
    expect(calls.map((call) => call.url)).toEqual(['https://api.spotify.com/v1/me/player/pause']);
    account = null;
    calls = [];
    const result = await syncSpotify(client(), ana, 'c', false);
    expect(result).toMatchObject({ status: 'nao_conectado', music: { title: 'T' } });
    expect(calls).toEqual([]);
  });

  it('acha pelo nome com o token do site, nunca com o de uma pessoa', async () => {
    answers = (url) =>
      url.includes('/api/token')
        ? Response.json({ access_token: 'do-site', expires_in: 3600 })
        : Response.json({
            tracks: {
              items: [
                {
                  id: track,
                  name: 'Chuva',
                  duration_ms: 1000,
                  artists: [{ name: 'A' }, { name: 'B' }],
                  album: {
                    images: [
                      { url: 'https://i.scdn.co/image/grande', width: 640 },
                      { url: 'https://i.scdn.co/image/media', width: 300 },
                      { url: 'https://malicioso.example/x', width: 64 },
                    ],
                  },
                },
              ],
            },
          });
    expect(await findSpotifyTrack('', 'chuva')).toEqual({
      id: track,
      title: 'Chuva',
      artist: 'A, B',
      coverUrl: 'https://i.scdn.co/image/media',
      durationMs: 1000,
    });
    expect(calls.at(-1)!.auth).toBe('Bearer do-site');
  });
});

describe('conectar pelo app', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('só a conta que pediu conclui, e por dez minutos', () => {
    vi.useFakeTimers();
    const state = sealAppState(config, ana);
    expect(isAppState(state)).toBe(true);
    expect(isAppState('estado-do-site')).toBe(false);
    expect(appStateMatches(config, ana, state)).toBe(true);
    expect(appStateMatches(config, bia, state)).toBe(false);
    expect(appStateMatches(config, ana, `${state}x`.replace('app.', 'app.A'))).toBe(false);
    expect(appStateMatches({ ...config, clientSecret: 'outro' }, ana, state)).toBe(false);
    // A conexão guardada não serve como pedido, nem o contrário.
    expect(appStateMatches(config, ana, `app.${sealTokens(config, ana, tokens).slice(3)}`)).toBe(
      false,
    );
    expect(openTokens(config, ana, state.slice(4))).toBeNull();
    vi.advanceTimersByTime(10 * 60_000 + 1);
    expect(appStateMatches(config, ana, state)).toBe(false);
  });
});
