import {
  listCampaignNpcSheets,
  listCreatures,
  listLibraryFolders,
  signedMediaUrls,
} from '@codexveil/database';
import { summarizeSheet } from '@codexveil/rpg-systems';
import type { Metadata } from 'next';
import { LibraryNav } from '@/components/library/library-nav';
import { NpcLibrary } from '@/components/library/npc-library';
import type { ShelfCard } from '@/components/library/npc-shelf';
import { Card, CardHeader } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { campaignPath, librarySheetPath } from '@/lib/routes';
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
  // Só o texto inicial: a lista inteira vai para a tela, que filtra enquanto se digita.
  const search = typeof query.busca === 'string' ? query.busca.trim() : '';
  const isGm = campaign.role === 'gm';
  const canManage = isGm && campaign.status === 'active';
  const everyCreature = await listCreatures(supabase, campaign.id, kind);
  // Para o mestre, o cartão público de um NPC de ficha completa aparece junto da ficha (abaixo).
  const creatures = everyCreature.filter((creature) => !(isGm && creature.npcCharacterId));
  const images = await signedMediaUrls(
    supabase,
    creatures.map((creature) => creature.imagePath),
  );
  // NPCs de ficha completa (fichas pessoais do mestre guardadas nesta campanha): só o dono vê.
  const npcSheets = isGm
    ? (await listCampaignNpcSheets(supabase, campaign.id).catch(() => [])).filter(
        (sheet) => !kind || sheet.npcKind === kind,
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
      href: librarySheetPath(campaign.id, sheet.id),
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
          {!isGm ? (
            <p className="text-sm text-fg-muted">
              Personagens e criaturas que o mestre já revelou ao grupo.
            </p>
          ) : null}
          <NpcLibrary
            campaignId={campaign.id}
            cards={cards}
            groups={groups}
            monsterLabel={terms.monster}
            canManage={canManage}
            initialSearch={search}
            searchLabel={`Buscar NPCs e ${terms.monstersLower}`}
            empty={
              isGm
                ? {
                    title: 'Biblioteca vazia',
                    description: `Cadastre NPCs e ${terms.monstersLower} uma vez e reutilize-os em qualquer sessão, sem precisar recriá-los.`,
                  }
                : {
                    title: 'Nada revelado ainda',
                    description: 'Quando o mestre revelar NPCs ou criaturas, eles aparecerão aqui.',
                  }
            }
          />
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
