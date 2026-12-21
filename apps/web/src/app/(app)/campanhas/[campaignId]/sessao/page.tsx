import {
  getSessionCast,
  inRevealOrder,
  listBlockBranches,
  listCampaignAttendance,
  listCampaignHandouts,
  listCampaignMembers,
  listCampaignNpcSheets,
  listConflictObjectives,
  listCreatures,
  listPartyFaces,
  listShownCards,
  listSessionBlocks,
  listSessionMentions,
  listSessions,
  resolveBlockReferences,
  sessionStatusLabels,
  signedMediaUrls,
  type CodexveilClient,
} from '@codexveil/database';
import { CalendarClock, Clapperboard, EyeOff, NotebookPen, Plus, ScrollText } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { ShownCards } from '@/components/assimilacao/shown-cards';
import { DiceProvider } from '@/components/dice/dice-roller';
import { ConflictObjectivesCard } from '@/components/gm/conflict-objectives';
import { SessionScript, type ScriptBlock } from '@/components/gm/session-script';
import { VideoLibrary } from '@/components/videos/video-library';
import { HandoutsBoard } from '@/components/handouts/handouts-board';
import { AttendanceButtons } from '@/components/sessions/attendance-buttons';
import { BlockRenderer } from '@/components/sessions/block-renderer';
import { SessionPeople, type SessionPerson } from '@/components/sessions/session-people';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Notice } from '@/components/ui/notice';
import { EmptyState } from '@/components/ui/states';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { cx } from '@/lib/cx';
import { formatDateTime } from '@/lib/format';
import { revealMeta } from '@/lib/reveal-blocks';
import { campaignPath, characterPath, sessionPath } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { NewSessionForm } from '../sessoes/new-session-form';
import { LiveRefresh } from './live-refresh';

export const metadata: Metadata = { title: 'Sessão' };

/** Quem está na sessão: anexado à mão ou citado no roteiro/quadro (só o mestre pede). */
async function loadSessionPeople(
  client: CodexveilClient,
  campaignId: string,
  sessionId: string,
): Promise<SessionPerson[]> {
  const [creatures, sheets, cast] = await Promise.all([
    listCreatures(client, campaignId),
    listCampaignNpcSheets(client, campaignId),
    getSessionCast(client, sessionId),
  ]);
  const mentions = await listSessionMentions(client, sessionId, [...creatures, ...sheets]);
  const wanted = new Set([...cast.creatureIds, ...cast.characterIds, ...mentions]);
  const people = [
    ...sheets
      .filter((sheet) => wanted.has(sheet.id))
      .map((sheet) => ({
        id: sheet.id,
        name: sheet.name,
        subtitle: `${sheet.npcKind === 'monster' ? 'Inimigo' : 'NPC'} · ficha completa${sheet.archivedAt ? ' · arquivado' : ''}`,
        path: sheet.portraitPath,
        href: characterPath(sheet.id),
      })),
    ...creatures
      .filter((creature) => wanted.has(creature.id))
      .map((creature) => ({
        id: creature.id,
        name: creature.name,
        subtitle: `${creature.subtitle || (creature.kind === 'monster' ? 'Inimigo' : 'NPC')}${creature.archivedAt ? ' · arquivado' : ''}`,
        path: creature.imagePath,
        href: campaignPath(campaignId, `/biblioteca/${creature.id}`),
      })),
  ];
  const urls = await signedMediaUrls(
    client,
    people.map((person) => person.path),
  );
  return people.map(({ path, ...person }) => ({
    ...person,
    portraitUrl: path ? (urls[path] ?? null) : null,
  }));
}

