import {
  listCampaignNpcSheets,
  listCreatures,
  signedMediaUrls,
  type CodexveilClient,
} from '@codexveil/database';
import { summarizeSheet } from '@codexveil/rpg-systems';
import { campaignPath, librarySheetPath } from './routes';

/** NPC ou inimigo da campanha, com ficha completa (`character`) ou básica (`creature`). */
export interface CampaignPerson {
  id: string;
  kind: 'creature' | 'character';
  npcKind: 'npc' | 'monster';
  name: string;
  subtitle: string;
  imageUrl: string | null;
  href: string;
  archived: boolean;
  /** Já aparece na Biblioteca dos jogadores. */
  released: boolean;
  /** Registro que os jogadores veem: o próprio (básica) ou o cartão público (completa). */
  publicCardId: string | null;
}

/**
 * Todos os NPCs e inimigos da campanha, para o mestre pôr no Quadro, ligar a uma fala ou ver no
 * elenco. O cartão público de uma ficha completa não vira uma segunda entrada.
 */
export async function loadCampaignPeople(
  client: CodexveilClient,
  campaign: { id: string; systemId: string },
  options: { images?: boolean } = {},
): Promise<CampaignPerson[]> {
  const [creatures, sheets] = await Promise.all([
    listCreatures(client, campaign.id),
    listCampaignNpcSheets(client, campaign.id),
  ]);
  const sheetIds = new Set(sheets.map((sheet) => sheet.id));
  const cardOf = new Map(
    creatures.flatMap((creature) =>
      creature.npcCharacterId ? [[creature.npcCharacterId, creature] as const] : [],
    ),
  );
  const people = [
    ...sheets.map((sheet) => {
      const card = cardOf.get(sheet.id);
      return {
        path: sheet.portraitPath,
        id: sheet.id,
        kind: 'character' as const,
        npcKind: sheet.npcKind,
        name: sheet.name,
        subtitle: summarizeSheet(campaign.systemId, sheet.sheet).subtitle,
        href: librarySheetPath(campaign.id, sheet.id),
        archived: sheet.archivedAt !== null,
        released: card?.visibility === 'members',
        publicCardId: card?.id ?? null,
      };
    }),
    ...creatures
      .filter((creature) => !creature.npcCharacterId || !sheetIds.has(creature.npcCharacterId))
      .map((creature) => ({
        path: creature.imagePath,
        id: creature.id,
        kind: 'creature' as const,
        npcKind: creature.kind,
        name: creature.name,
        subtitle: creature.subtitle,
        href: campaignPath(campaign.id, `/biblioteca/${creature.id}`),
        archived: creature.archivedAt !== null,
        released: creature.visibility === 'members',
        publicCardId: creature.id,
      })),
  ].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const urls: Record<string, string> =
    options.images === false
      ? {}
      : await signedMediaUrls(
          client,
          people.map((person) => person.path),
        );
  return people.map(({ path, ...person }) => ({
    ...person,
    imageUrl: path ? (urls[path] ?? null) : null,
  }));
}
