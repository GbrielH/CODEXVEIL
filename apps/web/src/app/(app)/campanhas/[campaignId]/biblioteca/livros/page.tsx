import { listBookEntryIndex, type BookEntryListing } from '@codexveil/database';
import { catalogMatches } from '@codexveil/rpg-systems/cyberpunk-red';
import { BookOpen, Cpu, Gem, ScrollText, Search, Skull, Sparkles, Swords } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { entryMeta } from '@/components/books/book-reader';
import { InstantFilterForm } from '@/components/library/instant-filter-form';
import { LibraryNav } from '@/components/library/library-nav';
import { buttonClasses } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';
import { BOOK_KIND_SLUGS, campaignBookPacks } from '@/lib/books';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { bookPath, campaignPath } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Ameaças e itens dos livros' };

const PAGE_SIZE = 48;

/** O que cada sistema traz de "ameaças e itens" nos livros importados. */
const KINDS: Record<string, { kind: string; label: string; icon: ReactNode }[]> = {
  tormenta20: [
    { kind: 'monster', label: 'Ameaças', icon: <Skull className="h-4 w-4" /> },
    { kind: 'magic_item', label: 'Itens mágicos', icon: <Gem className="h-4 w-4" /> },
    { kind: 'equipment', label: 'Equipamentos', icon: <Swords className="h-4 w-4" /> },
  ],
  assimilacao: [
    { kind: 'artifact', label: 'Artefatos', icon: <Gem className="h-4 w-4" /> },
    {
      kind: 'assimilation',
      label: 'Cartas de Assimilação',
      icon: <Sparkles className="h-4 w-4" />,
    },
    { kind: 'characteristic', label: 'Características', icon: <ScrollText className="h-4 w-4" /> },
  ],
  'cyberpunk-red': [
    { kind: 'cp_gear', label: 'Equipamento', icon: <Swords className="h-4 w-4" /> },
    { kind: 'cp_cyberware', label: 'Cyberware', icon: <Cpu className="h-4 w-4" /> },
    { kind: 'cp_program', label: 'Programas', icon: <ScrollText className="h-4 w-4" /> },
    { kind: 'cp_injury', label: 'Lesões críticas', icon: <Skull className="h-4 w-4" /> },
  ],
  'triangle-agency': [
    { kind: 'arc_anomaly', label: 'Anomalias', icon: <Sparkles className="h-4 w-4" /> },
    { kind: 'arc_reality', label: 'Realidades', icon: <ScrollText className="h-4 w-4" /> },
    { kind: 'arc_competency', label: 'Competências', icon: <BookOpen className="h-4 w-4" /> },
    { kind: 'requisition', label: 'Requisições', icon: <Gem className="h-4 w-4" /> },
  ],
  ordem2: [
    { kind: 'mission', label: 'Missões', icon: <Swords className="h-4 w-4" /> },
    { kind: 'creature', label: 'Criaturas', icon: <Skull className="h-4 w-4" /> },
    {
      kind: 'point_of_interest',
      label: 'Pontos de interesse',
      icon: <Search className="h-4 w-4" />,
    },
    { kind: 'tool', label: 'Ferramentas', icon: <Gem className="h-4 w-4" /> },
  ],
};

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}
function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/**
 * Ameaças e itens dos livros liberados na campanha (Tormenta20, Assimilação…), listados como o
 * bestiário do SRD: busca, tipo e link para a ficha no livro.
 */
