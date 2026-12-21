import { AppError } from '@codexveil/domain';
import type { CodexveilClient } from '@codexveil/database';
import { corsHeaders, sessionFrom } from '@/lib/api-session';
import { R2Unavailable } from '@/lib/r2';
import { VideoError } from '@/lib/videos';

/** Miolo comum das rotas de vídeo: login, erros em pt-BR e cabeçalhos do app. */
export const videoCors = {
  ...corsHeaders,
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
};

export const videoJson = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...videoCors },
  });

export async function videoRoute(
  request: Request,
  handler: (client: CodexveilClient) => Promise<Response>,
): Promise<Response> {
  const session = await sessionFrom(request);
  if (!session) return videoJson({ error: 'Entre na sua conta.' }, 401);
  try {
    return await handler(session.supabase);
  } catch (error) {
    if (error instanceof R2Unavailable) return videoJson({ error: error.message }, 503);
    if (error instanceof VideoError) return videoJson({ error: error.message }, 422);
    if (error instanceof AppError)
      return videoJson({ error: error.message }, error.code === 'forbidden' ? 403 : 422);
    console.error('[codexveil] vídeo:', error instanceof Error ? error.message : 'erro');
    return videoJson({ error: 'Não deu certo agora. Tente de novo em instantes.' }, 500);
  }
}
