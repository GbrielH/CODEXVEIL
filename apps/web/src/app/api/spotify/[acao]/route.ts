import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  deleteSpotifyAccount,
  getCampaign,
  getCampaignMusic,
  getSpotifyAccount,
  playCampaignMusic,
  saveSpotifyAccount,
} from '@codexveil/database';
import { isAppError } from '@codexveil/domain';
import { uuidSchema } from '@codexveil/validation';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { corsHeaders, sessionFrom } from '@/lib/api-session';
import { siteUrl, spotifyConfig } from '@/lib/env';
import { routes } from '@/lib/routes';
import {
  SpotifyError,
  appStateMatches,
  exchangeSpotifyCode,
  findSpotifyTrack,
  isAppState,
  requireSpotify,
  sealAppState,
  sealTokens,
  spotifyAuthorizeUrl,
  syncSpotify,
} from '@/lib/spotify';

export const runtime = 'nodejs';

const STATE_COOKIE = 'codexveil-spotify';
const cors = { ...corsHeaders, 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors },
  });

/** Só caminhos deste site: `//outro.com` e endereços inteiros caem na Call. */
const localPath = (value: string | null | undefined) =>
  value && /^\/(?![/\\])[\w\-/?=&%.]*$/.test(value) ? value : routes.call;

const back = (path: string, result: string) => {
  const url = new URL(path, siteUrl());
  url.searchParams.set('spotify', result);
  const response = NextResponse.redirect(url);
  response.cookies.set(STATE_COOKIE, '', { path: '/api/spotify', maxAge: 0 });
  return response;
};

/**
 * Volta ao app. O código só vale com a conta que fez o pedido (`concluir` confere), então a página
 * não grava nada. O botão existe porque o navegador pode segurar a abertura automática.
 */
function backToApp(params: URLSearchParams): Response {
  const target = new URLSearchParams();
  for (const name of ['code', 'state', 'error']) {
    const value = params.get(name);
    if (value) target.set(name, value);
  }
  const link = `codexveil://spotify?${target.toString()}`.replaceAll('&', '&amp;');
  return new Response(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0;url=${link}"><title>Voltar ao Codexveil</title></head><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:16px;padding:24px;text-align:center;font:18px system-ui;background:#14101c;color:#f5ede7"><p>Falta um passo: volte ao app do Codexveil para terminar de conectar o Spotify.</p><p><a href="${link}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:#1ed760;color:#000;font-weight:600;text-decoration:none">Voltar ao app</a></p></body></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
  );
}

function failure(error: unknown): Response {
  if (error instanceof SpotifyError) return json({ error: error.message }, error.status);
  if (isAppError(error))
    return json({ error: error.message }, error.code === 'forbidden' ? 403 : 400);
  console.error('[codexveil] spotify', error instanceof Error ? error.name : '');
  return json({ error: 'O Spotify não respondeu agora. Tente de novo em instantes.' }, 502);
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: cors });
}

