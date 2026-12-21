import {
  getSessionCast,
  listSessionCastReferences,
  type CodexveilClient,
} from '@codexveil/database';
import type { SessionPerson } from '@/components/sessions/session-people';
import { loadCampaignPeople, type CampaignPerson } from './campaign-people';

/**
 * Elenco da sessão: card no quadro, bloco do roteiro ou estrela à mão (só o mestre pede). Quem já
 * carregou os personagens da campanha passa a lista, para não ler de novo.
 */
export async function loadSessionPeople(
  client: CodexveilClient,
  campaign: { id: string; systemId: string },
  sessionId: string,
  loaded?: readonly CampaignPerson[],
): Promise<SessionPerson[]> {
  const [people, cast, references] = await Promise.all([
    loaded ?? loadCampaignPeople(client, campaign),
    getSessionCast(client, sessionId),
    listSessionCastReferences(client, sessionId),
  ]);
  const wanted = new Set([
    ...cast.creatureIds,
    ...cast.characterIds,
    ...references.script,
    ...references.board,
  ]);
  return people
    .filter((person) => wanted.has(person.id))
    .map((person) => ({
      id: person.id,
      name: person.name,
      subtitle: [
        person.npcKind === 'monster' ? 'Inimigo' : 'NPC',
        person.kind === 'character' ? 'ficha completa' : person.subtitle,
        person.archived ? 'arquivado' : '',
        person.released ? 'liberado aos jogadores' : '',
      ]
        .filter(Boolean)
        .join(' · '),
      portraitUrl: person.imageUrl,
      href: person.href,
    }));
}
