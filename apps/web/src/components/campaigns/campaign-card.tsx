import type { CampaignSummary } from '@codexveil/database';
import { campaignRoleLabels } from '@codexveil/domain';
import { findSystem } from '@codexveil/rpg-systems';
import { Archive, Crown, Users } from 'lucide-react';
import Link from 'next/link';
import { SystemSymbol } from '@/components/brand/symbol-svg';
import { Badge } from '@/components/ui/badge';
import { cx } from '@/lib/cx';
import { formatRelative, pluralize } from '@/lib/format';
import { CampaignAura } from './campaign-aura';
import { CampaignCover } from './campaign-cover';

/**
 * Cartão da campanha: a capa (ou a paisagem gerada pelo nome) numa faixa em cima e, embaixo, nome,
 * descrição e participantes, sempre legíveis.
 */
export function CampaignCard({
  campaign,
  coverUrl,
}: {
  campaign: CampaignSummary;
  coverUrl: string | null;
}) {
  const system = findSystem(campaign.systemId);
  const archived = campaign.status === 'archived';
  const cover = (
    <CampaignCover
      url={coverUrl}
      name={campaign.name}
      systemId={campaign.systemId}
      className="absolute inset-0 -z-10 h-full w-full"
    />
  );
  return (
    <Link
      href={`/campanhas/${campaign.id}`}
      className={cx(
        'group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-card shadow-card transition-[transform,border-color,box-shadow] duration-300',
        'hover:-translate-y-1 hover:border-wine-400/50 hover:shadow-glow motion-reduce:hover:translate-y-0',
        archived && 'opacity-75 saturate-50',
      )}
    >
      <span className="relative isolate block h-28 shrink-0 overflow-hidden sm:h-32">
        {cover}
        <span className="absolute inset-0 -z-10">
          <CampaignAura aura={campaign.aura} systemId={campaign.systemId} cover={cover} />
        </span>
      </span>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            tone={campaign.role === 'gm' ? 'brand' : 'neutral'}
            icon={
              campaign.role === 'gm' ? <Crown className="h-3 w-3" aria-hidden="true" /> : undefined
            }
          >
            {campaignRoleLabels[campaign.role]}
          </Badge>
          <Badge
            tone="parchment"
            icon={<SystemSymbol systemId={campaign.systemId} className="h-4 w-4" />}
          >
            {system?.name ?? campaign.systemId}
          </Badge>
          {archived ? (
            <Badge tone="warning" icon={<Archive className="h-3 w-3" aria-hidden="true" />}>
              Arquivada
            </Badge>
          ) : null}
        </div>
        <h3 className="text-lg leading-snug break-words group-hover:text-fg-accent">
          {campaign.name}
        </h3>
        {campaign.description ? (
          <p className="line-clamp-3 text-sm break-words text-fg-secondary">
            {campaign.description}
          </p>
        ) : null}
        <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-fg-muted">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {pluralize(campaign.memberCount, 'participante', 'participantes')}
          </span>
          <span suppressHydrationWarning>Atualizada {formatRelative(campaign.updatedAt)}</span>
        </p>
      </div>
    </Link>
  );
}
