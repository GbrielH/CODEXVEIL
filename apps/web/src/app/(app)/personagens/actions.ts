'use server';

import { createDnd5eCharacter } from '@/lib/character-create/dnd5e';
import { failureMessage } from '@/lib/actions';
import { requireSessionUser } from '@/lib/auth';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import type { CreateCharacterResult } from '@/lib/character-create/dnd5e';

export type { CreateCharacterResult };

/** Ação do assistente: o miolo (validação e gravação) é o mesmo que a API do Muse usa. */
export async function createDnd5eCharacterAction(input: unknown): Promise<CreateCharacterResult> {
  const user = await requireSessionUser(routes.newCharacter);
  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
  return createDnd5eCharacter(supabase, user, input);
}
