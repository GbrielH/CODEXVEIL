import {
  describeBookRevision,
  listMyBookRevisions,
  markBookUpdatesSeen,
  updateMyBooks,
} from '@codexveil/database';
import * as reader from '@codexveil/rpg-systems/book-reader';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useConfirm } from '@/components/ui/dialog';
import { getSupabase } from '@/lib/supabase';

const BookUpdateFailures = createContext(0);

export function useBookUpdateFailures() {
  return useContext(BookUpdateFailures);
}

/** Atualiza em segundo plano e deixa o aviso de falha na tela de livros. */
export function BookUpdater({ userId, children }: { userId: string | null; children: ReactNode }) {
  const confirm = useConfirm();
  const [failure, setFailure] = useState<{ userId: string; count: number } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const run = async () => {
      const client = getSupabase();
      const { failed } = await updateMyBooks(client, userId, reader.BOOK_PARSER_VERSIONS, () =>
        Promise.resolve(reader),
      );
      if (!active) return;
      setFailure({ userId, count: failed });
      const revisions = await listMyBookRevisions(client, { unseenOnly: true });
      if (!active || revisions.length === 0) return;
      const lines = revisions
        .slice(0, 5)
        .map((revision) =>
          `${revision.bookName}, versão ${revision.version}: ${describeBookRevision(revision)} ${revision.notes.join(' ')}`.trim(),
        );
      if (revisions.length > 5) lines.push(`E mais ${revisions.length - 5}.`);
      const read = await confirm({
        title: 'Livros atualizados',
        message: `${lines.join('\n')}\n\nAs fichas não mudaram. Para ver os detalhes ou voltar a versão, abra Meus livros no site.`,
        confirmLabel: 'Entendi',
        cancelLabel: 'Lembrar depois',
        tone: 'primary',
      });
      if (read) await markBookUpdatesSeen(client);
    };
    run().catch((error: unknown) => {
      console.warn('[codexveil] os livros não foram conferidos', error);
      if (active) {
        setFailure((previous) => ({
          userId,
          count: previous?.userId === userId ? Math.max(previous.count, 1) : 1,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [confirm, userId]);

  const count = failure && failure.userId === userId ? failure.count : 0;
  return <BookUpdateFailures.Provider value={count}>{children}</BookUpdateFailures.Provider>;
}
