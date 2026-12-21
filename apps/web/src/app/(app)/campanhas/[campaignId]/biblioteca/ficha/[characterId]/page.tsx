import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CharacterSheet } from '@/components/sheets/character-sheet';
import { Notice } from '@/components/ui/notice';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { loadCharacterOrNotFound } from '@/lib/characters';
import { campaignPath } from '@/lib/routes';

type Props = PageProps<'/campanhas/[campaignId]/biblioteca/ficha/[characterId]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { characterId } = await params;
  const { character } = await loadCharacterOrNotFound(characterId);
  return { title: character.name };
}

/** Ficha completa sem sair da Biblioteca: as abas da campanha continuam em volta. */
export default async function LibrarySheetPage({ params, searchParams }: Props) {
  const [{ campaignId, characterId }, query] = await Promise.all([params, searchParams]);
  const [{ campaign }, { character }] = await Promise.all([
    loadCampaignOrNotFound(campaignId),
    loadCharacterOrNotFound(characterId),
  ]);
  if (campaign.id !== (character.npc?.campaignId ?? character.campaign?.id)) notFound();
  return (
    <div className="flex flex-col gap-6">
      <Link
        href={campaignPath(campaign.id, '/biblioteca') as Route}
        className="w-fit text-sm text-fg-muted hover:text-fg"
      >
        ← Biblioteca
      </Link>
      <Notice value={query.aviso} />
      <CharacterSheet characterId={character.id} />
    </div>
  );
}
