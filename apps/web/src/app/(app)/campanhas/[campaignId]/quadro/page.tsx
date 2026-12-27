import { sessionLabel } from '@codexveil/domain';
import {
  getBoard,
  getSession,
  listBlockBranches,
  listBoardsWithItems,
  listCampaignHandouts,
  listSessionBlocks,
  listSessions,
  pickCurrentSession,
  resolveBlockReferences,
  signedMediaUrls,
} from '@codexveil/database';
import { LayoutDashboard } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LiveRefresh } from '../sessao/live-refresh';
import { BoardCanvas } from '@/components/boards/board-canvas';
import { parseBoardItems } from '@/components/boards/board-items';
import { BoardManager } from '@/components/boards/board-manager';
import { BoardStage } from '@/components/boards/board-stage';
import { DiceProvider } from '@/components/dice/dice-roller';
import { SessionScript, type ScriptBlock } from '@/components/gm/session-script';
import { BlockRenderer } from '@/components/sessions/block-renderer';
import { SessionEditor } from '@/components/sessions/session-editor';
import { SessionPeople } from '@/components/sessions/session-people';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, ForbiddenState } from '@/components/ui/states';
import { blockOptions, boardOptions } from '@/lib/branches';
import { loadCampaignPeople } from '@/lib/campaign-people';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { revealMeta } from '@/lib/reveal-blocks';
import { boardPath, campaignPath, sessionPath } from '@/lib/routes';
import { inOrder } from '@/lib/sessions-order';
import { loadSessionEditor } from '@/lib/session-editor-data';
import { loadSessionPeople } from '@/lib/session-people';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Quadro' };

const PANELS = ['roteiro', 'editar', 'elenco', 'nenhum'] as const;
type Panel = (typeof PANELS)[number];

/**
 * Quadro do mestre, para usar mestrando: o canvas da sessão e, ao lado, o roteiro (ler e liberar),
 * o editor dos blocos ou o elenco. Tudo nesta tela é só do mestre; o jogador recebe o que for
 * liberado daqui.
 */