export default async function BookCatalogPage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/biblioteca/livros'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  if (campaign.role !== 'gm' || campaign.systemId === 'dnd5e') notFound();
  const kinds = KINDS[campaign.systemId] ?? [];
  const active = kinds.find((entry) => entry.kind === single(query.tipo)) ?? kinds[0];
  const term = single(query.q);
  const supabase = await createSupabaseServerClient();
  const packs = await campaignBookPacks(supabase, campaign);
  const entries = active
    ? await listBookEntryIndex(
        supabase,
        packs.map((pack) => pack.id),
        active.kind,
      )
    : [];
  const needle = normalize(term);
  // No Cyberpunk muitos nomes são em inglês: a busca aceita os mesmos apelidos da loja ("garras").
  const matches = (entry: BookEntryListing) =>
    campaign.systemId === 'cyberpunk-red'
      ? catalogMatches(
          { name: entry.name, groupLabel: entryMeta(entry), text: '', facts: '' },
          term,
        )
      : normalize(`${entry.name} ${entryMeta(entry)}`).includes(needle);
  const found = needle ? entries.filter(matches) : entries;
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(single(query.pagina))) || 1));
  const shown = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const packName = new Map(packs.map((pack) => [pack.id, pack.name]));
  const base = campaignPath(campaign.id, '/biblioteca/livros');
  const pageHref = (target: number) => {
    const search = new URLSearchParams({ tipo: active?.kind ?? '' });
    if (term) search.set('q', term);
    if (target > 1) search.set('pagina', String(target));
    return `${base}?${search.toString()}` as Route;
  };
  const canCopy = active?.kind === 'monster';

  return (
    <div className="flex flex-col gap-4">
      <LibraryNav campaignId={campaign.id} active="books" isGm systemId={campaign.systemId} />
      {packs.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
          title="Nenhum livro liberado"
          description="Importe livros em Meus livros e libere-os em Configurações → Conteúdo do sistema."
        />
      ) : (
        <>
          <p className="text-sm text-fg-muted">
            Tudo o que os livros liberados trazem para a mesa, junto num lugar só.{' '}
            {canCopy
              ? 'Abra uma ameaça para ver a ficha e copiá-la para a Biblioteca, pronta para o combate.'
              : 'Abra um registro para ver o que ele faz.'}{' '}
            Para ler um livro inteiro, vá em{' '}
            <Link
              href={campaignPath(campaign.id, '/livros') as Route}
              className="text-fg-brand underline underline-offset-2"
            >
              Livros
            </Link>
            .
          </p>
          <nav aria-label="Tipo de conteúdo" className="flex flex-wrap gap-2">
            {kinds.map((entry) => (
              <Link
                key={entry.kind}
                href={`${base}?tipo=${entry.kind}` as Route}
                aria-current={entry.kind === active?.kind ? 'page' : undefined}
                className={buttonClasses(
                  entry.kind === active?.kind ? 'primary' : 'secondary',
                  'md',
                )}
              >
                {entry.icon}
                {entry.label}
              </Link>
            ))}
          </nav>
          <InstantFilterForm key={active?.kind}>
            <input type="hidden" name="tipo" value={active?.kind ?? ''} />
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Buscar em {active?.label.toLowerCase()}
              <span className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-subtle"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  name="q"
                  defaultValue={term}
                  maxLength={80}
                  placeholder={canCopy ? 'Nome, tipo ou ND (nível de desafio)' : 'Nome ou tipo'}
                  className="h-11 w-full rounded-md border border-line-strong bg-sunken pr-3 pl-9 text-sm text-fg placeholder:text-fg-subtle focus-visible:border-parchment-300 focus-visible:outline-none"
                />
              </span>
            </label>
          </InstantFilterForm>
          <p className="text-sm text-fg-muted" aria-live="polite">
            {found.length === entries.length
              ? `${found.length} ${found.length === 1 ? 'registro' : 'registros'}`
              : `${found.length} de ${entries.length} registros`}
            {pages > 1 ? ` · página ${page} de ${pages}` : ''}. Os nomes são os do livro importado:
            alguns ficam em inglês.
          </p>
          {shown.length === 0 ? (
            <EmptyState title="Nada encontrado" description="Tente outro nome ou outro tipo." />
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((entry) => (
                <li key={entry.id}>
                  <Link
                    href={
                      bookPath(
                        entry.packId,
                        `/${BOOK_KIND_SLUGS[entry.kind] ?? entry.kind}/${entry.key}`,
                        campaign.id,
                      ) as Route
                    }
                    className="flex h-full flex-col gap-1 rounded-lg border border-line bg-card p-3 transition-colors hover:border-parchment-400/60 hover:bg-hover"
                  >
                    <span className="flex items-center gap-2 font-medium text-fg">
                      <span className="text-fg-accent">{active?.icon}</span>
                      {entry.name}
                    </span>
                    <span className="text-xs text-fg-muted">
                      {[entryMeta(entry), packName.get(entry.packId)].filter(Boolean).join(' · ')}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {pages > 1 ? (
            <nav aria-label="Páginas" className="flex flex-wrap items-center gap-2">
              {page > 1 ? (
                <Link href={pageHref(page - 1)} className={buttonClasses('ghost', 'md')}>
                  ← Anterior
                </Link>
              ) : null}
              <span className="text-sm text-fg-muted">
                Página {page} de {pages}
              </span>
              {page < pages ? (
                <Link href={pageHref(page + 1)} className={buttonClasses('ghost', 'md')}>
                  Próxima →
                </Link>
              ) : null}
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
