'use server';

import { addApiKeyScopes, API_SCOPES, createApiKey, revokeApiKey, type ApiScope } from '@codexveil/database';
import { uuidSchema } from '@codexveil/validation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { failureMessage } from '@/lib/actions';
import { requireSessionUser } from '@/lib/auth';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const createSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome para a conexão.').max(60),
  scopes: z
    .array(z.enum(API_SCOPES))
    .min(1, 'Marque pelo menos uma permissão.'),
  expiresInDays: z.union([z.literal(30), z.literal(90), z.literal(365), z.null()]),
});

export type CreateKeyResult =
  { ok: true; id: string; key: string; prefix: string } | { ok: false; message: string };

/**
 * Gera a chave do Muse. Só a sessão normal (cookies) chega aqui: a própria chave nunca cria chave.
 * A chave completa volta uma vez só para a tela; o banco guarda o hash.
 */
export async function createMuseKeyAction(input: unknown): Promise<CreateKeyResult> {
  await requireSessionUser(routes.muse);
  const parsed = createSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Dados inválidos.' };
  const { name, scopes, expiresInDays } = parsed.data;
  try {
    const supabase = await createSupabaseServerClient();
    const created = await createApiKey(supabase, {
      name,
      scopes,
      expiresAt: expiresInDays
        ? new Date(Date.now() + expiresInDays * 86_400_000).toISOString()
        : null,
    });
    revalidatePath(routes.muse);
    return { ok: true, ...created };
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
}

/** Soma permissões a uma chave ativa: o Muse continua com a mesma chave, sem reconectar. */
export async function addMuseKeyScopesAction(
  id: string,
  scopes: unknown,
): Promise<{ ok: true; scopes: ApiScope[] } | { ok: false; message: string }> {
  await requireSessionUser(routes.muse);
  const wanted = z.array(z.enum(API_SCOPES)).min(1).safeParse(scopes);
  if (!uuidSchema.safeParse(id).success || !wanted.success)
    return { ok: false, message: 'Permissão inválida.' };
  try {
    const all = await addApiKeyScopes(await createSupabaseServerClient(), id, wanted.data);
    revalidatePath(routes.muse);
    return { ok: true, scopes: all };
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
}

/** Revoga na hora: a próxima chamada com a chave já recebe `chave_invalida`. */
export async function revokeMuseKeyAction(
  id: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireSessionUser(routes.muse);
  if (!uuidSchema.safeParse(id).success) return { ok: false, message: 'Chave inválida.' };
  try {
    await revokeApiKey(await createSupabaseServerClient(), id);
    revalidatePath(routes.muse);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
}
