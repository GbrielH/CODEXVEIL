import { findSystem, isSystemId } from '@codexveil/rpg-systems';
import { SYSTEM_QUICK_GUIDES } from '@codexveil/rpg-systems/guides';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { TableGuide } from '@/components/game/table-guide';
import { SystemGuideView } from '@/components/guide/system-guide-view';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { cx } from '@/lib/cx';

export const metadata: Metadata = { title: 'Guia rápido' };

/** Duas abas: as regras do sistema da campanha (principal) e como usar o Codexveil. */
export default async function QuickGuidePage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/guia'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  const { systemId } = campaign;
  const guide = isSystemId(systemId) ? SYSTEM_QUICK_GUIDES[systemId] : null;
  const usage = query.ver === 'codexveil' || !guide;
  const base = `/campanhas/${campaign.id}/guia`;
  const tabs = [
    { href: base, label: 'Guia do sistema', active: !usage },
    { href: `${base}?ver=codexveil`, label: 'Como usar o Codexveil', active: usage },
  ];
  return (
    <div className="flex flex-col gap-6">
      {guide ? (
        <nav aria-label="Partes do guia" className="flex flex-wrap gap-2 border-b border-line">
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href as Route}
              aria-current={tab.active ? 'page' : undefined}
              className={cx(
                'inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium',
                tab.active
                  ? 'border-parchment-400 text-fg-accent'
                  : 'border-transparent text-fg-secondary hover:text-fg',
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      ) : null}
      {usage ? (
        <TableGuide campaignId={campaign.id} isGm={campaign.role === 'gm'} />
      ) : (
        <SystemGuideView
          guide={guide}
          systemName={findSystem(systemId)?.name ?? systemId}
          initial={typeof query.tema === 'string' ? query.tema : undefined}
        />
      )}
    </div>
  );
}
