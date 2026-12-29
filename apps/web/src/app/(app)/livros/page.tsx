import { listMyBookPacks, listMyBookRevisions } from '@codexveil/database';
import { sourcebookCategoryLabels, type SourcebookCategory } from '@codexveil/rpg-systems/dnd5e';
import { BookOpen, Library } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { BookDeleteButton } from '@/components/books/book-delete';
import { BookImporter } from '@/components/books/book-importer';
import { BookDownloadButton } from '@/components/books/book-download';
import { BookHistory } from '@/components/books/book-history';
import { SystemBadge } from '@/components/books/system-badge';
import { Badge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/states';
import { requireSessionUser } from '@/lib/auth';
import { describeBookCounts } from '@/lib/book-counts';
import { bookPath, routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Meus livros' };

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export default async function MyBooksPage({ searchParams }: PageProps<'/livros'>) {
  const user = await requireSessionUser(routes.books);
  const raw = (await searchParams).q;
  const query = (typeof raw === 'string' ? raw : '').trim().slice(0, 80);
  const supabase = await createSupabaseServerClient();
  const [packs, revisions] = await Promise.all([
    listMyBookPacks(supabase, user.id),
    listMyBookRevisions(supabase),
  ]);
  const shown = query
    ? packs.filter((pack) =>
        plain(
          `${pack.name} ${pack.systemId} ${pack.edition ?? ''} ${
            sourcebookCategoryLabels[pack.category as SourcebookCategory]?.name ?? pack.category
          }`,
        ).includes(plain(query)),
      )
    : packs;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Biblioteca pessoal"
        title="Meus livros"
        description="O conteúdo dos livros que você tem, importado para a sua conta. Só você e as mesas em que você liberar cada livro veem o conteúdo."
      />

      <Card ornate>
        <CardHeader
          icon={<Library className="h-5 w-5" aria-hidden="true" />}
          title="Importar um livro"
          description="Escolha o arquivo do livro. Ele fica guardado só para você: quando sair uma versão melhor do livro, ele se atualiza sozinho, sem importar de novo."
        />
        <details className="mb-4 rounded-md border border-line bg-sunken text-sm text-fg-secondary">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium text-fg">
            Que arquivo é esse e onde eu consigo?
          </summary>
          <div className="flex flex-col gap-2 px-4 pb-4">
            <p>
              É um arquivo que termina em <strong>.json</strong>, com o texto e as tabelas de um
              livro de RPG já organizados para o Codexveil. O PDF do livro não serve aqui.
            </p>
            <p>
              O arquivo é feito a partir do livro que <strong>você comprou</strong>, por quem cuida
              do Codexveil: fale com essa pessoa e diga qual é o seu livro. Se você já importou o
              livro em outra conta sua, abra Meus livros nela e use “Baixar cópia”.
            </p>
            <p>
              O Codexveil não vende nem distribui livros. Não peça nem repasse o arquivo de um livro
              que a pessoa não tem: para a mesa usar o seu, basta liberá-lo na campanha.
            </p>
            <p>
              Sem nenhum livro você já joga: as regras gratuitas de D&amp;D e o Som das Seis vêm
              prontos.
            </p>
          </div>
        </details>
        <BookImporter
          userId={user.id}
          existingKeys={packs.map((pack) => `${pack.systemId}:${pack.bookKey}`)}
        />
      </Card>

      {packs.length > 3 || query ? (
        <form role="search" className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-0 flex-1 basis-64 flex-col gap-1 text-sm text-fg-secondary">
            Buscar nos meus livros
            <input
              type="search"
              name="q"
              defaultValue={query}
              maxLength={80}
              placeholder="Nome do livro ou do sistema"
              className="h-11 rounded-md border border-line-strong bg-sunken px-3 text-fg"
            />
          </label>
          <button
            type="submit"
            className="h-11 rounded-md border border-line-strong px-4 text-sm text-fg hover:bg-hover"
          >
            Buscar
          </button>
          {query ? (
            <Link href={routes.books} className="h-11 px-2 py-3 text-sm text-fg-brand">
              Limpar
            </Link>
          ) : null}
        </form>
      ) : null}

      {query && shown.length === 0 ? (
        <p className="text-sm text-fg-muted">Nenhum livro com “{query}”.</p>
      ) : null}

      {packs.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
          title="Nenhum livro importado"
          description="Depois de importar, libere o livro nas Configurações da campanha: espécies, classes, antecedentes, magias, monstros e itens dele passam a valer na mesa."
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {shown.map((pack) => (
            <li key={pack.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="parchment">
                    {sourcebookCategoryLabels[pack.category as SourcebookCategory]?.name ??
                      pack.category}
                  </Badge>
                  <SystemBadge systemId={pack.systemId} edition={pack.edition} />
                  <Badge>Versão {pack.dataVersion}</Badge>
                  {pack.isReady ? null : <Badge tone="warning">Importação incompleta</Badge>}
                </div>
                <h2 className="font-display text-xl leading-tight break-words text-fg-accent">
                  {pack.name}
                </h2>
                <p className="text-sm text-fg-muted">
                  {describeBookCounts(pack.entryCounts, pack.systemId) ||
                    'Sem conteúdo de regras (só texto).'}
                </p>
                <BookHistory
                  packId={pack.id}
                  systemId={pack.systemId}
                  dataVersion={pack.dataVersion}
                  updatesHeld={pack.updatesHeld}
                  revisions={revisions.filter((revision) => revision.packId === pack.id)}
                />
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <Link
                    href={bookPath(pack.id) as Route}
                    className={buttonClasses('secondary', 'md')}
                  >
                    Abrir o livro<span className="sr-only">: {pack.name}</span>
                  </Link>
                  <div className="flex flex-wrap gap-1">
                    <BookDownloadButton pack={pack} />
                    <BookDeleteButton packId={pack.id} name={pack.name} />
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
