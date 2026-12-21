import {
  listCampaignNpcSheets,
  listCreatures,
  listLibraryFolders,
  signedMediaUrls,
} from '@codexveil/database';
import { summarizeSheet } from '@codexveil/rpg-systems';
import { BookOpen, Search } from 'lucide-react';
import type { Metadata } from 'next';
import { LibraryNav } from '@/components/library/library-nav';
import { NpcShelf, type ShelfCard } from '@/components/library/npc-shelf';
import { Card, CardHeader } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';
import { EmptyState } from '@/components/ui/states';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { campaignPath, characterPath } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { libraryTerms } from '@/lib/library-terms';
import { NewCreatureForm } from './new-creature-form';
import { QuickMonster } from './quick-monster';
import { QuickNpc } from './quick-npc';

export const metadata: Metadata = { title: 'Biblioteca' };

export default async function LibraryPage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/biblioteca'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  const terms = libraryTerms(campaign.systemId);
  const kind = query.tipo === 'monstros' ? 'monster' : query.tipo === 'npcs' ? 'npc' : undefined;
  const supabase = await createSupabaseServerClient();
  // Busca por nome (a biblioteca do mestre acumula muitos registros).
  const search = typeof query.busca === 'string' ? query.busca.trim() : '';
  const term = search.toLocaleLowerCase('pt-BR');
  const isGm = campaign.role === 'gm';
  const canManage = isGm && campaign.status === 'active';
  const everyCreature = await listCreatures(supabase, campaign.id, kind);
  // Para o mestre, o cartão público de um NPC de ficha completa aparece junto da ficha (abaixo).
  const creatures = everyCreature.filter(
    (creature) =>
      !(isGm && creature.npcCharacterId) &&
      (!term ||
        creature.name.toLocaleLowerCase('pt-BR').includes(term) ||
        creature.subtitle.toLocaleLowerCase('pt-BR').includes(term)),
  );
  const images = await signedMediaUrls(
    supabase,
    creatures.map((creature) => creature.imagePath),
  );
  // NPCs de ficha completa (fichas pessoais do mestre guardadas nesta campanha): só o dono vê.
  const npcSheets = isGm
    ? (await listCampaignNpcSheets(supabase, campaign.id).catch(() => [])).filter(
        (sheet) =>
          (!kind || sheet.npcKind === kind) &&
          (!term || sheet.name.toLocaleLowerCase('pt-BR').includes(term)),
      )
    : [];
  const sheetPortraits = await signedMediaUrls(
    supabase,
    npcSheets.map((sheet) => sheet.portraitPath),
  );
  const linked = (characterId: string) =>
    everyCreature.find((creature) => creature.npcCharacterId === characterId) ?? null;
  const groups = isGm
    ? (await listLibraryFolders(supabase, campaign.id).catch(() => [])).filter(
        (folder) => folder.kind === 'grupo',
      )
    : [];
  const cards: ShelfCard[] = [
    ...npcSheets.map((sheet) => ({
      id: sheet.id,
      full: true,
      kind: sheet.npcKind,
      name: sheet.name,
      subtitle: summarizeSheet(campaign.systemId, sheet.sheet).subtitle,
      imageUrl: sheet.portraitPath ? (sheetPortraits[sheet.portraitPath] ?? null) : null,
      href: characterPath(sheet.id),
      archived: sheet.archivedAt !== null,
      visibility: linked(sheet.id)?.visibility ?? ('gm' as const),
      publicCardId: linked(sheet.id)?.id ?? null,
    })),
    ...creatures.map((creature) => ({
      id: creature.id,
      full: false,
      kind: creature.kind,
      name: creature.name,
      subtitle: creature.subtitle,
      imageUrl: creature.imagePath ? (images[creature.imagePath] ?? null) : null,
      href: campaignPath(campaign.id, `/biblioteca/${creature.id}`),
      archived: creature.archivedAt !== null,
      visibility: isGm ? creature.visibility : ('members' as const),
      publicCardId: null,
    })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <Notice value={query.aviso} />
      <div
        className={
          canManage ? 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]' : 'flex flex-col gap-6'
        }
      >
        <section aria-label="Registros da biblioteca" className="flex flex-col gap-4">
          <LibraryNav
            campaignId={campaign.id}
            active={kind ?? 'all'}
            isGm={isGm}
            systemId={campaign.systemId}
          />
          <form role="search" className="relative">
            {kind ? (
              <input type="hidden" name="tipo" value={kind === 'monster' ? 'monstros' : 'npcs'} />
            ) : null}
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              name="busca"
              defaultValue={search}
              placeholder={`Buscar NPCs e ${terms.monstersLower} pelo nome`}
              aria-label={`Buscar NPCs e ${terms.monstersLower}`}
              className="h-10 w-full rounded-md border border-line bg-sunken pr-3 pl-9 text-sm text-fg placeholder:text-fg-muted focus:border-fg-brand focus:outline-none"
            />
          </form>
          {!isGm ? (
            <p className="text-sm text-fg-muted">
              Personagens e criaturas que o mestre já revelou ao grupo.
            </p>
          ) : null}
          {creatures.length === 0 && npcSheets.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
              title={search ? 'Nada encontrado' : isGm ? 'Biblioteca vazia' : 'Nada revelado ainda'}
              description={
                search
                  ? `Nenhum registro com “${search}”.`
                  : isGm
                    ? `Cadastre NPCs e ${terms.monstersLower} uma vez e reutilize-os em qualquer sessão, sem precisar recriá-los.`
                    : 'Quando o mestre revelar NPCs ou criaturas, eles aparecerão aqui.'
              }
            />
          ) : (
            <NpcShelf
              campaignId={campaign.id}
              cards={cards}
              groups={groups}
              monsterLabel={terms.monster}
              canManage={canManage}
              searching={term !== ''}
            />
          )}
        </section>
        {canManage ? (
          <aside className="flex flex-col gap-6">
            <Card ornate>
              <CardHeader
                title="Novo registro"
                description="Estatísticas e segredos são preenchidos na página do registro."
              />
              <NewCreatureForm
                campaignId={campaign.id}
                systemId={campaign.systemId}
                defaultKind={kind ?? 'npc'}
              />
            </Card>
            {/* Geradores de fantasia: fora das mesas em que não combinam (Cyberpunk RED). */}
            {terms.quickGenerators ? (
              <Card>
                <CardHeader
                  title="NPC rápido"
                  description="Nome, aparência, jeito de falar, motivação e segredo num clique."
                />
                <QuickNpc campaignId={campaign.id} />
              </Card>
            ) : null}
            {terms.quickGenerators ? (
              <Card>
                <CardHeader
                  title="Monstro rápido"
                  description="Aparência, comportamento, habilidade e fraqueza num clique."
                />
                <QuickMonster campaignId={campaign.id} />
              </Card>
            ) : null}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
