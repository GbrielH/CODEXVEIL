import {
  libraryShares,
  listCampaignCharacters,
  listCampaignHandouts,
  listCampaignItems,
  listCampaignMaps,
  listCampaignNpcSheets,
  listCreatures,
  listLibraryFolders,
  signedMediaUrls,
} from '@codexveil/database';
import { summarizeSheet } from '@codexveil/rpg-systems';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CustomShelf, type ShelfSource } from '@/components/library/custom-shelf';
import { LibraryNav } from '@/components/library/library-nav';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { libraryTerms } from '@/lib/library-terms';
import { campaignPath, librarySheetPath } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Biblioteca personalizada' };

/** Pastas do mestre, com o nome que ele quiser e qualquer coisa da campanha dentro. */
export default async function CustomLibraryPage({
  params,
}: PageProps<'/campanhas/[campaignId]/biblioteca/personalizada'>) {
  const { campaignId } = await params;
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  if (campaign.role !== 'gm') notFound();
  const supabase = await createSupabaseServerClient();
  const [folders, creatures, npcs, party, items, maps, handouts] = await Promise.all([
    listLibraryFolders(supabase, campaign.id),
    listCreatures(supabase, campaign.id),
    listCampaignNpcSheets(supabase, campaign.id).catch(() => []),
    listCampaignCharacters(supabase, campaign.id),
    listCampaignItems(supabase, campaign.id),
    listCampaignMaps(supabase, campaign.id),
    listCampaignHandouts(supabase, campaign.id),
  ]);
  const mine = folders.filter((folder) => folder.kind === 'pasta');
  const shares = libraryShares(campaign.id, creatures, npcs, items, mine, maps, handouts);
  const images = await signedMediaUrls(supabase, [
    ...creatures.map((creature) => creature.imagePath),
    ...npcs.map((npc) => npc.portraitPath),
    ...party.map((character) => character.portraitPath),
    ...maps.map((map) => map.imagePath),
    ...mine.flatMap((folder) => folder.entries.map((entry) => entry.imagePath)),
  ]);
  const image = (path: string | null) => (path ? (images[path] ?? null) : null);
  const monster = libraryTerms(campaign.systemId).monster;
  const sources: ShelfSource[] = [
    ...creatures
      // O cartão público de uma ficha completa é a própria ficha, logo abaixo.
      .filter((creature) => !creature.npcCharacterId)
      .map((creature) => ({
        kind: 'npc' as const,
        id: creature.id,
        name: creature.name,
        detail: creature.subtitle || (creature.kind === 'npc' ? 'NPC' : monster),
        href: campaignPath(campaign.id, `/biblioteca/${creature.id}`),
        imageUrl: image(creature.imagePath),
      })),
    ...npcs.map((npc) => ({
      kind: 'ficha' as const,
      id: npc.id,
      name: npc.name,
      detail: summarizeSheet(npc.systemId, npc.sheet).subtitle,
      href: librarySheetPath(campaign.id, npc.id),
      imageUrl: image(npc.portraitPath),
    })),
    ...party.map((character) => ({
      kind: 'ficha' as const,
      id: character.id,
      name: character.name,
      detail: 'Personagem do grupo',
      href: librarySheetPath(campaign.id, character.id),
      imageUrl: image(character.portraitPath),
    })),
    ...items.map((item) => ({
      kind: 'item' as const,
      id: item.id,
      name: item.name,
      detail: item.rarity,
      href: campaignPath(campaign.id, `/biblioteca/itens/${item.id}`),
      imageUrl: null,
    })),
    ...maps.map((map) => ({
      kind: 'mapa' as const,
      id: map.id,
      name: map.name,
      detail: 'Mapa',
      href: campaignPath(campaign.id, '/mapa'),
      imageUrl: image(map.imagePath),
    })),
  ];
  return (
    <section aria-label="Biblioteca personalizada" className="flex flex-col gap-4">
      <LibraryNav campaignId={campaign.id} active="custom" isGm systemId={campaign.systemId} />
      <CustomShelf
        campaignId={campaign.id}
        folders={mine}
        sources={sources}
        images={images}
        shares={shares}
        canManage={campaign.status === 'active'}
      />
    </section>
  );
}
