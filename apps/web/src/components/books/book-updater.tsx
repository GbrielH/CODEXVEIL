'use client';

import {
  describeBookRevision,
  listMyBookRevisions,
  markBookUpdatesSeen,
  updateMyBooks,
  type BookRevision,
} from '@codexveil/database';
import { BOOK_PARSER_VERSIONS } from '@codexveil/rpg-systems/book-versions';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { failureMessage } from '@/lib/client-errors';
import { routes } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

/**
 * Atualiza em segundo plano os livros que o usuário já importou (leitor novo ou errata) e avisa o
 * que mudou. Falha sem atrapalhar a página: o livro continua como estava e tenta na próxima visita.
 */
export function BookUpdater({ userId }: { userId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [failed, setFailed] = useState(0);
  const [revisions, setRevisions] = useState<BookRevision[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      const client = getSupabaseBrowserClient();
      const { changed, failed } = await updateMyBooks(
        client,
        userId,
        BOOK_PARSER_VERSIONS,
        () => import('@codexveil/rpg-systems/book-reader'),
      );
      if (!active) return;
      setFailed(failed);
      const unseen = await listMyBookRevisions(client, { unseenOnly: true });
      if (!active) return;
      setRevisions(unseen);
      if (changed > 0) router.refresh();
    };
    run().catch((failure: unknown) => {
      console.warn('[codexveil] os livros não foram conferidos', failure);
      if (active) setFailed((count) => Math.max(count, 1));
    });
    return () => {
      active = false;
    };
  }, [router, userId]);

  const warning =
    failed > 0 && pathname === routes.books ? (
      <div className="mb-6" role="status">
        <Alert tone="warning" title="Algumas atualizações ficaram pendentes">
          Você pode continuar usando seus livros. Vamos tentar de novo na próxima visita.
        </Alert>
      </div>
    ) : null;

  if (revisions.length === 0) return warning;
  return (
    <div className="mb-6" role="status">
      {warning}
      <Alert tone="info" title="Seus livros foram atualizados automaticamente">
        <ul className="flex flex-col gap-1">
          {revisions.slice(0, 5).map((revision) => (
            <li key={revision.id}>
              <strong>
                {revision.bookName}, versão {revision.version}:
              </strong>{' '}
              {describeBookRevision(revision)} {revision.notes.join(' ')}
            </li>
          ))}
          {revisions.length > 5 ? <li>E mais {revisions.length - 5} em Meus livros.</li> : null}
        </ul>
        {error ? <p className="mt-2">{error}</p> : null}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            onClick={() => {
              markBookUpdatesSeen(getSupabaseBrowserClient())
                .then(() => setRevisions([]))
                .catch((failure: unknown) =>
                  setError(failureMessage(failure, 'Não foi possível marcar como lido.')),
                );
            }}
          >
            Entendi
          </Button>
          <Link href={routes.books} className="text-sm underline underline-offset-2">
            Ver o que mudou ou voltar a versão
          </Link>
        </div>
      </Alert>
    </div>
  );
}
