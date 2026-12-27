import { AppError } from '@codexveil/domain';
import { getSupabase, siteUrl } from '@/lib/supabase';

/** Rotas do site que só o servidor pode atender (Spotify, armazenamento de vídeo), com a sessão do app. */
export async function siteRequest<T>(
  path: string,
  method: 'GET' | 'POST' | 'DELETE' = 'GET',
  body?: unknown,
): Promise<T> {
  const token = (await getSupabase().auth.getSession()).data.session?.access_token;
  if (!token) throw new AppError('session_expired');
  const response = await fetch(`${siteUrl}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }).catch(() => {
    throw new AppError('network');
  });
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !data)
    throw new AppError('validation', data?.error ?? 'O site não respondeu agora. Tente de novo.');
  return data;
}
