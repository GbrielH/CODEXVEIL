import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ana = '11111111-1111-4111-8111-111111111111';
const bia = '22222222-2222-4222-8222-222222222222';
let user: string | null = ana;
let account: { sealed: string; status: string } | null = null;
const save = vi.fn();

vi.mock('@/lib/api-session', () => ({
  corsHeaders: {},
  sessionFrom: () => Promise.resolve(user ? { supabase: {}, userId: user } : null),
}));
vi.mock('@codexveil/database', async (original) => ({
  ...(await original<object>()),
  getSpotifyAccount: () => Promise.resolve(account),
  saveSpotifyAccount: (...args: unknown[]) => {
    save(...args);
    return Promise.resolve();
  },
}));

const { GET, POST } = await import('./route');
const params = (acao: string) => ({ params: Promise.resolve({ acao }) });
const get = (acao: string, query = '') =>
  GET(new Request(`https://site.test/api/spotify/${acao}${query}`), params(acao));
const post = (acao: string, body: unknown = {}) =>
  POST(
    new Request(`https://site.test/api/spotify/${acao}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    params(acao),
  );

describe('api/spotify', () => {
  beforeEach(() => {
    user = ana;
    account = null;
    save.mockClear();
    vi.stubEnv('SPOTIFY_CLIENT_ID', 'app-de-teste');
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'segredo-de-teste');
    vi.stubGlobal('fetch', () =>
      Promise.resolve(Response.json({ access_token: 'a', refresh_token: 'r', expires_in: 3600 })),
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('diz a situação da conta sem precisar de campanha, e nunca o token', async () => {
    expect(await (await get('estado')).json()).toEqual({
      ligado: true,
      conectado: false,
      status: 'nao_conectado',
    });
    account = { sealed: 'segredo', status: 'ok' };
    expect(await (await get('estado')).json()).toEqual({
      ligado: true,
      conectado: true,
      status: 'ok',
    });
    expect((await get('estado', '?campanha=x')).status).toBe(400);
    vi.stubEnv('SPOTIFY_CLIENT_ID', '');
    expect(await (await get('estado')).json()).toEqual({ ligado: false });
    expect((await post('conectar')).status).toBe(503);
    user = null;
    expect((await get('estado')).status).toBe(401);
  });

  it('conecta pelo app: o endereço sai, o código volta e só quem pediu conclui', async () => {
    const { url } = (await (await post('conectar')).json()) as { url: string };
    const state = new URL(url).searchParams.get('state') ?? '';
    expect(url).toContain('https://accounts.spotify.com/authorize?');

    const page = await get('retorno', `?code=abc&state=${encodeURIComponent(state)}`);
    expect(page.headers.get('content-type')).toContain('text/html');
    expect(await page.text()).toContain(`codexveil://spotify?code=abc&amp;state=${state}`);
    expect(save).not.toHaveBeenCalled();

    user = bia;
    expect((await post('concluir', { code: 'abc', state })).status).toBe(400);
    expect(save).not.toHaveBeenCalled();
    user = ana;
    expect(await (await post('concluir', { code: 'abc', state })).json()).toEqual({ ok: true });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('não deixa o endereço de volta injetar nada na página', async () => {
    const page = await get('retorno', `?state=app.x&error=${encodeURIComponent('"><script>x')}`);
    expect(await page.text()).not.toContain('<script>');
  });
});
