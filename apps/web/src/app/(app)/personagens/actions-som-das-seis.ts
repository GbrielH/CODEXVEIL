'use server';

import { createCharacter, getCampaign } from '@codexveil/database';
import {
  creationIssues,
  parseSdsCampaignRules,
  parseSdsSheet,
  sdsDefaultResources,
} from '@codexveil/rpg-systems/som-das-seis';
import { characterCreateSchema, creationAnswersSchema, uuidSchema } from '@codexveil/validation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { failureMessage } from '@/lib/actions';
import { requireSessionUser } from '@/lib/auth';
import { keepAsNpc, npcCampaignIdFrom } from '@/lib/npc-creation';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const inputSchema = z.object({
  campaignId: uuidSchema.nullable(),
  name: z.string(),
  sheet: z.unknown(),
  answers: creationAnswersSchema.default([]),
  /** Ficha pessoal: 4 (texto do capítulo) ou 5 (resumo da p. 47) pontos de Antecedentes. */
  backgroundPoints: z.union([z.literal(4), z.literal(5)]).default(4),
});

export async function createSomDasSeisCharacterAction(
  input: unknown,
): Promise<{ ok: true; characterId: string } | { ok: false; message: string }> {
  const user = await requireSessionUser(routes.newCharacter);
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: 'Requisição inválida.' };
  let sheet;
  try {
    sheet = parseSdsSheet(parsed.data.sheet);
  } catch {
    return { ok: false, message: 'A ficha da personagem tem dados inválidos.' };
  }
  const supabase = await createSupabaseServerClient();
  let backgroundPoints: number = parsed.data.backgroundPoints;
  if (parsed.data.campaignId) {
    const campaign = await getCampaign(supabase, parsed.data.campaignId, user.id);
    if (campaign)
      backgroundPoints = parseSdsCampaignRules(campaign.characterRules).backgroundPoints;
    if (!campaign || campaign.status !== 'active' || campaign.role !== 'player')
      return {
        ok: false,
        message: 'Escolha uma campanha ativa da qual você participa como jogadora.',
      };
    if (campaign.systemId !== 'som-das-seis')
      return { ok: false, message: 'Esta campanha usa outro sistema de RPG.' };
    if (
      campaign.creationQuestions.some(
        (question) =>
          !parsed.data.answers.some((entry) => entry.question === question && entry.answer.trim()),
      )
    )
      return { ok: false, message: 'Responda a todas as perguntas da Juíza.' };
  }
  const pending = creationIssues(sheet, { backgroundPoints });
  if (pending.length) return { ok: false, message: `Ainda há pendências: ${pending[0]}` };
  const base = characterCreateSchema.safeParse({
    name: parsed.data.name,
    systemId: 'som-das-seis',
    campaignId: parsed.data.campaignId,
  });
  if (!base.success)
    return { ok: false, message: base.error.issues[0]?.message ?? 'Dados inválidos.' };
  try {
    const characterId = await createCharacter(supabase, {
      ...base.data,
      sheet,
      resources: sdsDefaultResources(sheet),
      ...(base.data.campaignId ? { answers: parsed.data.answers } : {}),
    });
    const npcFailure = await keepAsNpc(supabase, characterId, npcCampaignIdFrom(input));
    if (npcFailure) return npcFailure;
    revalidatePath(routes.characters);
    if (base.data.campaignId) revalidatePath(`/campanhas/${base.data.campaignId}`, 'layout');
    return { ok: true, characterId };
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
}
