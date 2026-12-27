'use client';

import type { CampaignSummary } from '@codexveil/database';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { CampaignCard } from './campaign-card';
import { filterCampaigns, type CampaignRoleFilter, type CampaignSort } from './campaign-filter';

/** Lista de campanhas com busca, filtro pelo seu papel e ordenação (tudo no navegador). */
export function CampaignBrowser({
  campaigns,
  covers,
}: {
  campaigns: CampaignSummary[];
  covers: Record<string, string>;
}) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<CampaignRoleFilter>('all');
  const [sort, setSort] = useState<CampaignSort>('recent');
  const shown = filterCampaigns(campaigns, { query, role, sort });
  const active = shown.filter((campaign) => campaign.status === 'active');
  const archived = shown.filter((campaign) => campaign.status === 'archived');

  const list = (items: CampaignSummary[]) => (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((campaign) => (
        <li key={campaign.id}>
          <CampaignCard
            campaign={campaign}
            coverUrl={campaign.coverPath ? (covers[campaign.coverPath] ?? null) : null}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <>
      {campaigns.length > 1 ? (
        <search className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_12rem_14rem]">
          <TextField
            id="busca-campanha"
            type="search"
            label="Buscar campanha"
            placeholder="Nome ou parte da descrição"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <SelectField
            id="papel-campanha"
            label="Seu papel"
            value={role}
            onChange={(event) => setRole(event.target.value as CampaignRoleFilter)}
          >
            <option value="all">Todos</option>
            <option value="gm">Sou mestre</option>
            <option value="player">Sou jogador</option>
          </SelectField>
          <SelectField
            id="ordem-campanha"
            label="Mostrar primeiro"
            value={sort}
            onChange={(event) => setSort(event.target.value as CampaignSort)}
          >
            <option value="recent">Atualizadas há pouco</option>
            <option value="name">Nome, de A a Z</option>
          </SelectField>
        </search>
      ) : null}

      {shown.length === 0 ? (
        <EmptyState
          title="Nenhuma campanha encontrada"
          description="Nada corresponde à busca e ao papel escolhidos."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('');
                setRole('all');
              }}
            >
              Mostrar todas
            </Button>
          }
        />
      ) : (
        <>
          <section aria-labelledby="em-andamento" className="flex flex-col gap-4">
            <h2 id="em-andamento" className="text-xl">
              Em andamento
            </h2>
            {active.length === 0 ? (
              <p className="text-sm text-fg-muted">Nenhuma campanha ativa para mostrar.</p>
            ) : (
              list(active)
            )}
          </section>
          {archived.length > 0 ? (
            <section aria-labelledby="arquivadas" className="flex flex-col gap-4">
              <h2 id="arquivadas" className="text-xl">
                Arquivadas
              </h2>
              <p className="text-sm text-fg-muted">
                Ficam só para consulta. O mestre responsável (quem criou a campanha ou a recebeu)
                pode reabri-las em Configurações.
              </p>
              {list(archived)}
            </section>
          ) : null}
        </>
      )}
    </>
  );
}
