import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { CharacterSheet } from '@/components/sheets/character-sheet';
import { CutscenePlayer } from '@/components/videos/cutscene-player';
import { Notice } from '@/components/ui/notice';
import { loadCharacterOrNotFound } from '@/lib/characters';
import { campaignPath, routes } from '@/lib/routes';

export async function generateMetadata({ params }: PageProps<'/personagens/[characterId]'>): Promise<Metadata> {
  const { characterId } = await params;
  const { character } = await loadCharacterOrNotFound(characterId);
  return { title: character.name };
}

export default async function CharacterSheetPage({ params, searchParams }: PageProps<'/personagens/[characterId]'>) {
  const [{ characterId }, query] = await Promise.all([params, searchParams]);
  const { character } = await loadCharacterOrNotFound(characterId);
  const campaignId = character.campaign?.id ?? character.npc?.campaignId ?? null;
  const backLink = character.campaign
    ? { href: campaignPath(character.campaign.id), label: character.campaign.name }
    : // Ficha de NPC/Inimigo: mora na Biblioteca da campanha, e é para lá que se volta.
      character.npc
      ? { href: campaignPath(character.npc.campaignId, '/biblioteca'), label: 'Biblioteca' }
      : { href: routes.characters, label: 'Personagens' };

  return (
    <div className="flex flex-col gap-6">
      <Link href={backLink.href as Route} className="text-sm text-fg-muted hover:text-fg">
        ← {backLink.label}
      </Link>
      <Notice value={query.aviso} />
      <CharacterSheet characterId={characterId} />
      {/* A cutscene da mesa também alcança quem está com a ficha aberta. */}
      {campaignId ? (
        <CutscenePlayer
          campaignId={campaignId}
          isGm={character.npc !== null || character.viewer.membership?.role === 'gm'}
        />
      ) : null}
    </div>
  );
}