/**
 * `conectar` leva ao Spotify, `retorno` recebe a pessoa de volta e `estado` diz à tela o que mostrar
 * (nunca o token).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ acao: string }> },
): Promise<Response> {
  const { acao } = await params;
  const url = new URL(request.url);
  if (acao === 'estado') {
    const session = await sessionFrom(request);
    if (!session) return json({ error: 'Entre na sua conta.' }, 401);
    const campaign = url.searchParams.get('campanha');
    const campaignId = uuidSchema.safeParse(campaign);
    if (campaign !== null && !campaignId.success) return json({ error: 'Campanha inválida.' }, 400);
    if (!spotifyConfig()) return json({ ligado: false });
    try {
      const { supabase, userId } = session;
      if (!campaignId.success) {
        const account = await getSpotifyAccount(supabase, userId);
        return json({
          ligado: true,
          conectado: account !== null,
          status: account?.status ?? 'nao_conectado',
        });
      }
      const [account, music, table] = await Promise.all([
        getSpotifyAccount(supabase, userId),
        getCampaignMusic(supabase, campaignId.data),
        getCampaign(supabase, campaignId.data, userId),
      ]);
      return json({
        ligado: true,
        conectado: account !== null,
        status: account?.status ?? 'nao_conectado',
        mestre: table?.role === 'gm',
        musica: music,
      });
    } catch (error) {
      return failure(error);
    }
  }

  if (acao !== 'conectar' && acao !== 'retorno') return json({ error: 'Não encontrado.' }, 404);
  if (acao === 'retorno' && isAppState(url.searchParams.get('state') ?? ''))
    return backToApp(url.searchParams);
  const config = spotifyConfig();
  const session = await sessionFrom(request);
  if (acao === 'conectar') {
    const path = localPath(url.searchParams.get('voltar'));
    if (!session)
      return NextResponse.redirect(
        new URL(`${routes.signIn}?next=${encodeURIComponent(path)}`, siteUrl()),
      );
    if (!config) return back(path, 'desligado');
    const state = randomBytes(24).toString('base64url');
    const response = NextResponse.redirect(spotifyAuthorizeUrl(config, state));
    response.cookies.set(STATE_COOKIE, `${state}|${path}`, {
      httpOnly: true,
      secure: siteUrl().startsWith('https'),
      sameSite: 'lax',
      path: '/api/spotify',
      maxAge: 600,
    });
    return response;
  }

  const cookie = /(?:^|;\s*)codexveil-spotify=([^;]*)/.exec(
    request.headers.get('cookie') ?? '',
  )?.[1];
  const [state = '', path] = decodeURIComponent(cookie ?? '').split('|');
  const target = localPath(path);
  const received = url.searchParams.get('state') ?? '';
  const code = url.searchParams.get('code');
  // O pedido precisa ter saído deste navegador, senão alguém ligaria a conta dele à sua.
  const sameState =
    state.length > 0 &&
    state.length === received.length &&
    timingSafeEqual(Buffer.from(state), Buffer.from(received));
  if (!session || !config || !sameState) return back(target, 'erro');
  if (!code) return back(target, 'recusado');
  try {
    const tokens = await exchangeSpotifyCode(config, code);
    await saveSpotifyAccount(
      session.supabase,
      session.userId,
      sealTokens(config, session.userId, tokens),
    );
    return back(target, 'conectado');
  } catch (error) {
    console.error('[codexveil] spotify: retorno', error instanceof Error ? error.name : '');
    return back(target, 'erro');
  }
}

const syncSchema = z.object({ campanha: uuidSchema, parar: z.boolean().default(false) });
const finishSchema = z.object({
  code: z.string().min(1).max(2000),
  state: z.string().min(1).max(1000),
});
const playSchema = z.object({
  campanha: uuidSchema,
  sessao: uuidSchema.nullable().default(null),
  link: z.string().max(500).default(''),
  nome: z.string().max(200).default(''),
});

/**
 * `tocar` (mestre, para a mesa), `sincronizar` (cada um, na própria conta) e `desconectar`. Pelo app,
 * que não tem os cookies do site: `conectar` devolve o endereço do Spotify e `concluir` recebe o
 * `code` e o `state` que voltam em `codexveil://spotify`.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ acao: string }> },
): Promise<Response> {
  const { acao } = await params;
  const session = await sessionFrom(request);
  if (!session) return json({ error: 'Entre na sua conta.' }, 401);
  const { supabase, userId } = session;
  const body: unknown = await request.json().catch(() => null);
  try {
    if (acao === 'desconectar') {
      await deleteSpotifyAccount(supabase, userId);
      return json({ ok: true });
    }
    const config = requireSpotify();
    if (acao === 'conectar')
      return json({ url: spotifyAuthorizeUrl(config, sealAppState(config, userId)) });
    if (acao === 'concluir') {
      const input = finishSchema.safeParse(body);
      if (!input.success || !appStateMatches(config, userId, input.data.state))
        return json({ error: 'Este pedido venceu ou é de outra conta. Conecte de novo.' }, 400);
      const tokens = await exchangeSpotifyCode(config, input.data.code);
      await saveSpotifyAccount(supabase, userId, sealTokens(config, userId, tokens));
      return json({ ok: true });
    }
    if (acao === 'sincronizar') {
      const input = syncSchema.safeParse(body);
      if (!input.success) return json({ error: 'Pedido inválido.' }, 400);
      const { status, music } = await syncSpotify(
        supabase,
        userId,
        input.data.campanha,
        input.data.parar,
      );
      return json({ status, musica: music });
    }
    if (acao === 'tocar') {
      const input = playSchema.safeParse(body);
      if (!input.success) return json({ error: 'Pedido inválido.' }, 400);
      const { campanha, sessao, link, nome } = input.data;
      if ((await getCampaign(supabase, campanha, userId))?.role !== 'gm')
        return json({ error: 'Só o mestre toca música para a mesa.' }, 403);
      const track = await findSpotifyTrack(link, nome);
      await playCampaignMusic(supabase, { campaignId: campanha, sessionId: sessao, track });
      return json({ musica: track });
    }
    return json({ error: 'Não encontrado.' }, 404);
  } catch (error) {
    return failure(error);
  }
}
