import { listCampaignItems, listLibraryFolders } from '@codexveil/database';
import type { Metadata } from 'next';
import { LibraryNav } from '@/components/library/library-nav';
import { NpcLibrary } from '@/components/library/npc-library';
import { Card, CardHeader } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { itemShelfCard } from '@/lib/library-cards';
import { libraryTerms } from '@/lib/library-terms';
import { NewItemForm } from './new-item-form';

export const metadata: Metadata = { title: 'Itens' };

/** Itens da campanha: criados pelo mestre ou copiados do SRD; jogadores veem os revelados. */
export default async function ItemsPage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/biblioteca/itens'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  const supabase = await createSupabaseServerClient();
  const isGm = campaign.role === 'gm';
  const [items, folders] = await Promise.all([
    listCampaignItems(supabase, campaign.id),
    isGm ? listLibraryFolders(supabase, campaign.id).catch(() => []) : [],
  ]);
  const groups = folders.filter((folder) => folder.kind === 'grupo');
  const terms = libraryTerms(campaign.systemId);
  const canManage = isGm && campaign.status === 'active';

  return (
    <div className="flex flex-col gap-6">
      <Notice value={query.aviso} />
      <div
        className={
          canManage ? 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]' : 'flex flex-col gap-6'
        }
      >
        <section aria-label="Itens da campanha" className="flex min-w-0 flex-col gap-4">
          <LibraryNav
            campaignId={campaign.id}
            active="items"
            isGm={isGm}
            systemId={campaign.systemId}
          />
          <p className="text-sm text-fg-muted">
            {isGm
              ? `${campaign.systemId === 'dnd5e' ? 'Itens criados por você (fora do livro) e itens mágicos copiados do SRD.' : terms.itemsIntro} Entregue-os aos personagens pela página do item.`
              : 'Itens que o mestre revelou ao grupo.'}
          </p>
          <NpcLibrary
            campaignId={campaign.id}
            cards={items.map((item) => itemShelfCard(campaign.id, item, isGm))}
            groups={groups}
            monsterLabel={terms.monster}
            canManage={canManage}
            initialSearch={typeof query.busca === 'string' ? query.busca.trim() : ''}
            searchLabel="Buscar itens"
            empty={{
              title: isGm ? 'Nenhum item ainda' : 'Nada revelado ainda',
              description: isGm
                ? campaign.systemId === 'dnd5e'
                  ? 'Crie um item ao lado ou copie um item mágico pela aba “Itens mágicos SRD”.'
                  : 'Crie um item ao lado ou copie itens dos livros importados (aba Livros).'
                : 'Quando o mestre revelar itens, eles aparecerão aqui.',
            }}
          />
        </section>
        {canManage ? (
          <aside>
            <Card ornate>
              <CardHeader title="Novo item" description={terms.itemHint} />
              <NewItemForm campaignId={campaign.id} />
            </Card>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
