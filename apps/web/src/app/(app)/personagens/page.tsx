import {
  listCharactersSharedWithMe,
  listMyCharacterDrafts,
  listMyCharacters,
  signedMediaUrls,
} from '@codexveil/database';
import { findSystem, summarizeSheet } from '@codexveil/rpg-systems';
import { findClassByName, parseDnd5eSheet } from '@codexveil/rpg-systems/dnd5e';
import { Plus, Swords, Users } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { CharacterBrowser } from '@/components/characters/character-browser';
import { DraftList } from '@/components/characters/draft-list';
import { ButtonLink } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/states';
import { requireSessionUser } from '@/lib/auth';
import { characterPath, routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Personagens' };

/** Classe principal do SRD (para o ícone do cartão sem retrato), em fichas de D&D 5e. */
function mainClassId(systemId: string, sheet: unknown): string | null {
  if (systemId !== 'dnd5e') return null;
  try {
    return findClassByName(parseDnd5eSheet(sheet).identity.classes[0]?.name ?? '')?.id ?? null;
  } catch {
    return null;
  }
}

export default async function CharactersPage({ searchParams }: PageProps<'/personagens'>) {
  const user = await requireSessionUser(routes.characters);
  const supabase = await createSupabaseServerClient();
  const [characters, drafts, params, shared] = await Promise.all([
    listMyCharacters(supabase, user.id),
    listMyCharacterDrafts(supabase, user.id),
    searchParams,
    listCharactersSharedWithMe(supabase, user.id),
  ]);
  const portraits = await signedMediaUrls(
    supabase,
    characters.map((character) => character.portraitPath),
  );

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Meus personagens"
        title="Personagens"
        description="Suas fichas, com ou sem campanha. Vincule um personagem a uma campanha para jogar com o grupo."
        actions={
          <>
            <ButtonLink href={routes.guides} variant="secondary">
              Guia dos sistemas
            </ButtonLink>
            <ButtonLink
              href={routes.newCharacter}
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Novo personagem
            </ButtonLink>
          </>
        }
      />
      <Notice value={params.aviso} />
      <DraftList drafts={drafts} />

      {characters.length === 0 ? (
        <EmptyState
          icon={<Swords className="h-8 w-8" aria-hidden="true" />}
          title="Nenhum personagem ainda"
          description="Crie seu primeiro personagem. Você pode vinculá-lo a uma campanha agora ou depois."
          action={<ButtonLink href={routes.newCharacter}>Criar personagem</ButtonLink>}
        />
      ) : (
        <CharacterBrowser
          cards={characters.map((character) => ({
            id: character.id,
            name: character.name,
            subtitle: summarizeSheet(character.systemId, character.sheet).subtitle,
            systemId: character.systemId,
            systemName: findSystem(character.systemId)?.name ?? character.systemId,
            campaignName: character.campaignName,
            portraitUrl: character.portraitPath
              ? (portraits[character.portraitPath] ?? null)
              : null,
            classId: mainClassId(character.systemId, character.sheet),
            updatedAt: character.updatedAt,
          }))}
        />
      )}
      {shared.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="compartilhados">
          <h2 id="compartilhados" className="flex items-center gap-2 font-display text-xl text-fg">
            <Users className="h-5 w-5 text-fg-brand" aria-hidden="true" /> Compartilhados comigo
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shared.map((character) => (
              <li key={character.id}>
                <Link
                  href={characterPath(character.id) as Route}
                  className="flex flex-col rounded-lg border border-line bg-card p-4 hover:border-fg-brand"
                >
                  <span className="font-display text-lg text-fg">{character.name}</span>
                  <span className="text-xs text-fg-muted">
                    De {character.ownerName} ·{' '}
                    {findSystem(character.systemId)?.name ?? character.systemId} · só leitura
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
