import { createCharacter, getCampaign } from '@codexveil/database';
import {
  creationIssues,
  parseSdsCampaignRules,
  parseSdsSheet,
  sdsDefaultResources,
} from '@codexveil/rpg-systems/som-das-seis';
import { characterCreateSchema, creationAnswersSchema, uuidSchema } from '@codexveil/validation';
import type { CodexveilClient } from '@codexveil/database';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { failureMessage } from '@/lib/actions';
import { keepAsNpc, npcCampaignIdFrom, npcKindFrom, npcCreationCampaign } from '@/lib/npc-creation';
import { routes } from '@/lib/routes';

const inputSchema = z.object({
  campaignId: uuidSchema.nullable(),
  name: z.string(),
  sheet: z.unknown(),
  answers: creationAnswersSchema.default([]),
  /** Ficha pessoal: 4 (texto do capítulo) ou 5 (resumo da p. 47) pontos de Antecedentes. */
  backgroundPoints: z.union([z.literal(4), z.literal(5)]).default(4),
});

export async function createSomDasSeisCharacter(
  supabase: CodexveilClient,
  user: { id: string },
  input: unknown,
): Promise<{ ok: true; characterId: string } | { ok: false; message: string }> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: 'Requisição inválida.' };
  let sheet;
  try {
    sheet = parseSdsSheet(parsed.data.sheet);
  } catch {
    return { ok: false, message: 'A ficha da personagem tem dados inválidos.' };
  }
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
  // NPC do mestre: a ficha vale como veio, sem os limites de personagem inicial.
  const npc = await npcCreationCampaign(supabase, user.id, input, 'som-das-seis').catch(
    (error: unknown) => ({
      message: failureMessage(error),
    }),
  );
  if ('message' in npc) return { ok: false, message: npc.message };
  const pending = npc.campaign ? [] : creationIssues(sheet, { backgroundPoints });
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
    const npcFailure = await keepAsNpc(
      supabase,
      characterId,
      npcCampaignIdFrom(input),
      npcKindFrom(input),
    );
    if (npcFailure) return npcFailure;
    revalidatePath(routes.characters);
    if (base.data.campaignId) revalidatePath(`/campanhas/${base.data.campaignId}`, 'layout');
    return { ok: true, characterId };
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
}
