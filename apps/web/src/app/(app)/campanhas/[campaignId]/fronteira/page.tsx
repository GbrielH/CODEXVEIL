import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FronteiraPanel } from '@/components/som-das-seis/fronteira';
import { loadCampaignOrNotFound } from '@/lib/campaigns';

export const metadata: Metadata = { title: 'A Fronteira' };

/** Aba Fronteira (só O Som das Seis e só a Juíza): geradores por cartas e a aventura pronta. */
export default async function FronteiraPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  if (campaign.systemId !== 'som-das-seis' || campaign.role !== 'gm') notFound();
  return <FronteiraPanel />;
}