/**
 * Aba Sessão: a antiga "Sessão" e a lista "Sessões" juntas. Em cima, as sessões da campanha
 * (o mestre cria a próxima ali mesmo); embaixo, a escolhida. O mestre vê o roteiro inteiro em
 * blocos, na ordem, e libera cada trecho ali mesmo (botão ou botão direito; os não marcados pedem
 * confirmação). O jogador vê o que foi liberado como uma lista, na ordem em que o mestre liberou.
 * O mapa e o combate ficam na aba Jogo.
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
  // Lista do jogador: os liberados na ordem em que o mestre liberou (o último liberado no fim).
  const shown = inRevealOrder(blocks);
  // O mestre recebe todos os blocos (o RLS só entrega os liberados ao jogador).
  const drawn = isGm ? blocks : shown;
  const [references, imageUrls, handoutImages, branches, people] = await Promise.all([
    resolveBlockReferences(supabase, drawn),
    signedMediaUrls(
      supabase,
      drawn.map((block) => (block.content?.type === 'image' ? block.content.data.path : null)),
    ),
    signedMediaUrls(
      supabase,
      handouts.map((handout) => handout.imagePath),
    ),
    isGm
      ? listBlockBranches(
          supabase,
          blocks.map((block) => block.id),
        )
      : Promise.resolve({}),
    isGm && selected
      ? loadSessionPeople(supabase, campaign.id, selected.id).catch(() => [])
      : Promise.resolve([]),
  ]);
  const players = members.filter((member) => member.role === 'player');
  const script: ScriptBlock[] = isGm
    ? blocks.map((block) => ({
        ...revealMeta(block, references, imageUrls),
        privateOnly: block.type === 'gm_note' || block.type === 'divider',
        content: (
          <BlockRenderer
            block={block}
            campaignId={campaign.id}
            references={references}
            imageUrls={imageUrls}
            showVisibility={false}
          />
        ),
      }))
    : [];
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
            <SessionPeople people={people} libraryHref={campaignPath(campaign.id, '/biblioteca')} />
          ) : null}

          {isGm ? (
            <DiceProvider
              campaignId={campaign.id}
              characterId={null}
              enabled={campaign.status === 'active'}
            >
              <SessionScript
                key={selected.id}
                sessionId={selected.id}
                isPublished={selected.isPublished}
                isActive={campaign.status === 'active'}
                campaignId={campaign.id}
                branches={branches}
                blocks={script}
                editHref={canManage ? sessionPath(campaign.id, selected.id, '/editar') : null}
              />
            </DiceProvider>
          ) : null}

          {isGm ? (
            <details className="rounded-lg border border-line bg-card p-4 shadow-card">
              <summary className="flex cursor-pointer items-center gap-2 font-display text-lg text-fg">
                <Clapperboard className="h-5 w-5 text-parchment-300" aria-hidden="true" />
                Vídeos em tela cheia (cutscenes)
              </summary>
              <div className="mt-4">
                <VideoLibrary
                  key={selected.id}
                  campaignId={campaign.id}
                  sessions={all.map(({ id, number, title }) => ({ id, number, title }))}
                  sessionId={selected.id}
                  canManage={canManage}
                />
              </div>
            </details>
          ) : null}

          <Divider
            label={
              isGm ? 'O que os jogadores estão vendo (na ordem liberada)' : 'Liberado na sessão'
            }
          />
          {shown.length === 0 ? (
            <EmptyState
              title="Nada liberado nesta sessão"
              description={
                isGm
                  ? 'Libere trechos no roteiro acima (botão ou botão direito): eles entram aqui, na ordem em que você liberar, e aparecem na hora para os jogadores.'
                  : 'O mestre ainda não liberou nada desta sessão. Cada coisa que ele liberar entra aqui, no fim da lista, na hora.'
              }
            />
          ) : (
            <ol className="flex flex-col gap-2" aria-label="Liberado nesta sessão, em ordem">
              {shown.map((block, index) => (
                <li
                  key={block.id}
                  className="flex gap-3 rounded-lg border border-line bg-card px-3 py-2"
                >
                  <span
                    className="tabular mt-1 w-6 shrink-0 text-right text-xs font-semibold text-fg-muted"
                    aria-hidden="true"
                  >
                    {index + 1}.
                  </span>
                  <div className="min-w-0 flex-1">
                    <BlockRenderer
                      block={block}
                      campaignId={campaign.id}
                      references={references}
                      imageUrls={imageUrls}
                      showVisibility={false}
                    />
                  </div>
                </li>
              ))}
            </ol>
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
