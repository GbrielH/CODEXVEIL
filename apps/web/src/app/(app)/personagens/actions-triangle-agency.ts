'use server';

import { createTriangleAgencyCharacter } from '@/lib/character-create/triangle-agency';
import { failureMessage } from '@/lib/actions';
import { requireSessionUser } from '@/lib/auth';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Ação do assistente: o miolo (validação e gravação) é o mesmo que a API do Muse usa. */
export async function createTriangleAgencyCharacterAction(
  input: unknown,
): Promise<{ ok: true; characterId: string } | { ok: false; message: string }> {
  const user = await requireSessionUser(routes.newCharacter);
  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
  return createTriangleAgencyCharacter(supabase, user, input);
}
