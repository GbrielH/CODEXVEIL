import { listCampaignItems, listLibraryFolders } from '@codexveil/database';
import type { Metadata } from 'next';
import { CreatePanel } from '@/components/library/create-panel';
import { LibraryNav } from '@/components/library/library-nav';
import { NpcLibrary } from '@/components/library/npc-library';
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
      <section aria-label="Itens da campanha" className="flex min-w-0 flex-col gap-4">
        <LibraryNav
          campaignId={campaign.id}
          active="items"
          isGm={isGm}
          systemId={campaign.systemId}
        />
        <p className="text-sm text-fg-muted">
          {isGm
            ? `${campaign.systemId === 'dnd5e' ? 'Itens criados por você e itens mágicos copiados do SRD (as regras gratuitas de D&D).' : terms.itemsIntro} Entregue-os aos personagens pela página do item.`
            : 'Itens que o mestre revelou ao grupo.'}
        </p>
        {canManage ? (
          <CreatePanel
            options={[
              {
                key: 'item',
                label: 'Novo item',
                title: 'Novo item',
                description: terms.itemHint,
                content: <NewItemForm campaignId={campaign.id} systemId={campaign.systemId} />,
              },
            ]}
          />
        ) : null}
        <NpcLibrary
          campaignId={campaign.id}
          cards={items.map((item) => itemShelfCard(campaign.id, item, isGm))}
          groups={groups}
          monsterLabel={terms.monster}
          canManage={canManage}
          player={!isGm}
          initialSearch={typeof query.busca === 'string' ? query.busca.trim() : ''}
          searchLabel="Buscar itens"
          empty={{
            title: isGm ? 'Nenhum item ainda' : 'Nada revelado ainda',
            description: isGm
              ? campaign.systemId === 'dnd5e'
                ? 'Toque em “Novo item” ou copie um item mágico pela aba “Itens mágicos SRD”.'
                : 'Toque em “Novo item” e escreva o que ele faz.'
              : 'Quando o mestre revelar itens, eles aparecerão aqui.',
          }}
        />
      </section>
    </div>
  );
}
