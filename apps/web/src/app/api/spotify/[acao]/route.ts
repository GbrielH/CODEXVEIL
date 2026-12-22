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
  exchangeSpotifyCode,
  findSpotifyTrack,
  requireSpotify,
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
    const campaignId = uuidSchema.safeParse(url.searchParams.get('campanha'));
    if (!campaignId.success) return json({ error: 'Campanha inválida.' }, 400);
    if (!spotifyConfig()) return json({ ligado: false });
    try {
      const { supabase, userId } = session;
      const [account, music, campaign] = await Promise.all([
        getSpotifyAccount(supabase, userId),
        getCampaignMusic(supabase, campaignId.data),
        getCampaign(supabase, campaignId.data, userId),
      ]);
      return json({
        ligado: true,
        conectado: account !== null,
        status: account?.status ?? 'nao_conectado',
        mestre: campaign?.role === 'gm',
        musica: music,
      });
    } catch (error) {
      return failure(error);
    }
  }

  if (acao !== 'conectar' && acao !== 'retorno') return json({ error: 'Não encontrado.' }, 404);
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
const playSchema = z.object({
  campanha: uuidSchema,
  sessao: uuidSchema.nullable().default(null),
  link: z.string().max(500).default(''),
  nome: z.string().max(200).default(''),
});

/** `tocar` (mestre, para a mesa), `sincronizar` (cada um, na própria conta) e `desconectar`. */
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
    requireSpotify();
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
