'use server';

import { creationAnswersSchema, uuidSchema } from '@codexveil/validation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireSessionUser } from '@/lib/auth';
import { linkCharacterToCampaign, unlinkCharacter, type LinkResult } from '@/lib/character-link';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const linkSchema = z.object({
  campaignId: uuidSchema,
  characterId: uuidSchema,
  answers: creationAnswersSchema.default([]),
});

/** "Adicionar personagem existente": vincula a ficha da própria conta a esta campanha. */
export async function linkExistingCharacterAction(input: unknown): Promise<LinkResult> {
  const parsed = linkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: 'validacao', message: 'Requisição inválida.' };
  const user = await requireSessionUser(`/campanhas/${parsed.data.campaignId}`);
  const result = await linkCharacterToCampaign(await createSupabaseServerClient(), user.id, parsed.data);
  if (result.ok) {
    revalidatePath(`/campanhas/${parsed.data.campaignId}`, 'layout');
    revalidatePath(routes.characters);
  }
  return result;
}

/** Tira a ficha da própria conta da campanha (ela volta a ser só sua). */
export async function unlinkOwnCharacterAction(input: unknown): Promise<LinkResult> {
  const parsed = z.object({ campaignId: uuidSchema, characterId: uuidSchema }).safeParse(input);
  if (!parsed.success) return { ok: false, code: 'validacao', message: 'Requisição inválida.' };
  const user = await requireSessionUser(`/campanhas/${parsed.data.campaignId}`);
  const result = await unlinkCharacter(
    await createSupabaseServerClient(),
    user.id,
    parsed.data.characterId,
  );
  if (result.ok) {
    revalidatePath(`/campanhas/${parsed.data.campaignId}`, 'layout');
    revalidatePath(routes.characters);
  }
  return result;
}
