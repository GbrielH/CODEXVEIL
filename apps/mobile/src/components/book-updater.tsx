import {
  describeBookRevision,
  listMyBookRevisions,
  markBookUpdatesSeen,
  updateMyBooks,
} from '@codexveil/database';
import * as reader from '@codexveil/rpg-systems/book-reader';
import { useEffect } from 'react';
import { useConfirm } from '@/components/ui/dialog';
import { getSupabase } from '@/lib/supabase';

/**
 * Atualiza em segundo plano os livros que o usuário já importou e avisa o que mudou (igual ao
 * site). Falha sem atrapalhar: o livro continua como estava e tenta na próxima abertura do app.
 */
export function BookUpdater({ userId }: { userId: string }) {
  const confirm = useConfirm();

  useEffect(() => {
    let active = true;
    const run = async () => {
      const client = getSupabase();
      await updateMyBooks(client, userId, reader.BOOK_PARSER_VERSIONS, () =>
        Promise.resolve(reader),
      );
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
    run().catch((failure: unknown) =>
      console.warn('[codexveil] os livros não foram conferidos', failure),
    );
    return () => {
      active = false;
    };
  }, [confirm, userId]);

  return null;
}
