'use client';

import {
  boardFilePaths,
  createBoard,
  deleteBoard,
  listBoardVideoIds,
  listBoards,
  removeFreeCampaignFiles,
  updateBoard,
} from '@codexveil/database';
import { Plus, Trash2 } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { videoRequest } from '@/lib/video-upload';
import { useRealtimeRefresh } from '@/lib/use-realtime';

/** Quadros de uma sessão (no editor dela): o mestre cria, renomeia e apaga (só ele vê). */
export function BoardManager({
  campaignId,
  sessionId,
  basePath,
  boards,
  activeId,
  canManage,
}: {
  campaignId: string;
  sessionId: string;
  /** Endereço do editor da sessão na aba Quadro (o id do quadro entra em `&quadro=`). */
  basePath: string;
  boards: { id: string; title: string }[];
  activeId: string | null;
  canManage: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const active = boards.find((board) => board.id === activeId);
  // Quadro criado, renomeado ou apagado noutra tela ou pela API. O conteúdo é com o BoardCanvas.
  useRealtimeRefresh(
    `quadros:${sessionId}`,
    [{ table: 'campaign_boards', filter: `campaign_id=eq.${campaignId}` }],
    () => {
      const key = (list: { id: string; title: string }[]) =>
        JSON.stringify(list.map(({ id, title }) => [id, title]));
      void listBoards(getSupabaseBrowserClient(), campaignId, sessionId)
        .then((list) => {
          if (key(list) !== key(boards)) router.refresh();
        })
        .catch(() => undefined);
    },
  );
  const href = (id: string) => `${basePath}&quadro=${id}` as Route;

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
      router.refresh();
    } catch (cause) {
      toast({ tone: 'danger', title: failureMessage(cause, 'Não foi possível alterar o quadro.') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <nav className="flex flex-wrap items-center gap-2" aria-label="Quadros">
        {boards.map((board) => (
          <Link
            key={board.id}
            href={href(board.id)}
            aria-current={board.id === activeId ? 'page' : undefined}
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-sm text-fg-secondary hover:bg-hover aria-[current=page]:border-fg-brand aria-[current=page]:text-fg"
          >
            {board.title}
          </Link>
        ))}
        {canManage ? (
          <Button
            size="sm"
            variant="secondary"
            loading={busy}
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() =>
              void run(async () => {
                const id = await createBoard(
                  getSupabaseBrowserClient(),
                  campaignId,
                  sessionId,
                  `Quadro ${boards.length + 1}`,
                );
                router.push(href(id));
              })
            }
          >
            Novo quadro
          </Button>
        ) : null}
      </nav>

      {canManage && active ? (
        <details className="text-sm">
          <summary className="inline-flex min-h-9 cursor-pointer items-center text-fg-muted hover:text-fg">
            Renomear ou apagar “{active.title}”
          </summary>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              key={`${active.id}:${active.title}`}
              aria-label="Nome do quadro"
              defaultValue={active.title}
              maxLength={80}
              onBlur={(event) => {
                const title = event.target.value.trim();
                if (title && title !== active.title)
                  void run(() => updateBoard(getSupabaseBrowserClient(), active.id, { title }));
              }}
              className="h-9 min-w-48 rounded-md border border-line bg-surface px-3 text-sm text-fg"
            />
            <ConfirmDialog
              trigger={(open) => (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={open}
                  icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                >
                  Apagar quadro
                </Button>
              )}
              title="Apagar o quadro?"
              description="Todos os blocos dele somem, com os PDFs que não foram liberados e os vídeos que nenhum outro quadro usa. Não dá para desfazer."
              confirmLabel="Apagar"
              onConfirm={() =>
                run(async () => {
                  const client = getSupabaseBrowserClient();
                  const files = await boardFilePaths(client, active.id);
                  const videos = await listBoardVideoIds(client, campaignId, active.id);
                  await deleteBoard(client, active.id);
                  // Só os PDFs que ninguém mais usa; os já liberados seguem nas Revelações.
                  await removeFreeCampaignFiles(client, files).catch(() => undefined);
                  if (videos.size) {
                    const used = await listBoardVideoIds(client, campaignId);
                    for (const id of videos)
                      if (!used.has(id))
                        await videoRequest(`/api/videos/${id}`, 'DELETE').catch(() => undefined);
                  }
                  router.push(basePath as Route);
                })
              }
            />
          </div>
        </details>
      ) : null}
    </div>
  );
}
