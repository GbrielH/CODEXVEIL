'use client';

import Link from 'next/link';
import { useId, type ReactNode } from 'react';
import { CheckboxField } from '@/components/ui/field';
import { routes } from '@/lib/routes';
import type { CampaignBookOption } from './sourcebook-picker';

/** Livros importados pelo mestre que os jogadores desta campanha podem usar. */
export function ReleasedBooks({
  books,
  selected,
  onChange,
  empty,
  unreleased,
}: {
  books: readonly CampaignBookOption[];
  selected: readonly string[];
  onChange: (bookKeys: string[]) => void;
  /** Sem livro importado: o que falta e o que ele traz (depois do link "Meus livros"). */
  empty: ReactNode;
  /** Há livro importado, mas nenhum marcado: o que os jogadores deixam de ter. */
  unreleased: string;
}) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-3 border-t border-line pt-4"
    >
      <p id={`${id}-title`} className="text-sm font-medium text-fg">
        Livros liberados para a mesa
      </p>
      {books.length === 0 ? (
        <p className="text-sm text-fg-muted">
          Você ainda não importou nenhum livro deste sistema. Isso se faz em{' '}
          <Link href={routes.books} className="text-fg-brand underline-offset-2 hover:underline">
            Meus livros
          </Link>
          . {empty}
        </p>
      ) : (
        <>
          <p className="text-xs text-fg-muted">
            Os livros marcados ficam disponíveis para todos os jogadores desta campanha.
          </p>
          {books.map((book) => (
            <CheckboxField
              key={book.bookKey}
              id={`${id}-${book.bookKey}`}
              name="rules.sourcebooks"
              value={book.bookKey}
              label={book.name}
              description={book.edition}
              checked={selected.includes(book.bookKey)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...new Set([...selected, book.bookKey])]
                    : selected.filter((key) => key !== book.bookKey),
                )
              }
            />
          ))}
          {books.some((book) => selected.includes(book.bookKey)) ? null : (
            <p role="status" className="text-sm text-warning">
              Nenhum livro marcado. {unreleased}
            </p>
          )}
        </>
      )}
    </div>
  );
}
