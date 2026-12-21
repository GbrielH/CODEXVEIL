'use client';

import { Search, Skull, UserRound } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import type { CampaignPerson } from '@/lib/campaign-people';

const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();

/** Foto pequena de um NPC ou inimigo (com a silhueta do tipo quando não há imagem). */
export function PersonFace({
  person,
  className,
}: {
  person: Pick<CampaignPerson, 'imageUrl' | 'npcKind'> | null;
  className: string;
}) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-line bg-wine-950 text-parchment-300 ${className}`}
    >
      {person?.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- endereço assinado do Storage, temporário
        <img
          src={person.imageUrl}
          alt=""
          draggable={false}
          className="pointer-events-none h-full w-full object-cover"
        />
      ) : person?.npcKind === 'monster' ? (
        <Skull className="h-1/2 w-1/2" aria-hidden="true" />
      ) : (
        <UserRound className="h-1/2 w-1/2" aria-hidden="true" />
      )}
    </span>
  );
}

/** Escolha de um NPC ou inimigo da Biblioteca, com busca que filtra ao digitar. */
export function PeoplePicker({
  title,
  description,
  people,
  libraryHref,
  onPick,
  onClose,
}: {
  title: string;
  description: string;
  people: readonly CampaignPerson[];
  libraryHref: string;
  onPick: (person: CampaignPerson) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const term = plain(query);
  const shown = people.filter(
    (person) =>
      !person.archived && (!term || plain(`${person.name} ${person.subtitle}`).includes(term)),
  );
  return (
    <Modal open onClose={onClose} title={title} description={description}>
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar pelo nome"
            aria-label="Buscar NPC ou inimigo"
            autoComplete="off"
            className="h-10 w-full rounded-md border border-line bg-sunken pr-3 pl-9 text-sm text-fg placeholder:text-fg-muted focus:border-fg-brand focus:outline-none"
          />
        </div>
        {shown.length === 0 ? (
          <p className="text-sm text-fg-muted">
            {term ? (
              `Ninguém com “${query.trim()}”.`
            ) : (
              <>
                Nenhum NPC ou inimigo ainda. Crie na{' '}
                <Link href={libraryHref as Route} className="text-fg-brand underline">
                  Biblioteca
                </Link>{' '}
                e volte aqui.
              </>
            )}
          </p>
        ) : (
          <ul className="flex max-h-[50vh] flex-col gap-1 overflow-y-auto">
            {shown.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  onClick={() => onPick(person)}
                  className="flex w-full items-center gap-3 rounded-lg border border-transparent p-2 text-left hover:border-line hover:bg-hover"
                >
                  <PersonFace person={person} className="h-10 w-10 rounded-md" />
                  <span className="flex min-w-0 flex-col">
                    <strong className="truncate text-sm text-fg">{person.name}</strong>
                    <span className="truncate text-xs text-fg-muted">
                      {person.npcKind === 'monster' ? 'Inimigo' : 'NPC'}
                      {person.subtitle ? ` · ${person.subtitle}` : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
