import {
  listCampaignAttendance,
  listCampaignHandouts,
  listCampaignMembers,
  listConflictObjectives,
  listPartyFaces,
  listShownCards,
  listSessionBlocks,
  listSessions,
  resolveBlockReferences,
  sessionStatusLabels,
  signedMediaUrls,
} from '@codexveil/database';
import { CalendarClock, EyeOff, NotebookPen, Plus, ScrollText } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { ShownCards } from '@/components/assimilacao/shown-cards';
import { DiceProvider } from '@/components/dice/dice-roller';
import { ConflictObjectivesCard } from '@/components/gm/conflict-objectives';
import { RevealPanel } from '@/components/gm/reveal-panel';
import { HandoutsBoard } from '@/components/handouts/handouts-board';
import { AttendanceButtons } from '@/components/sessions/attendance-buttons';
import { BlockRenderer } from '@/components/sessions/block-renderer';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Notice } from '@/components/ui/notice';
import { EmptyState } from '@/components/ui/states';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { cx } from '@/lib/cx';
import { formatDateTime } from '@/lib/format';
import { loadRevealBlocks } from '@/lib/reveal-blocks';
import { campaignPath, sessionPath } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { NewSessionForm } from '../sessoes/new-session-form';
import { LiveRefresh } from './live-refresh';

export const metadata: Metadata = { title: 'Sessão' };

/**
 * Aba Sessão: a antiga "Sessão" e a lista "Sessões" juntas. Em cima, as sessões da campanha
 * (o mestre cria a próxima ali mesmo); embaixo, a escolhida: o mestre libera trechos do roteiro
 * (os não marcados pedem confirmação) e as revelações com imagem; o jogador vê o que foi liberado
 * em cada sessão. O mapa e o combate ficam na aba Jogo.
 */
