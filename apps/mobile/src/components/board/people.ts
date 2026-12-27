import {
  listCampaignNpcSheets,
  listCreatures,
  releaseNpcSheet,
  setCreatureVisibility,
  type CodexveilClient,
} from '@codexveil/database';
import { summarizeSheet } from '@codexveil/rpg-systems';

/** NPC ou inimigo da campanha, com ficha completa (`character`) ou básica (`creature`). Só o mestre. */
export interface BoardPerson {
  id: string;
  kind: 'creature' | 'character';
  npcKind: 'npc' | 'monster';
  name: string;
  subtitle: string;
  imagePath: string | null;
  /** Já aparece na Biblioteca dos jogadores. */
  released: boolean;
  /** Registro que os jogadores veem: o próprio (básica) ou o cartão público (completa). */
  publicCardId: string | null;
}

export async function loadBoardPeople(
  client: CodexveilClient,
  campaign: { id: string; systemId: string },
): Promise<Map<string, BoardPerson>> {
  const [creatures, sheets] = await Promise.all([
    listCreatures(client, campaign.id),
    listCampaignNpcSheets(client, campaign.id),
  ]);
  const cardOf = new Map(creatures.map((creature) => [creature.npcCharacterId, creature]));
  const people: BoardPerson[] = [
    ...sheets.map((sheet) => {
      const card = cardOf.get(sheet.id);
      return {
        id: sheet.id,
        kind: 'character' as const,
        npcKind: sheet.npcKind,
        name: sheet.name,
        subtitle: summarizeSheet(campaign.systemId, sheet.sheet).subtitle,
        imagePath: sheet.portraitPath,
        released: card?.visibility === 'members',
        publicCardId: card?.id ?? null,
      };
    }),
    ...creatures.map((creature) => ({
      id: creature.id,
      kind: 'creature' as const,
      npcKind: creature.kind,
      name: creature.name,
      subtitle: creature.subtitle,
      imagePath: creature.imagePath,
      released: creature.visibility === 'members',
      publicCardId: creature.id,
    })),
  ];
  return new Map(people.map((person) => [person.id, person]));
}

/** Mostra ou esconde o registro na Biblioteca dos jogadores. */
export async function setPersonReleased(
  client: CodexveilClient,
  campaignId: string,
  person: BoardPerson,
  visible: boolean,
): Promise<void> {
  if (person.publicCardId)
    await setCreatureVisibility(client, person.publicCardId, visible ? 'members' : 'gm');
  else if (visible)
    await releaseNpcSheet(client, campaignId, {
      characterId: person.id,
      name: person.name,
      subtitle: person.subtitle,
      kind: person.npcKind,
    });
}
