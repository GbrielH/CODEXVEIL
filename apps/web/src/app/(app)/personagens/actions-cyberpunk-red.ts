'use server';

import { createCyberpunkCharacter } from '@/lib/character-create/cyberpunk-red';
import { failureMessage } from '@/lib/actions';
import { requireSessionUser } from '@/lib/auth';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import type { CreateCyberpunkCharacterResult } from '@/lib/character-create/cyberpunk-red';

export type { CreateCyberpunkCharacterResult };

/** Ação do assistente: o miolo (validação e gravação) é o mesmo que a API do Muse usa. */
export async function createCyberpunkCharacterAction(
  input: unknown,
): Promise<CreateCyberpunkCharacterResult> {
  const user = await requireSessionUser(routes.newCharacter);
  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
  return createCyberpunkCharacter(supabase, user, input);
}