export default async function BoardPage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/quadro'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  if (campaign.role !== 'gm')
    return <ForbiddenState description="O Quadro é só do mestre desta campanha." />;

  const text = (key: string) => (typeof query[key] === 'string' ? query[key] : null);
  const canManage = campaign.status === 'active';
  const supabase = await createSupabaseServerClient();
  const sessions = await listSessions(supabase, campaign.id);
  const wantedBoard = text('quadro');
  // Endereço só com o quadro (link antigo): abre a sessão dele.
  const boardSession =
    !text('s') && wantedBoard
      ? ((await getBoard(supabase, wantedBoard).catch(() => null))?.sessionId ?? null)
      : null;
  const selected =
    sessions.find((entry) => entry.id === (text('s') ?? boardSession)) ??
    pickCurrentSession(sessions) ??
    sessions[0] ??
    null;
  if (!selected)
    return (
      <EmptyState
        icon={<LayoutDashboard className="h-8 w-8" aria-hidden="true" />}
        title="Crie uma sessão para abrir o Quadro"
        description="Cada sessão tem os próprios quadros: notas, falas, imagens e cards de personagem que você libera enquanto narra."
        action={
          <ButtonLink href={campaignPath(campaign.id, '/sessao') as Route}>
            Ir para Sessão
          </ButtonLink>
        }
      />
    );

  const [boards, blocks, people] = await Promise.all([
    listBoardsWithItems(supabase, selected.id),
    listSessionBlocks(supabase, selected.id),
    loadCampaignPeople(supabase, campaign),
  ]);
  const active = boards.find((board) => board.id === wantedBoard) ?? boards[0] ?? null;
  const [references, board] = await Promise.all([
    resolveBlockReferences(supabase, blocks),
    active ? getBoard(supabase, active.id) : null,
  ]);
  const items = board ? parseBoardItems(board.items) : [];
  // Sem texto escrito, um quadro já montado abre sozinho: o painel vazio parecia dizer que ele sumiu.
  const wantedPanel =
    PANELS.find((entry) => entry === text('painel')) ??
    (blocks.length || !items.length ? 'roteiro' : 'nenhum');
  // Campanha arquivada: só leitura, sem editor.
  const panel: Panel = wantedPanel === 'editar' && !canManage ? 'roteiro' : wantedPanel;
  const handoutIds = new Set(
    items.flatMap((item) => ('handoutId' in item && item.handoutId ? [item.handoutId] : [])),
  );
  const [imageUrls, handouts] = await Promise.all([
    signedMediaUrls(supabase, [
      ...items.map((item) => (item.type === 'image' ? item.path : null)),
      ...blocks.map((block) => (block.content?.type === 'image' ? block.content.data.path : null)),
    ]),
    handoutIds.size ? listCampaignHandouts(supabase, campaign.id) : [],
  ]);
  // Destinos dos botões de ramificação: os blocos do roteiro e os cartões dos outros quadros.
  const branchOptions = [
    ...blockOptions(blocks, references),
    ...boards
      .filter((entry) => entry.id !== active?.id)
      .flatMap((entry) => boardOptions(entry, parseBoardItems(entry.items))),
  ];

  let panelContent: ReactNode = null;
  if (panel === 'roteiro') {
    const branches = await listBlockBranches(
      supabase,
      blocks.map((block) => block.id),
    );
    const script: ScriptBlock[] = blocks.map((block) => ({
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
    }));
    panelContent = (
      <DiceProvider campaignId={campaign.id} characterId={null} enabled={canManage}>
        <SessionScript
          key={selected.id}
          sessionId={selected.id}
          isPublished={selected.isPublished}
          isActive={canManage}
          campaignId={campaign.id}
          branches={branches}
          blocks={script}
          {...(active ? { boardCards: items.filter((item) => item.type !== 'arrow').length } : {})}
          editHref={
            canManage
              ? boardPath(campaign.id, {
                  s: selected.id,
                  ...(active ? { quadro: active.id } : {}),
                  painel: 'editar',
                })
              : null
          }
        />
      </DiceProvider>
    );
  } else if (panel === 'editar') {
    const session = await getSession(supabase, selected.id);
    if (session) {
      const editor = await loadSessionEditor(supabase, campaign.id, session);
      panelContent = <SessionEditor key={session.id} {...editor.props} compact />;
    }
  } else if (panel === 'elenco') {
    panelContent = (
      <SessionPeople
        people={await loadSessionPeople(supabase, campaign, selected.id, people)}
        boardHref={boardPath(campaign.id, { s: selected.id })}
        narrow
      />
    );
  }

  const here = { s: selected.id, ...(active ? { quadro: active.id } : {}) };
  const panelTabs = [
    { id: 'roteiro', label: 'Roteiro' },
    ...(canManage ? [{ id: 'editar', label: 'Editar blocos' }] : []),
    { id: 'elenco', label: 'Elenco' },
    { id: 'nenhum', label: 'Só o quadro' },
  ].map((tab) => ({
    label: tab.label,
    href: boardPath(campaign.id, { ...here, painel: tab.id }),
    active: panel === tab.id,
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl">Quadro</h2>
        {panel === 'roteiro' ? <LiveRefresh campaignId={campaign.id} /> : null}
        <nav className="flex flex-wrap items-center gap-2" aria-label="Sessão do quadro">
          {inOrder(sessions).map((entry) => (
            <Link
              key={entry.id}
              href={boardPath(campaign.id, { s: entry.id, painel: panel }) as Route}
              aria-current={entry.id === selected.id ? 'page' : undefined}
              title={entry.title}
              className="inline-flex max-w-64 items-center gap-1.5 rounded-full border border-line px-3 py-1 text-sm text-fg-secondary hover:bg-hover aria-[current=page]:border-fg-brand aria-[current=page]:text-fg"
            >
              <span className="truncate">
                {sessionLabel(entry)}
                {entry.id === selected.id ? `: ${entry.title}` : ''}
              </span>
              {entry.status === 'in_progress' ? <Badge tone="success">Ao vivo</Badge> : null}
            </Link>
          ))}
        </nav>
        <Link
          href={sessionPath(campaign.id, selected.id) as Route}
          className="ml-auto text-sm text-fg-muted hover:text-fg"
        >
          Iniciar, encerrar e resumo
        </Link>
      </div>
      <p className="text-sm text-fg-muted">
        Só você vê esta tela. Para mostrar algo aos jogadores, clique num bloco do quadro e em
        “Liberar para os jogadores”, ou use o botão Liberar no roteiro. O Codexveil pergunta antes.
      </p>
      <BoardStage
        tabs={panelTabs}
        panel={panelContent}
        board={
          <div className="flex flex-col gap-3">
            <BoardManager
              campaignId={campaign.id}
              sessionId={selected.id}
              basePath={boardPath(campaign.id, { s: selected.id, painel: panel })}
              boards={boards.map(({ id, title }) => ({ id, title }))}
              activeId={active?.id ?? null}
              canManage={canManage}
            />
            {board ? (
              <BoardCanvas
                key={board.id}
                campaignId={campaign.id}
                boardId={board.id}
                boardTitle={board.title}
                sessionId={selected.id}
                branchOptions={branchOptions}
                focusItem={text('cartao')}
                initialItems={items}
                initialImageUrls={imageUrls}
                initialVersion={board.version}
                readOnly={!canManage}
                handouts={Object.fromEntries(
                  handouts
                    .filter((handout) => handoutIds.has(handout.id))
                    .map((handout) => [handout.id, handout.isRevealed]),
                )}
                people={people}
              />
            ) : (
              <EmptyState
                title="Nenhum quadro nesta sessão"
                description="Toque em “Novo quadro” para começar. Nele cabem notas, falas, imagens, molduras, setas e cards de personagem."
              />
            )}
          </div>
        }
      />
    </div>
  );
}
