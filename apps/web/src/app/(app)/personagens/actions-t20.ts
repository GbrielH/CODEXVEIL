'use server';

import { createT20Character } from '@/lib/character-create/t20';
import { failureMessage } from '@/lib/actions';
import { requireSessionUser } from '@/lib/auth';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import type { CreateT20CharacterResult } from '@/lib/character-create/t20';

export type { CreateT20CharacterResult };

/**
 * Rolagem de atributos sorteada no servidor (uma vez só): devolve os 6 × 4d6 pendentes da pessoa,
 * sorteando no banco se ainda não houver. Recarregar a página traz o mesmo resultado.
 */
export async function rollT20AttributesAction(): Promise<
  { ok: true; dice: number[][] } | { ok: false; message: string }
> {
  await requireSessionUser(routes.newCharacter);
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('t20_attribute_dice');
    if (error) throw error;
    return { ok: true, dice: data as unknown as number[][] };
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
}

/** Ação do assistente: o miolo (validação e gravação) é o mesmo que a API do Muse usa. */
export async function createT20CharacterAction(input: unknown): Promise<CreateT20CharacterResult> {
  const user = await requireSessionUser(routes.newCharacter);
  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
  return createT20Character(supabase, user, input);
}
