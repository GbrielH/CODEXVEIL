import {
  getCampaign,
  setCharacterNpcCampaign,
  setCharacterNpcState,
  type CampaignDetail,
  type CodexveilClient,
} from '@codexveil/database';
import { uuidSchema } from '@codexveil/validation';
import { revalidatePath } from 'next/cache';
import { failureMessage } from '@/lib/actions';

/**
 * Ficha completa de NPC criada pela biblioteca da campanha (`/personagens/novo?npc=<campanha>`):
 * o assistente manda `npcCampaignId`, e a ação guarda a ficha como NPC logo depois de criá-la, para
 * ela não aparecer em "Meus personagens".
 */
export function npcCampaignIdFrom(input: unknown): string | null {
  const value = (input as { npcCampaignId?: unknown } | null)?.npcCampaignId;
  return uuidSchema.safeParse(value).success ? (value as string) : null;
}

/** NPC ou inimigo (monstro): só muda onde a ficha aparece na Biblioteca. */
export function npcKindFrom(input: unknown): 'npc' | 'monster' {
  return (input as { npcKind?: unknown } | null)?.npcKind === 'monster' ? 'monster' : 'npc';
}

/**
 * A ficha é de NPC? Então quem cria precisa ser o mestre de uma campanha ativa daquele sistema. NPC
 * não é personagem inicial: quem chama usa os livros da campanha e pula os limites de criação.
 */
export async function npcCreationCampaign(
  client: CodexveilClient,
  userId: string,
  input: unknown,
  systemId: string,
): Promise<{ campaign: CampaignDetail | null } | { message: string }> {
  const id = npcCampaignIdFrom(input);
  if (!id) return { campaign: null };
  const campaign = await getCampaign(client, id, userId);
  if (!campaign || campaign.status !== 'active' || campaign.role !== 'gm')
    return { message: 'Ficha de NPC: só o mestre de uma campanha ativa pode criar.' };
  if (campaign.systemId !== systemId)
    return { message: 'Ficha de NPC: a campanha usa outro sistema de RPG.' };
  return { campaign };
}

/** Guarda a ficha recém-criada como NPC. Em caso de erro, devolve a mensagem para o assistente. */
export async function keepAsNpc(
  client: CodexveilClient,
  characterId: string,
  npcCampaignId: string | null,
  kind: 'npc' | 'monster' = 'npc',
): Promise<{ ok: false; message: string } | null> {
  if (!npcCampaignId) return null;
  try {
    await setCharacterNpcCampaign(client, characterId, npcCampaignId);
    if (kind !== 'npc') await setCharacterNpcState(client, characterId, { kind });
  } catch (error) {
    return {
      ok: false,
      message: `A ficha foi criada, mas não virou NPC da campanha (${failureMessage(error)}). Guarde-a pela Biblioteca.`,
    };
  }
  revalidatePath(`/campanhas/${npcCampaignId}/biblioteca`);
  return null;
}
