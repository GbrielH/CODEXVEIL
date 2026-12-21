import { sheetErrorMessage } from '@/lib/sheet-errors';
import { createCharacter, getCampaign } from '@codexveil/database';
import {
  ordem2CreationIssues,
  ordem2DefaultResources,
  parseOrdem2CampaignRules,
  parseOrdem2Sheet,
} from '@codexveil/rpg-systems/ordem2';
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
  /** O jogador confirmou que PV 20 / PD 12 são mesmo os da ficha pronta. */
  vitalsConfirmed: z.boolean().default(false),
});

export async function createOrdem2Character(
  supabase: CodexveilClient,
  user: { id: string },
  input: unknown,
): Promise<{ ok: true; characterId: string } | { ok: false; message: string }> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: 'Requisição inválida.' };
  let sheet;
  try {
    sheet = parseOrdem2Sheet(parsed.data.sheet);
  } catch (cause) {
    return {
      ok: false,
      message: sheetErrorMessage(cause, 'A ficha do agente tem dados inválidos.'),
    };
  }
  // NPC do mestre: a ficha vale como veio, sem os limites de personagem inicial.
  const npc = await npcCreationCampaign(supabase, user.id, input, 'ordem2').catch(
    (error: unknown) => ({
      message: failureMessage(error),
    }),
  );
  if ('message' in npc) return { ok: false, message: npc.message };
  const pending = npc.campaign
    ? []
    : ordem2CreationIssues(sheet, { vitalsConfirmed: parsed.data.vitalsConfirmed });
  if (pending.length) return { ok: false, message: `Ainda há pendências: ${pending[0]}` };
  if (parsed.data.campaignId) {
    const campaign = await getCampaign(supabase, parsed.data.campaignId, user.id);
    if (!campaign || campaign.status !== 'active' || campaign.role !== 'player')
      return {
        ok: false,
        message: 'Escolha uma campanha ativa da qual você participa como jogador.',
      };
    if (campaign.systemId !== 'ordem2')
      return { ok: false, message: 'Esta campanha usa outro sistema de RPG.' };
    if (
      campaign.creationQuestions.some(
        (question) =>
          !parsed.data.answers.some((entry) => entry.question === question && entry.answer.trim()),
      )
    )
      return { ok: false, message: 'Responda a todas as perguntas do mestre.' };
    // O cenário (perícias modernas ou medievais) é o da campanha.
    sheet = { ...sheet, setting: parseOrdem2CampaignRules(campaign.characterRules).setting };
  }
  const base = characterCreateSchema.safeParse({
    name: parsed.data.name,
    systemId: 'ordem2',
    campaignId: parsed.data.campaignId,
  });
  if (!base.success)
    return { ok: false, message: base.error.issues[0]?.message ?? 'Dados inválidos.' };
  try {
    const characterId = await createCharacter(supabase, {
      ...base.data,
      sheet,
      resources: ordem2DefaultResources(sheet),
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
