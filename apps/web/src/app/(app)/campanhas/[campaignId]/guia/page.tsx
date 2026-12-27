import type { Metadata } from 'next';
import { QuickGuide } from '@/components/cyberpunk-red/quick-guide';
import { TableGuide } from '@/components/game/table-guide';
import { loadCampaignOrNotFound } from '@/lib/campaigns';

export const metadata: Metadata = { title: 'Guia rápido' };

/** Como usar a mesa, para todos; as regras do sistema entram embaixo quando há guia (Cyberpunk RED). */
export default async function QuickGuidePage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/guia'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  const rules = campaign.systemId === 'cyberpunk-red';
  return (
    <div className="flex flex-col gap-6">
      <TableGuide campaignId={campaign.id} isGm={campaign.role === 'gm'} open={!rules} />
      {rules ? (
        <QuickGuide {...(typeof query.tema === 'string' ? { initial: query.tema } : {})} />
      ) : null}
    </div>
  );
}
