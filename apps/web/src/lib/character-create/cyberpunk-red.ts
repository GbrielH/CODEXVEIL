import { createCharacter, getCampaign } from '@codexveil/database';
import {
  cyberpunkDefaultResources,
  cyberpunkNewSheetIssues,
  isCpBookReady,
  parseCyberpunkCampaignRules,
  parseCyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { characterCreateSchema, creationAnswersSchema, uuidSchema } from '@codexveil/validation';
import type { CodexveilClient } from '@codexveil/database';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { failureMessage } from '@/lib/actions';
import { campaignBookPacks, loadCyberpunkBook, ownReadyBookPacks } from '@/lib/books';
import { keepAsNpc, npcCampaignIdFrom, npcKindFrom, npcCreationCampaign } from '@/lib/npc-creation';
import { routes } from '@/lib/routes';
import { sheetErrorMessage } from '@/lib/sheet-errors';

export type CreateCyberpunkCharacterResult =
  { ok: true; characterId: string } | { ok: false; message: string };

const inputSchema = z.object({
  campaignId: uuidSchema.nullable(),
  name: z.string(),
  sheet: z.unknown(),
  answers: creationAnswersSchema.default([]),
});

/**
 * Cria um personagem do Cyberpunk RED. O servidor confere a campanha, o livro disponível e os
 * limites da criação (STATs, perícias, papel e dinheiro) antes de gravar.
 */
export async function createCyberpunkCharacter(
  supabase: CodexveilClient,
  user: { id: string },
  input: unknown,
): Promise<CreateCyberpunkCharacterResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: 'Requisição inválida.' };
  let sheet;
  try {
    sheet = parseCyberpunkSheet(parsed.data.sheet);
  } catch (cause) {
    return { ok: false, message: sheetErrorMessage(cause, 'A ficha tem dados inválidos.') };
  }
  const { campaignId, answers } = parsed.data;

  let rules = parseCyberpunkCampaignRules({});
  // NPC do mestre: vale o limite da ficha (STAT 14, perícia 10, posto 10), não o de criação.
  let isNpc = false;
  try {
    const npc = await npcCreationCampaign(supabase, user.id, input, 'cyberpunk-red');
    if ('message' in npc) return { ok: false, message: npc.message };
    isNpc = npc.campaign !== null;
    if (isNpc && campaignId)
      return { ok: false, message: 'Mande `campaignId` nulo quando a ficha for de NPC.' };
    let packs;
    if (campaignId) {
      const campaign = await getCampaign(supabase, campaignId, user.id);
      if (!campaign || campaign.status !== 'active')
        return { ok: false, message: 'Escolha uma campanha ativa da qual você participa.' };
      if (campaign.role !== 'player')
        return {
          ok: false,
          message: 'O mestre não joga na própria campanha: use os NPCs e inimigos da biblioteca.',
        };
      if (campaign.systemId !== 'cyberpunk-red')
        return { ok: false, message: 'Esta campanha usa outro sistema de RPG.' };
      if (
        campaign.creationQuestions.some(
          (question) =>
            !answers.find((entry) => entry.question === question && entry.answer.trim()),
        )
      )
        return { ok: false, message: 'Responda a todas as perguntas do mestre.' };
      rules = parseCyberpunkCampaignRules(campaign.characterRules);
      packs = await campaignBookPacks(supabase, campaign);
    } else
      packs = [
        ...(npc.campaign ? await campaignBookPacks(supabase, npc.campaign) : []),
        ...(await ownReadyBookPacks(supabase, user.id)),
      ].filter((pack, index, all) => all.findIndex((item) => item.id === pack.id) === index);
    if (!isCpBookReady(await loadCyberpunkBook(supabase, packs)))
      return { ok: false, message: 'O livro do Cyberpunk RED não está disponível aqui.' };
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }

  const issues = isNpc ? [] : cyberpunkNewSheetIssues(sheet, rules);
  if (issues.length > 0) return { ok: false, message: `Ainda há pendências: ${issues[0]}` };
  const base = characterCreateSchema.safeParse({
    name: parsed.data.name,
    systemId: 'cyberpunk-red',
    campaignId,
  });
  if (!base.success)
    return { ok: false, message: base.error.issues[0]?.message ?? 'Dados inválidos.' };

  let characterId: string;
  try {
    characterId = await createCharacter(supabase, {
      name: base.data.name,
      systemId: base.data.systemId,
      campaignId: base.data.campaignId,
      sheet,
      resources: cyberpunkDefaultResources(sheet),
      ...(campaignId ? { answers } : {}),
    });
  } catch (error) {
    return { ok: false, message: failureMessage(error) };
  }
  const npcFailure = await keepAsNpc(
    supabase,
    characterId,
    npcCampaignIdFrom(input),
    npcKindFrom(input),
  );
  if (npcFailure) return npcFailure;
  revalidatePath(routes.characters);
  if (campaignId) revalidatePath(`/campanhas/${campaignId}`, 'layout');
  return { ok: true, characterId };
}
