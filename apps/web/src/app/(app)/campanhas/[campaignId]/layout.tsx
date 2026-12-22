import { callsEnabled } from '@/lib/env';
import { signedMediaUrls } from '@codexveil/database';
import { campaignRoleLabels } from '@codexveil/domain';
import { findSystem } from '@codexveil/rpg-systems';
import { Archive, ChevronLeft, Crown, Users } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { CampaignAura } from '@/components/campaigns/campaign-aura';
import { CampaignCover } from '@/components/campaigns/campaign-cover';
import { TableMoments } from '@/components/campaigns/table-moments';
import { CampaignColorsProvider } from '@/components/dice/campaign-colors';
import { CampaignRollEffects } from '@/components/dice/campaign-roll-effects';
import { CutscenePlayer } from '@/components/videos/cutscene-player';
import { SectionTabs, type SectionTab } from '@/components/layout/section-tabs';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { pluralize } from '@/lib/format';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function CampaignLayout({
  children,
  params,
}: LayoutProps<'/campanhas/[campaignId]'>) {
  const { campaignId } = await params;
  const { user, campaign } = await loadCampaignOrNotFound(campaignId);
  const base = `/campanhas/${campaign.id}`;
  const isGm = campaign.role === 'gm';
  const system = findSystem(campaign.systemId);
  const covers = campaign.coverPath
    ? await signedMediaUrls(await createSupabaseServerClient(), [campaign.coverPath])
    : {};
  const coverUrl = campaign.coverPath ? (covers[campaign.coverPath] ?? null) : null;

  // Ordem: Visão geral, Jogo (mapa, combate e mesa do mestre juntos), Sessão (roteiro, sessões e
  // revelações juntos), Quadro (só o mestre), Mapa, Dados, Biblioteca e o resto.
  const sds = campaign.systemId === 'som-das-seis';
  const tabs: SectionTab[] = [
    { href: base as Route, label: 'Visão geral', exact: true },
    { href: `${base}/jogo` as Route, label: 'Jogo', sessionAlertCampaignId: campaign.id },
    {
      href: `${base}/sessao` as Route,
      label: 'Sessão',
      ...(isGm ? {} : { sessionAlertCampaignId: campaign.id }),
    },
    // Só o mestre: ler o roteiro, editar e liberar numa tela só, durante a sessão.
    ...(isGm ? [{ href: `${base}/quadro` as Route, label: 'Quadro' }] : []),
    { href: `${base}/mapa` as Route, label: 'Mapa' },
    { href: `${base}/dados` as Route, label: 'Dados' },
    { href: `${base}/biblioteca` as Route, label: 'Biblioteca' },
  ];
  if (campaign.systemId === 'cyberpunk-red')
    tabs.push({ href: `${base}/guia` as Route, label: 'Guia rápido' });
  if (!isGm) tabs.push({ href: `${base}/personagem` as Route, label: 'Meu personagem' });
  // WORLD: construção de mundo do Assimilador (Conflitos e Refúgios), só no Assimilação.
  if (isGm && campaign.systemId === 'assimilacao')
    tabs.push({ href: `${base}/master` as Route, label: 'WORLD' });
  // Fronteira: geradores da Juíza (paisagens, cidades, gangues, procurados, viagem), só no Som das Seis.
  if (isGm && sds) tabs.push({ href: `${base}/fronteira` as Route, label: 'Fronteira' });
  tabs.push(
    { href: `${base}/livros` as Route, label: 'Livros' },
    { href: `${base}/anotacoes` as Route, label: 'Anotações' },
    ...(callsEnabled() ? [{ href: `${base}/momentos` as Route, label: 'Momentos' }] : []),
    { href: `${base}/links` as Route, label: 'Links' },
  );
  if (isGm) {
    tabs.push(
      { href: `${base}/convites` as Route, label: 'Convites' },
      { href: `${base}/configuracoes` as Route, label: 'Configurações' },
    );
  }

  return (
    <CampaignColorsProvider campaignId={campaign.id} systemId={campaign.systemId}>
      <CampaignRollEffects campaignId={campaign.id} />
      <CutscenePlayer campaignId={campaign.id} isGm={isGm} />
      {/* Cyberpunk RED: o tema neon vale em todas as telas da campanha (cores, cartões e letras). */}
      <div
        className={`campaign-theme flex flex-col gap-6${campaign.systemId === 'cyberpunk-red' ? ' cp-theme' : ''}`}
        data-system={campaign.systemId}
      >
        {/* Banner da campanha: capa (ou a paisagem arcana dela) com o título por cima. */}
        {/* Com capa enviada, a altura segue a proporção da imagem (até 28rem); capa e texto
            dividem a mesma célula da grade, então vale o maior dos dois. */}
        <header className="relative isolate grid overflow-hidden rounded-xl border border-line shadow-[0_24px_60px_-34px_rgb(107_59_198/0.9)]">
          {coverUrl ? (
            <CampaignCover
              url={coverUrl}
              name={campaign.name}
              systemId={campaign.systemId}
              natural
              className="-z-10 max-h-[28rem] w-full [grid-area:1/1]"
            />
          ) : (
            <CampaignCover
              url={null}
              name={campaign.name}
              systemId={campaign.systemId}
              className="absolute inset-0 -z-10 h-full w-full"
            />
          )}
          <span
            className="absolute inset-0 -z-10 bg-gradient-to-t from-charcoal-950 via-charcoal-950/70 to-charcoal-950/10"
            aria-hidden="true"
          />
          <span className="absolute inset-0 -z-10">
            <CampaignAura aura={campaign.aura} />
          </span>
          <div className="flex min-h-48 flex-col justify-between gap-6 p-5 [grid-area:1/1] sm:min-h-56 sm:p-7">
            <Link
              href={routes.campaigns}
              className="inline-flex w-fit items-center gap-1 rounded-full border border-line bg-charcoal-950/60 px-3 py-1 text-xs text-fg-secondary backdrop-blur hover:text-fg"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Campanhas
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  tone={isGm ? 'brand' : 'neutral'}
                  icon={isGm ? <Crown className="h-3 w-3" aria-hidden="true" /> : undefined}
                >
                  {campaign.isOwner
                    ? sds
                      ? 'Juíza responsável'
                      : 'Mestre responsável'
                    : sds && campaign.role === 'gm'
                      ? 'Juíza'
                      : campaignRoleLabels[campaign.role]}
                </Badge>
                <Badge tone="parchment">{system?.shortName ?? campaign.systemId}</Badge>
                {campaign.status === 'archived' ? (
                  <Badge tone="warning" icon={<Archive className="h-3 w-3" aria-hidden="true" />}>
                    Arquivada
                  </Badge>
                ) : null}
              </div>
              <h1 className="mt-2 text-3xl leading-tight [text-shadow:0_2px_18px_rgb(0_0_0/0.8)] sm:text-4xl">
                {campaign.name}
              </h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-secondary">
                <span>{system?.name ?? campaign.systemId}</span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  {pluralize(campaign.memberCount, 'participante', 'participantes')}
                </span>
                <span>
                  {sds ? 'Juíza' : 'Mestre'}: {campaign.ownerName}
                </span>
              </p>
            </div>
          </div>
        </header>

        {campaign.status === 'archived' ? (
          <Alert tone="warning" title="Campanha arquivada">
            Os dados estão preservados, mas nada pode ser alterado. O mestre responsável pode
            reabri-la nas configurações.
          </Alert>
        ) : null}

        <SectionTabs tabs={tabs} label="Seções da campanha" />
        {!isGm && campaign.status === 'active' ? (
          <TableMoments campaignId={campaign.id} userId={user.id} systemId={campaign.systemId} />
        ) : null}
        {children}
      </div>
    </CampaignColorsProvider>
  );
}
