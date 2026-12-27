'use client';

import type { Route } from 'next';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { characterPath } from '@/lib/routes';
import { CharacterCoverCard } from './character-cover-card';
import { filterCharacters, type CharacterCard } from './character-filter';

/** Seus personagens, com busca e filtro por sistema (tudo no navegador). */
export function CharacterBrowser({ cards }: { cards: CharacterCard[] }) {
  const [query, setQuery] = useState('');
  const [systemId, setSystemId] = useState('');
  const systems = [...new Map(cards.map((card) => [card.systemId, card.systemName]))].sort((a, b) =>
    a[1].localeCompare(b[1], 'pt-BR'),
  );
  const shown = filterCharacters(cards, { query, systemId });

  return (
    <>
      {cards.length > 1 ? (
        <search className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_16rem]">
          <TextField
            id="busca-personagem"
            type="search"
            label="Buscar personagem"
            placeholder="Nome, classe ou campanha"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <SelectField
            id="sistema-personagem"
            label="Sistema de jogo"
            value={systemId}
            onChange={(event) => setSystemId(event.target.value)}
          >
            <option value="">Todos</option>
            {systems.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </SelectField>
        </search>
      ) : null}
      {shown.length === 0 ? (
        <EmptyState
          title="Nenhum personagem encontrado"
          description="Nada corresponde à busca e ao sistema escolhidos."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('');
                setSystemId('');
              }}
            >
              Mostrar todos
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((card) => (
            <li key={card.id}>
              <CharacterCoverCard
                href={characterPath(card.id) as Route}
                name={card.name}
                subtitle={card.subtitle}
                portraitUrl={card.portraitUrl}
                classId={card.classId}
                meta={`${card.systemName} · ${card.campaignName ?? 'Sem campanha'}`}
                updatedAt={card.updatedAt}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
