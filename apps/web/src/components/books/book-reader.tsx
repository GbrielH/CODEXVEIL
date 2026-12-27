import { getBookEntry, listBookEntryIndex, type BookEntryListing } from '@codexveil/database';
import {
  findSourcebook,
  isSourcebookId,
  sourcebookCategoryLabels,
  spellSchoolLabels,
  type BookEntryKind,
  type SourcebookCategory,
  type SpellSchool,
} from '@codexveil/rpg-systems/dnd5e';
import {
  cpCyberwareGroupLabels,
  cpGearTypeLabels,
  type CpCyberwareGroup,
  type CpGearType,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { BookOpen, ChevronLeft, ChevronRight, List, Search } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SystemBadge } from '@/components/books/system-badge';
import { Badge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import {
  BOOK_KIND_SLUGS,
  bookKindFromSlug,
  bookKindLabel,
  type BookReaderContext,
} from '@/lib/books';
import { cx } from '@/lib/cx';
import { bookPath } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { BookCopy } from './book-copy';
import { BookEntryView } from './book-entry-view';
import { AssimilacaoEntryView } from './assimilacao-entry-view';
import { T20BookEntryView } from './t20-entry-view';
import { CyberpunkEntryView } from './cyberpunk-entry-view';
import { TriangleEntryView } from './triangle-entry-view';
import { Ordem2EntryView } from './ordem2-entry-view';
import { Ordem2MissionStart } from './ordem2-mission-start';

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** Tipos com conteúdo que o usuário pode ler, na ordem do pacote. */
function availableKinds(reader: BookReaderContext): string[] {
  return reader.kinds.filter((kind) => (reader.pack.entryCounts[kind] ?? 0) > 0);
}

function BookHeader({ reader }: { reader: BookReaderContext }) {
  const { pack } = reader;
  const category =
    sourcebookCategoryLabels[pack.category as SourcebookCategory]?.name ?? pack.category;
  return (
    <header className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="parchment">{category}</Badge>
        <SystemBadge systemId={pack.systemId} edition={pack.edition} />
        {isSourcebookId(pack.bookKey) ? (
          <Badge tone="info">Livro oficial: {findSourcebook(pack.bookKey)?.name}</Badge>
        ) : null}
      </div>
      <h2 className="text-2xl leading-tight sm:text-3xl">{pack.name}</h2>
      {pack.origin ? <p className="text-sm text-fg-muted">{pack.origin}</p> : null}
    </header>
  );
}

/** Linha curta da entrada nas listas: tipo, desafio, preço… nos termos do sistema. */
export function entryMeta(entry: BookEntryListing): string {
  // Tormenta20 (os campos só existem nos pacotes desse sistema).
  if (entry.meta.circle)
    return `${entry.meta.spellType ? `${entry.meta.spellType[0]!.toUpperCase()}${entry.meta.spellType.slice(1)} ` : ''}${entry.meta.circle}º círculo · ${entry.meta.school ?? ''}`;
  if (entry.meta.challenge)
    return [entry.meta.type, `ND ${entry.meta.challenge}`].filter(Boolean).join(' · ');
  if (entry.meta.itemKind)
    return [entry.meta.itemKind.replace(/-/g, ' '), entry.meta.price].filter(Boolean).join(' · ');
  if (entry.meta.group && entry.kind === 'feat')
    return [
      `Poder ${entry.meta.group === 'concedidos' ? 'concedido' : `de ${entry.meta.group}`}`,
      entry.meta.prerequisite,
    ]
      .filter(Boolean)
      .join(' · ');
  if (entry.meta.group && entry.kind === 'equipment')
    return [entry.meta.category, entry.meta.price].filter(Boolean).join(' · ');
  if (entry.meta.gearKind || entry.meta.cost)
    return [
      cpGearTypeLabels[entry.meta.gearKind as CpGearType] ??
        cpCyberwareGroupLabels[entry.meta.gearKind as CpCyberwareGroup],
      `${Number(entry.meta.cost ?? 0).toLocaleString('pt-BR')}eb`,
    ]
      .filter(Boolean)
      .join(' · ');
  if (entry.meta.energy) return `Energia ${entry.meta.energy.toLowerCase()}`;
  switch (entry.kind) {
    case 'section':
      return entry.meta.page && entry.meta.page !== '0' ? `p. ${entry.meta.page}` : '';
    case 'spell': {
      const level = Number(entry.meta.level);
      const school = spellSchoolLabels[entry.meta.school as SpellSchool] ?? '';
      return `${level === 0 ? 'Truque' : `${level}º círculo`}${school ? ` · ${school}` : ''}`;
    }
    case 'monster':
      return [entry.meta.size, entry.meta.type, entry.meta.cr ? `ND ${entry.meta.cr}` : '']
        .filter(Boolean)
        .join(' · ');
    case 'magic_item':
      return [entry.meta.type, entry.meta.rarity].filter(Boolean).join(' · ');
    default:
      return '';
  }
}

function groupByChapter(entries: readonly BookEntryListing[]) {
  const chapters: { chapter: string; entries: BookEntryListing[] }[] = [];
  for (const entry of entries) {
    const chapter = entry.meta.chapter || 'Sem capítulo';
    const last = chapters[chapters.length - 1];
    if (last?.chapter === chapter) last.entries.push(entry);
    else chapters.push({ chapter, entries: [entry] });
  }
  return chapters;
}

/** Página anterior e seguinte do texto: a mesma barra em cima e embaixo da leitura. */
function PageNav({
  label,
  previous,
  next,
  hrefOf,
}: {
  label: string;
  previous: BookEntryListing | undefined;
  next: BookEntryListing | undefined;
  hrefOf: (entry: BookEntryListing) => Route;
}) {
  if (!previous && !next) return null;
  return (
    <nav aria-label={label} className="grid grid-cols-2 gap-2">
      {previous ? (
        <Link
          href={hrefOf(previous)}
          rel="prev"
          className={buttonClasses('ghost', 'md', 'min-w-0 justify-start')}
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">
            <span className="sr-only">Página anterior: </span>
            {previous.name}
          </span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link
          href={hrefOf(next)}
          rel="next"
          className={buttonClasses('ghost', 'md', 'min-w-0 justify-end')}
        >
          <span className="min-w-0 truncate">
            <span className="sr-only">Próxima página: </span>
            {next.name}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}

/** Sumário que abre sem sair da página, com a página atual marcada. */
function Contents({
  sections,
  currentKey,
  hrefOf,
}: {
  sections: readonly BookEntryListing[];
  currentKey: string;
  hrefOf: (entry: BookEntryListing) => Route;
}) {
  if (sections.length < 2) return null;
  return (
    <details className="rounded-lg border border-line bg-card">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm font-medium text-fg">
        <List className="h-4 w-4 shrink-0" aria-hidden="true" />
        Sumário
        <span className="font-normal text-fg-muted">({sections.length} páginas)</span>
      </summary>
      <nav
        aria-label="Sumário"
        className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto border-t border-line p-3"
      >
        {groupByChapter(sections).map((group, index) => (
          <section key={`${group.chapter}-${index}`}>
            <h3 className="px-2 text-sm font-semibold text-fg-secondary">{group.chapter}</h3>
            <ol>
              {group.entries.map((section) => (
                <li key={section.id}>
                  <Link
                    href={hrefOf(section)}
                    prefetch={false}
                    aria-current={section.key === currentKey ? 'page' : undefined}
                    className={cx(
                      'flex min-h-11 items-center justify-between gap-3 rounded-md px-2 py-2 text-sm hover:bg-hover',
                      section.key === currentKey
                        ? 'bg-hover font-medium text-fg-accent'
                        : 'text-fg',
                    )}
                  >
                    {section.name}
                    <span className="shrink-0 text-xs text-fg-subtle">{entryMeta(section)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </nav>
    </details>
  );
}

/** Índice do livro: abas por tipo de conteúdo, busca e a lista de entradas. */
export async function BookIndexScreen({
  reader,
  kindSlug,
  term,
}: {
  reader: BookReaderContext;
  kindSlug: string;
  term: string;
}) {
  const kinds = availableKinds(reader);
  if (kinds.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <BookHeader reader={reader} />
        <EmptyState
          icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
          title="Nada para ler aqui"
          description="Este livro não tem conteúdo que você possa abrir."
        />
      </div>
    );
  }
  const requested = bookKindFromSlug(kindSlug);
  const kind = requested && kinds.includes(requested) ? requested : kinds[0]!;
  const supabase = await createSupabaseServerClient();
  const entries = await listBookEntryIndex(supabase, [reader.pack.id], kind);
  const needle = normalize(term.trim());
  const shown = needle
    ? entries.filter((entry) =>
        normalize(
          `${entry.name} ${entryMeta(entry)} ${Object.values(entry.meta).join(' ')}`,
        ).includes(needle),
      )
    : entries;
  const base = bookPath(reader.pack.id, '', reader.campaignId);
  const entryHref = (entry: BookEntryListing) =>
    bookPath(reader.pack.id, `/${BOOK_KIND_SLUGS[kind]}/${entry.key}`, reader.campaignId) as Route;

  // Texto do livro agrupado por capítulo (sumário).
  const chapters = kind === 'section' ? groupByChapter(shown) : [];

  return (
    <div className="flex flex-col gap-5">
      <BookHeader reader={reader} />
      <nav aria-label="Conteúdo do livro" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex min-w-max gap-1 border-b border-line">
          {kinds.map((entry) => (
            <Link
              key={entry}
              href={`${base}?tipo=${BOOK_KIND_SLUGS[entry]}` as Route}
              aria-current={entry === kind ? 'page' : undefined}
              className={cx(
                '-mb-px flex h-11 items-center gap-1.5 border-b-2 px-4 text-sm font-medium whitespace-nowrap transition-colors',
                entry === kind
                  ? 'border-parchment-300 text-fg-accent'
                  : 'border-transparent text-fg-muted hover:text-fg',
              )}
            >
              {bookKindLabel(reader.pack.systemId, entry)}
              <span className="text-xs text-fg-subtle tabular">
                {reader.pack.entryCounts[entry]}
              </span>
            </Link>
          ))}
        </div>
      </nav>

      <form method="get" className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <input type="hidden" name="tipo" value={BOOK_KIND_SLUGS[kind]} />
        <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
          Buscar em {bookKindLabel(reader.pack.systemId, kind).toLowerCase()}
          <span className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              defaultValue={term}
              placeholder="Nome"
              className="h-11 w-full rounded-md border border-line-strong bg-sunken pr-3 pl-9 text-sm text-fg placeholder:text-fg-subtle focus-visible:border-parchment-300 focus-visible:outline-none"
            />
          </span>
        </label>
        <button type="submit" className={buttonClasses('secondary', 'md')}>
          Buscar
        </button>
      </form>

      <p className="text-sm text-fg-muted" aria-live="polite">
        {shown.length === entries.length
          ? `${entries.length} ${entries.length === 1 ? 'entrada' : 'entradas'}`
          : `${shown.length} de ${entries.length} entradas`}
      </p>

      {shown.length === 0 ? (
        <EmptyState
          icon={<Search className="h-8 w-8" aria-hidden="true" />}
          title="Nada encontrado"
          description="Tente outro nome."
        />
      ) : kind === 'section' ? (
        <div className="flex flex-col gap-4">
          {chapters.map((group, index) => (
            <Card key={`${group.chapter}-${index}`}>
              <CardHeader title={group.chapter} />
              <ol className="flex flex-col divide-y divide-line">
                {group.entries.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      href={entryHref(entry)}
                      className="flex items-baseline justify-between gap-3 rounded-md px-2 py-2 text-sm hover:bg-hover"
                    >
                      <span className="font-medium text-fg-accent">{entry.name}</span>
                      <span className="shrink-0 text-xs text-fg-subtle">{entryMeta(entry)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </Card>
          ))}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((entry) => (
            <li key={entry.id}>
              <Link
                href={entryHref(entry)}
                className="flex h-full flex-col gap-0.5 rounded-lg border border-line bg-card px-4 py-3 hover:border-line-strong hover:bg-hover"
              >
                <span className="font-medium text-fg-accent">{entry.name}</span>
                {entryMeta(entry) ? (
                  <span className="text-xs text-fg-muted">{entryMeta(entry)}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Uma entrada do livro, com a volta ao índice e, no texto, o sumário e as páginas vizinhas. */
export async function BookEntryScreen({
  reader,
  kindSlug,
  entryKey,
}: {
  reader: BookReaderContext;
  kindSlug: string;
  entryKey: string;
}) {
  const kind = bookKindFromSlug(kindSlug);
  if (!kind || !reader.kinds.includes(kind)) notFound();
  const supabase = await createSupabaseServerClient();
  const entry = await getBookEntry(supabase, reader.pack.id, kind, entryKey);
  if (!entry) notFound();

  let previous: BookEntryListing | undefined;
  let next: BookEntryListing | undefined;
  let path: string[] = [];
  let sections: BookEntryListing[] = [];
  if (kind === 'section') {
    sections = await listBookEntryIndex(supabase, [reader.pack.id], 'section');
    const position = sections.findIndex((section) => section.key === entry.key);
    previous = position > 0 ? sections[position - 1] : undefined;
    next = position >= 0 ? sections[position + 1] : undefined;
    const data = entry.data as { path?: unknown };
    path = Array.isArray(data.path)
      ? data.path.filter((part): part is string => typeof part === 'string').slice(0, -1)
      : [];
  }
  const indexHref = `${bookPath(reader.pack.id, '', reader.campaignId)}?tipo=${kindSlug}` as Route;
  const sectionHref = (section: BookEntryListing) =>
    bookPath(reader.pack.id, `/${kindSlug}/${section.key}`, reader.campaignId) as Route;
  // D&D copia monstros e itens; Tormenta20, as ameaças (os itens T20 ainda não têm cópia).
  const copyKind =
    reader.canCopy &&
    reader.campaignId &&
    (kind === 'monster' || (kind === 'magic_item' && reader.pack.systemId === 'dnd5e'))
      ? kind
      : null;
  // Ordem Paranormal 2: o mestre monta a missão pronta na campanha.
  const missionStart =
    reader.canCopy && reader.campaignId && reader.pack.systemId === 'ordem2' && kind === 'mission';

  return (
    <div className="flex flex-col gap-6">
      <Link href={indexHref} className="text-sm text-fg-muted hover:text-fg">
        ← {reader.pack.name}: {bookKindLabel(reader.pack.systemId, kind)}
      </Link>
      <header>
        <p className="eyebrow">
          {path.length ? path.join(' › ') : bookKindLabel(reader.pack.systemId, kind, 'one')}
        </p>
        <h2 className="mt-1 text-3xl leading-tight">{entry.name}</h2>
      </header>
      {kind === 'section' ? (
        <div className="flex max-w-4xl flex-col gap-2">
          <PageNav label="Páginas, no topo" previous={previous} next={next} hrefOf={sectionHref} />
          <Contents sections={sections} currentKey={entry.key} hrefOf={sectionHref} />
        </div>
      ) : null}
      <div className={cx('grid gap-6', (copyKind || missionStart) && 'lg:grid-cols-[1fr_22rem]')}>
        <article className="max-w-4xl min-w-0 [--book-text:1.0625rem]">
          {reader.pack.systemId === 'ordem2' ? (
            <Ordem2EntryView
              kind={kind}
              data={entry.data}
              pack={{ id: reader.pack.id, bookKey: reader.pack.bookKey }}
              campaignId={reader.campaignId}
            />
          ) : reader.pack.systemId === 'cyberpunk-red' ? (
            <CyberpunkEntryView
              kind={kind}
              data={entry.data}
              showHumanity={reader.kinds.includes('cp_gm')}
            />
          ) : reader.pack.systemId === 'triangle-agency' ? (
            <TriangleEntryView kind={kind} data={entry.data} />
          ) : reader.pack.systemId === 'assimilacao' ? (
            <AssimilacaoEntryView kind={kind} data={entry.data} />
          ) : reader.pack.systemId === 'tormenta20' ? (
            <T20BookEntryView kind={kind} data={entry.data} />
          ) : (
            <BookEntryView kind={kind as BookEntryKind} name={entry.name} data={entry.data} />
          )}
        </article>
        {missionStart && reader.campaignId ? (
          <aside>
            <Card ornate>
              <CardHeader title="Mestrar esta missão" />
              <Ordem2MissionStart
                campaignId={reader.campaignId}
                packId={reader.pack.id}
                missionKey={entry.key}
              />
            </Card>
          </aside>
        ) : null}
        {copyKind && reader.campaignId ? (
          <aside>
            <Card ornate>
              <CardHeader
                title="Copiar para a campanha"
                description="Vira um registro da campanha, oculto dos jogadores, pronto para a cena."
              />
              <BookCopy
                campaignId={reader.campaignId}
                packId={reader.pack.id}
                entryKey={entry.key}
                kind={copyKind}
              />
            </Card>
          </aside>
        ) : null}
      </div>
      {previous || next ? (
        <div className="max-w-4xl border-t border-line pt-4">
          <PageNav label="Páginas, no fim" previous={previous} next={next} hrefOf={sectionHref} />
        </div>
      ) : null}
    </div>
  );
}
