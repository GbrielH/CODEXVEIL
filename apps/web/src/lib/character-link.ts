import {
  getCampaign,
  getCharacter,
  listCampaignCharacters,
  setCharacterCampaign,
  setCharacterCampaignWithAnswers,
  type CodexveilClient,
} from '@codexveil/database';
import { findSystem } from '@codexveil/rpg-systems';
import {
  assimilacaoCampaignIssues,
  parseAssimilacaoCampaignRules,
  type AssimilacaoSheet,
} from '@codexveil/rpg-systems/assimilacao';
import { dnd5eCampaignIssues, parseDnd5eCampaignRules } from '@codexveil/rpg-systems/dnd5e';
import { parseT20CampaignRules, t20CampaignIssues } from '@codexveil/rpg-systems/tormenta20';
import { isAppError } from '@codexveil/domain';
import { failureMessage } from '@/lib/actions';

export type LinkResult =
  | { ok: true; characterId: string; campaignId: string | null; characterName: string }
  | {
      ok: false;
      code: 'nao_encontrado' | 'sem_permissao' | 'validacao' | 'conflito';
      message: string;
      /** O que mudar na ficha (regras do mestre) ou responder antes de entrar. */
      issues?: string[];
    };

/**
 * O que impede a ficha de entrar na campanha pelas regras do mestre (lista vazia = pode). Os
 * sistemas que conferem regras na entrada usam a mesma função da ficha; os outros não têm
 * exigência além do sistema igual (que o banco confere).
 */
export function campaignLinkIssues(
  systemId: string,
  character: { name: string; sheet: unknown },
  characterRules: unknown,
): string[] {
  const system = findSystem(systemId);
  if (!system) return [];
  let sheet: unknown;
  try {
    sheet = system.parseSheet(character.sheet);
  } catch {
    return ['A ficha tem dados que esta versão não reconhece. Abra a ficha e salve de novo.'];
  }
  switch (systemId) {
    case 'dnd5e':
      return dnd5eCampaignIssues(
        {
          name: character.name,
          sheet: sheet as Parameters<typeof dnd5eCampaignIssues>[0]['sheet'],
        },
        parseDnd5eCampaignRules(characterRules),
      );
    case 'tormenta20':
      return t20CampaignIssues(
        { name: character.name, sheet: sheet as Parameters<typeof t20CampaignIssues>[0]['sheet'] },
        parseT20CampaignRules(characterRules),
      );
    case 'assimilacao':
      return assimilacaoCampaignIssues(
        { name: character.name, sheet: sheet as AssimilacaoSheet },
        parseAssimilacaoCampaignRules(characterRules),
      );
    default:
      return character.name.trim() ? [] : ['Dê um nome ao personagem.'];
  }
}

/** Recusa do banco com o motivo certo; falha de rede ou inesperada segue como erro. */
function refusal(error: unknown): LinkResult {
  const codes = {
    forbidden: 'sem_permissao',
    not_found: 'nao_encontrado',
    conflict: 'conflito',
    validation: 'validacao',
  } as const;
  const code = isAppError(error) ? codes[error.code as keyof typeof codes] : undefined;
  if (!code) throw error;
  return { ok: false, code, message: failureMessage(error) };
}

/**
 * Vincula a ficha da própria conta a uma campanha em que a pessoa joga (tela "Adicionar personagem
 * existente" e API do Muse): só o dono, só como jogador, campanha ativa do mesmo sistema, sem
 * outro personagem dele na campanha, com as perguntas do mestre respondidas e as regras de
 * criação cumpridas. Se a ficha estava em outra campanha, sai dela (e de combates em andamento).
 */
export async function linkCharacterToCampaign(
  client: CodexveilClient,
  userId: string,
  input: {
    characterId: string;
    campaignId: string;
    answers?: readonly { question: string; answer: string }[];
  },
): Promise<LinkResult> {
  try {
    const character = await getCharacter(client, input.characterId, userId);
    if (!character || character.ownerId !== userId)
      return {
        ok: false,
        code: 'nao_encontrado',
        message: 'Personagem não encontrado entre os seus.',
      };
    const campaign = await getCampaign(client, input.campaignId, userId);
    if (!campaign)
      return { ok: false, code: 'nao_encontrado', message: 'Campanha não encontrada.' };
    if (campaign.status !== 'active')
      return {
        ok: false,
        code: 'validacao',
        message: 'A campanha está arquivada: não recebe personagens.',
      };
    if (campaign.role !== 'player')
      return {
        ok: false,
        code: 'sem_permissao',
        message: 'Só quem joga na campanha vincula personagem; o mestre conduz pelos NPCs.',
      };
    if (character.systemId !== campaign.systemId)
      return {
        ok: false,
        code: 'validacao',
        message: `Esta campanha usa outro sistema (${findSystem(campaign.systemId)?.name ?? campaign.systemId}).`,
      };
    if (character.campaign?.id === campaign.id)
      return {
        ok: true,
        characterId: character.id,
        campaignId: campaign.id,
        characterName: character.name,
      };
    const party = await listCampaignCharacters(client, campaign.id);
    const other = party.find((entry) => entry.ownerId === userId && entry.id !== character.id);
    if (other)
      return {
        ok: false,
        code: 'conflito',
        message: `Você já joga com “${other.name}” nesta campanha. Desvincule ele antes de trocar.`,
      };
    const answers = (input.answers ?? [])
      .map((entry) => ({ question: entry.question, answer: entry.answer.trim() }))
      .filter((entry) => campaign.creationQuestions.includes(entry.question));
    const missing = campaign.creationQuestions.filter(
      (question) => !answers.some((entry) => entry.question === question && entry.answer),
    );
    if (missing.length)
      return {
        ok: false,
        code: 'validacao',
        message: 'Responda às perguntas do mestre para entrar.',
        issues: missing,
      };
    const issues = campaignLinkIssues(campaign.systemId, character, campaign.characterRules);
    if (issues.length)
      return {
        ok: false,
        code: 'validacao',
        message: `Antes de entrar em “${campaign.name}”, ajuste a ficha.`,
        issues,
      };
    if (campaign.creationQuestions.length)
      await setCharacterCampaignWithAnswers(client, character.id, campaign.id, answers);
    else await setCharacterCampaign(client, character.id, campaign.id);
    return {
      ok: true,
      characterId: character.id,
      campaignId: campaign.id,
      characterName: character.name,
    };
  } catch (error) {
    return refusal(error);
  }
}

/** Tira a ficha da própria conta da campanha (ela continua sua, como ficha pessoal). */
export async function unlinkCharacter(
  client: CodexveilClient,
  userId: string,
  characterId: string,
): Promise<LinkResult> {
  try {
    const character = await getCharacter(client, characterId, userId);
    if (!character || character.ownerId !== userId)
      return {
        ok: false,
        code: 'nao_encontrado',
        message: 'Personagem não encontrado entre os seus.',
      };
    if (character.campaign) await setCharacterCampaign(client, character.id, null);
    return { ok: true, characterId: character.id, campaignId: null, characterName: character.name };
  } catch (error) {
    return refusal(error);
  }
}