export default async function SessionTabPage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/sessao'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const { user, campaign } = await loadCampaignOrNotFound(campaignId);
  const supabase = await createSupabaseServerClient();
  const isGm = campaign.role === 'gm';
  const canManage = isGm && campaign.status === 'active';
  const all = await listSessions(supabase, campaign.id);
  // Jogadores só recebem sessões publicadas.
  const sessions = isGm ? all : all.filter((session) => session.isPublished);
  const wanted = typeof query.s === 'string' ? query.s : null;
  const selected =
    sessions.find((session) => session.id === wanted) ??
    sessions.find((session) => session.status === 'in_progress') ??
    sessions[0] ??
    null;
  const nextNumber = (all[0]?.number ?? 0) + 1;

  const [blocks, attendance, members, handouts, faces] = await Promise.all([
    selected ? listSessionBlocks(supabase, selected.id) : Promise.resolve([]),
    listCampaignAttendance(supabase, campaign.id),
    isGm ? listCampaignMembers(supabase, campaign.id, campaign.ownerId) : Promise.resolve([]),
    listCampaignHandouts(supabase, campaign.id),
    isGm ? listPartyFaces(supabase, campaign.id) : Promise.resolve([]),
  ]);
  const shown = blocks.filter((block) => block.visibility === 'members');
  const [references, imageUrls, reveal, handoutImages] = await Promise.all([
    resolveBlockReferences(supabase, shown),
    signedMediaUrls(
      supabase,
      shown.map((block) => (block.content?.type === 'image' ? block.content.data.path : null)),
    ),
    isGm && selected ? loadRevealBlocks(supabase, blocks) : Promise.resolve([]),
    signedMediaUrls(
      supabase,
      handouts.map((handout) => handout.imagePath),
    ),
  ]);
  const players = members.filter((member) => member.role === 'player');
  const live = selected?.status === 'in_progress';

  return (
    <div className="flex flex-col gap-6">
      <Notice value={query.aviso} />
      <section aria-labelledby="sessoes" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="sessoes" className="text-xl">
            Sessões
          </h2>
          <LiveRefresh campaignId={campaign.id} />
          {canManage ? (
            <details className="group ml-auto w-full sm:w-auto">
              <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-wine-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-wine-500">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Nova sessão
              </summary>
              <Card ornate className="mt-2 sm:w-[22rem]">
                <CardHeader
                  icon={<NotebookPen className="h-5 w-5" aria-hidden="true" />}
                  title="Nova sessão"
                  description={`Será a sessão nº ${nextNumber}. Depois de criar, o roteiro abre para você escrever.`}
                />
                <NewSessionForm campaignId={campaign.id} suggestedTitle={`Sessão ${nextNumber}`} />
              </Card>
            </details>
          ) : null}
        </div>
        {sessions.length === 0 ? (
          <EmptyState
            icon={<ScrollText className="h-8 w-8" aria-hidden="true" />}
            title={isGm ? 'Nenhuma sessão ainda' : 'Nenhuma sessão publicada'}
            description={
              isGm
                ? 'Crie a primeira sessão em “Nova sessão” para escrever o roteiro por blocos.'
                : 'Quando o mestre publicar uma sessão, ela aparece aqui com o que ele liberar.'
            }
          />
        ) : (
          <nav aria-label="Escolher sessão" className="flex gap-2 overflow-x-auto pb-1">
            {sessions.map((session) => (
              <Link
                key={session.id}
                href={`${campaignPath(campaign.id, '/sessao')}?s=${session.id}` as Route}
                aria-current={session.id === selected?.id ? 'page' : undefined}
                className={cx(
                  'flex min-w-44 shrink-0 flex-col gap-1 rounded-lg border px-3 py-2 text-sm transition-colors',
                  session.id === selected?.id
                    ? 'border-parchment-300/70 bg-wine-900/50'
                    : 'border-line bg-card hover:bg-raised',
                )}
              >
                <span className="flex items-center gap-2">
                  <strong className="tabular text-fg-accent">{session.number}</strong>
                  <span className="truncate">{session.title}</span>
                </span>
                <span className="flex flex-wrap gap-1">
                  <Badge
                    tone={
                      session.status === 'in_progress'
                        ? 'brand'
                        : session.status === 'completed'
                          ? 'neutral'
                          : 'parchment'
                    }
                  >
                    {sessionStatusLabels[session.status]}
                  </Badge>
                  {isGm && !session.isPublished ? (
                    <Badge tone="warning" icon={<EyeOff className="h-3 w-3" aria-hidden="true" />}>
                      Não publicada
                    </Badge>
                  ) : null}
                </span>
              </Link>
            ))}
          </nav>
        )}
      </section>

      {selected ? (
        <article className="flex flex-col gap-5">
          <header className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
            <Badge tone={live ? 'brand' : 'neutral'}>
              Sessão {selected.number} · {sessionStatusLabels[selected.status].toLowerCase()}
            </Badge>
            <h3 className="min-w-0 flex-1 text-2xl leading-tight">{selected.title}</h3>
            {selected.scheduledAt ? (
              <span className="inline-flex items-center gap-1 text-xs text-fg-muted">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDateTime(selected.scheduledAt)}
              </span>
            ) : null}
            <ButtonLink
              href={sessionPath(campaign.id, selected.id) as Route}
              variant="secondary"
              size="sm"
              icon={<ScrollText className="h-4 w-4" aria-hidden="true" />}
            >
              {isGm ? 'Roteiro (iniciar, encerrar, quadro)' : 'Resumo da sessão'}
            </ButtonLink>
            {canManage ? (
              <ButtonLink
                href={sessionPath(campaign.id, selected.id, '/editar') as Route}
                variant="ghost"
                size="sm"
              >
                Editar roteiro
              </ButtonLink>
            ) : null}
          </header>

          {selected.status === 'planned' && selected.scheduledAt ? (
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-raised px-3 py-2 text-xs">
              {isGm ? (
                (() => {
                  const answers = attendance[selected.id] ?? {};
                  const named = (status: 'yes' | 'no' | null) =>
                    players
                      .filter((player) => (answers[player.userId] ?? null) === status)
                      .map((player) => player.displayName);
                  return [
                    { label: 'Confirmados', names: named('yes'), tone: 'text-verdigris-300' },
                    { label: 'Não vão', names: named('no'), tone: 'text-ember-300' },
                    { label: 'Sem resposta', names: named(null), tone: 'text-fg-muted' },
                  ].map((group) => (
                    <span key={group.label} className={group.tone}>
                      {group.label}: <strong>{group.names.length}</strong>
                      {group.names.length ? ` (${group.names.join(', ')})` : ''}
                    </span>
                  ));
                })()
              ) : (
                <AttendanceButtons
                  sessionId={selected.id}
                  campaignId={campaign.id}
                  userId={user.id}
                  initial={attendance[selected.id]?.[user.id] ?? null}
                />
              )}
            </div>
          ) : null}

          {/* Assimilação: Objetivos do Conflito e cartas mostradas, ao vivo, na sessão em andamento. */}
          {campaign.systemId === 'assimilacao' && live ? (
            <ConflictObjectivesCard
              campaignId={campaign.id}
              canManage={false}
              initial={await listConflictObjectives(supabase, campaign.id)}
            />
          ) : null}
          {campaign.systemId === 'assimilacao' && live ? (
            <ShownCards
              campaignId={campaign.id}
              initial={await listShownCards(supabase, campaign.id)}
            />
          ) : null}

          {isGm ? (
            <DiceProvider
              campaignId={campaign.id}
              characterId={null}
              enabled={campaign.status === 'active'}
            >
              <RevealPanel
                key={selected.id}
                sessionId={selected.id}
                isPublished={selected.isPublished}
                isActive={campaign.status === 'active'}
                blocks={reveal}
              />
            </DiceProvider>
          ) : null}

          {isGm ? <Divider label="O que os jogadores estão vendo" /> : null}
          {shown.length === 0 ? (
            <EmptyState
              title="Nada liberado nesta sessão"
              description={
                isGm
                  ? 'Use “Liberar” acima: o trecho aparece na hora para os jogadores, aqui na aba Sessão.'
                  : 'O mestre ainda não liberou trechos desta sessão. Eles aparecem aqui assim que forem liberados.'
              }
            />
          ) : (
            shown.map((block) => (
              <BlockRenderer
                key={block.id}
                block={block}
                campaignId={campaign.id}
                references={references}
                imageUrls={imageUrls}
                showVisibility={false}
              />
            ))
          )}
        </article>
      ) : null}

      {/* Revelações (antiga aba): imagens e informações entregues fora do roteiro, liberadas aqui. */}
      <section id="revelacoes" className="flex flex-col gap-3" aria-label="Revelações e anexos">
        <Divider label="Revelações e anexos" />
        <HandoutsBoard
          campaignId={campaign.id}
          handouts={handouts}
          images={handoutImages}
          isGm={isGm}
          canWrite={campaign.status === 'active'}
          party={faces.map((face) => ({ id: face.id, name: face.name, ownerName: face.ownerName }))}
        />
      </section>
    </div>
  );
}
