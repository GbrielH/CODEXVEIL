import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { QuickGuide } from '@/components/cyberpunk-red/quick-guide';
import { loadCampaignOrNotFound } from '@/lib/campaigns';

export const metadata: Metadata = { title: 'Guia rápido' };

/** Consulta do sistema para mestre e jogadores. Por enquanto, só o Cyberpunk RED tem guia. */
export default async function QuickGuidePage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/guia'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  if (campaign.systemId !== 'cyberpunk-red') notFound();
  return <QuickGuide {...(typeof query.tema === 'string' ? { initial: query.tema } : {})} />;
}
