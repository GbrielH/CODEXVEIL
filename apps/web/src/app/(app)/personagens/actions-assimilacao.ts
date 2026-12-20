'use server';

import { createAssimilacaoCharacter } from '@/lib/character-create/assimilacao';
import { failureMessage } from '@/lib/actions';
import { requireSessionUser } from '@/lib/auth';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import type { CreateAssimilacaoCharacterResult } from '@/lib/character-create/assimilacao';

export type { CreateAssimilacaoCharacterResult };

/** Ação do assistente: o miolo (validação e gravação) é o mesmo que a API do Muse usa. */
export async function createAssimilacaoCharacterAction(
  input: unknown,
): Promise<CreateAssimilacaoCharacterResult> {
  const user = await requireSessionUser(routes.newCharacter);
  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
  return createAssimilacaoCharacter(supabase, user, input);
}
