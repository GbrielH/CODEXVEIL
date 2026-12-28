'use client';

import { BookOpen, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type ComponentProps } from 'react';
import { EmptyState } from '@/components/ui/states';
import { useHiddenRows } from '@/lib/use-realtime';
import { NpcShelf } from './npc-shelf';

const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();

/** Biblioteca de NPCs e inimigos com a busca que filtra enquanto se digita, sem ir ao servidor. */
export function NpcLibrary({
  initialSearch,
  searchLabel,
  empty,
  cards,
  player,
  ...shelf
}: Omit<ComponentProps<typeof NpcShelf>, 'searching' | 'allCards'> & {
  initialSearch: string;
  player: boolean;
  searchLabel: string;
  /** Texto para a biblioteca ainda sem nenhum registro. */
  empty: { title: string; description: string };
}) {
  const [query, setQuery] = useState(initialSearch);
  const router = useRouter();
  useHiddenRows(
    { table: 'creatures', column: 'campaign_id', value: shelf.campaignId },
    () => router.refresh(),
    player,
  );
  useHiddenRows(
    { table: 'campaign_items', column: 'campaign_id', value: shelf.campaignId },
    () => router.refresh(),
    player,
  );
  const term = plain(query);
  const shown = term
    ? cards.filter((card) => plain(`${card.name} ${card.subtitle}`).includes(term))
    : cards;

  const change = (value: string) => {
    setQuery(value);
    // O endereço acompanha (voltar e recarregar mantêm a busca), sem navegar.
    const url = new URL(window.location.href);
    if (value.trim()) url.searchParams.set('busca', value.trim());
    else url.searchParams.delete('busca');
    window.history.replaceState(null, '', url);
  };

  return (
    <>
      <div role="search" className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => change(event.target.value)}
          placeholder={`${searchLabel} pelo nome`}
          aria-label={searchLabel}
          autoComplete="off"
          className="h-10 w-full rounded-md border border-line bg-sunken pr-3 pl-9 text-sm text-fg placeholder:text-fg-muted focus:border-fg-brand focus:outline-none"
        />
      </div>
      <p className="sr-only" role="status">
        {term ? `${shown.length} resultados` : ''}
      </p>
      {shown.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
          title={term ? 'Nada encontrado' : empty.title}
          description={term ? `Nenhum registro com “${query.trim()}”.` : empty.description}
        />
      ) : null}
      {/* Fica montada mesmo sem resultado: a seleção em andamento não se perde ao digitar. */}
      <div className={shown.length === 0 ? 'hidden' : undefined}>
        <NpcShelf {...shelf} cards={shown} allCards={cards} searching={term !== ''} />
      </div>
    </>
  );
}
