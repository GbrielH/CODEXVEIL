import {
  listCampaignHandouts,
  listCampaignItems,
  listCampaignNpcSheets,
  listCreatures,
  listLibraryFolders,
  npcLibraryShare,
  signedFileUrls,
  signedMediaUrls,
} from '@codexveil/database';
import { summarizeSheet } from '@codexveil/rpg-systems';
import type { Metadata } from 'next';
import { FileText } from 'lucide-react';
import { CreatePanel } from '@/components/library/create-panel';
import { LibraryNav } from '@/components/library/library-nav';
import { NpcLibrary } from '@/components/library/npc-library';
import type { ShelfCard } from '@/components/library/npc-shelf';
import { Notice } from '@/components/ui/notice';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { campaignPath, librarySheetPath } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { itemShelfCard } from '@/lib/library-cards';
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
  const everyCreature = await listCreatures(supabase, campaign.id, isGm ? undefined : kind);
  // O cartão vinculado também pode ter sido criado antes da mudança de tipo da ficha.
  const creatures = everyCreature.filter(
    (creature) => !(isGm && creature.npcCharacterId) && (!kind || creature.kind === kind),
  );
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
  // "Todos" mostra tudo o que há na Biblioteca, inclusive os itens; o RLS filtra para o jogador.
  const items = kind ? [] : await listCampaignItems(supabase, campaign.id).catch(() => []);
  // PDFs que o mestre liberou, para o jogador reler sem procurar na Sessão.
  const documents =
    isGm || kind
      ? []
      : (await listCampaignHandouts(supabase, campaign.id).catch(() => [])).filter(
          (handout) => handout.isRevealed && handout.filePath,
        );
  const documentUrls = await signedFileUrls(
    supabase,
    documents.map((handout) => handout.filePath),
  );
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
      share: npcLibraryShare(sheet, linked(sheet.id)),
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
      share: {
        id: creature.id,
        kind: 'creature' as const,
        visible: creature.visibility === 'members',
      },
    })),
    ...items.map((item) => itemShelfCard(campaign.id, item, isGm)),
  ];

  return (
    <div className="flex flex-col gap-6">
      <Notice value={query.aviso} />
      <section aria-label="Registros da biblioteca" className="flex min-w-0 flex-col gap-4">
        <LibraryNav
          campaignId={campaign.id}
          active={kind ?? 'all'}
          isGm={isGm}
          systemId={campaign.systemId}
        />
        {!isGm ? (
          <p className="text-sm text-fg-muted">
            Personagens, criaturas, itens e documentos que o mestre já revelou ao grupo.
          </p>
        ) : null}
        {documents.length ? (
          <section aria-label="Documentos" className="rounded-lg border border-line p-3">
            <h2 className="mb-2 font-display text-lg">Documentos</h2>
            <ul className="flex flex-col gap-1">
              {documents.map((handout) => {
                const url = documentUrls[handout.filePath ?? ''];
                return (
                  <li key={handout.id} className="flex items-center gap-2 text-sm">
                    <FileText className="h-5 w-5 shrink-0 text-fg-brand" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{handout.title}</span>
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-fg-brand underline underline-offset-2"
                      >
                        Abrir PDF<span className="sr-only">: {handout.title}</span>
                      </a>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        {canManage ? (
          <CreatePanel
            options={[
              {
                key: 'novo',
                label: `Novo NPC ou ${terms.monster.toLowerCase()}`,
                title: `Novo NPC ou ${terms.monster.toLowerCase()}`,
                description:
                  'Comece pelo nome. Os números de combate e os segredos você preenche na página dele, depois de criar.',
                content: (
                  <NewCreatureForm
                    campaignId={campaign.id}
                    systemId={campaign.systemId}
                    defaultKind={kind ?? 'npc'}
                  />
                ),
              },
              // Geradores de fantasia: fora das mesas em que não combinam (Cyberpunk RED).
              ...(terms.quickGenerators
                ? [
                    {
                      key: 'npc',
                      label: 'Sortear NPC',
                      title: 'NPC sorteado',
                      description:
                        'Nome, aparência, jeito de falar, motivação e segredo num clique.',
                      content: <QuickNpc campaignId={campaign.id} />,
                    },
                    {
                      key: 'monstro',
                      label: 'Sortear monstro',
                      title: 'Monstro sorteado',
                      description: 'Aparência, comportamento, habilidade e fraqueza num clique.',
                      content: <QuickMonster campaignId={campaign.id} />,
                    },
                  ]
                : []),
            ]}
          />
        ) : null}
        <NpcLibrary
          campaignId={campaign.id}
          cards={cards}
          groups={groups}
          monsterLabel={terms.monster}
          canManage={canManage}
          player={!isGm}
          initialSearch={search}
          searchLabel={
            kind
              ? `Buscar NPCs e ${terms.monstersLower}`
              : `Buscar NPCs, ${terms.monstersLower} e itens`
          }
          empty={
            isGm
              ? {
                  title: 'Biblioteca vazia',
                  description: `Cadastre NPCs e ${terms.monstersLower} uma vez e reutilize-os em qualquer sessão, sem precisar recriá-los.`,
                }
              : {
                  title: 'Nada revelado ainda',
                  description:
                    'Quando o mestre revelar NPCs, criaturas ou itens, eles aparecerão aqui.',
                }
          }
        />
      </section>
    </div>
  );
}
