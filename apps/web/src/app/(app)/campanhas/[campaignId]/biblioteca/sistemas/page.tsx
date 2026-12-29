import { listCpNetSystems } from '@codexveil/database';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LibraryNav } from '@/components/library/library-nav';
import { NetSystems } from '@/components/library/net-systems';
import { campaignBookPacks, loadCyberpunkBook } from '@/lib/books';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Sistemas da campanha' };

/** Arquiteturas NET do Cyberpunk RED. Só o mestre; o banco também não as entrega a mais ninguém. */
export default async function NetSystemsPage({
  params,
}: PageProps<'/campanhas/[campaignId]/biblioteca/sistemas'>) {
  const { campaignId } = await params;
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  if (campaign.role !== 'gm' || campaign.systemId !== 'cyberpunk-red') notFound();
  const client = await createSupabaseServerClient();
  const [systems, book] = await Promise.all([
    listCpNetSystems(client, campaign.id),
    campaignBookPacks(client, campaign).then((packs) =>
      loadCyberpunkBook(client, packs, ['cp_program']),
    ),
  ]);
  return (
    <section aria-label="Sistemas da campanha" className="flex flex-col gap-4">
      <LibraryNav campaignId={campaign.id} active="systems" isGm systemId={campaign.systemId} />
      <NetSystems
        campaignId={campaign.id}
        initial={systems}
        programs={book.programs.filter(({ data }) => data.ice)}
        canManage={campaign.status === 'active'}
      />
    </section>
  );
}
