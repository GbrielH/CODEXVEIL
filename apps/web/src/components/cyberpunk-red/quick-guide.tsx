'use client';

import {
  searchCpGuide,
  type CpGuideBlock,
  type CpGuideCard,
} from '@codexveil/rpg-systems/cyberpunk-red';
import {
  Ambulance,
  Banknote,
  Bone,
  BrainCircuit,
  Car,
  ChevronDown,
  Crosshair,
  HeartPulse,
  Lightbulb,
  Network,
  Search,
  Swords,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { cx } from '@/lib/cx';

const ICONS: Record<string, LucideIcon> = {
  distancia: Crosshair,
  'corpo-a-corpo': Swords,
  turno: HeartPulse,
  'trauma-team': Ambulance,
  netrunning: Network,
  veiculos: Car,
  lesoes: Bone,
  humanidade: BrainCircuit,
  economia: Banknote,
};

function Block({ block }: { block: CpGuideBlock }) {
  if (block.type === 'texto') return <p className="text-fg-secondary">{block.text}</p>;
  if (block.type === 'dica')
    return (
      <p className="flex gap-2 rounded-md border border-parchment-400/40 bg-raised p-3 text-sm text-fg">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-parchment-300" aria-hidden="true" />
        <span>{block.text}</span>
      </p>
    );
  if (block.type === 'tabela')
    return (
      <div className="min-w-0">
        <h3 className="mb-2 text-base">{block.title}</h3>
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-raised text-xs text-fg-muted">
              <tr>
                {block.head.map((label) => (
                  <th key={label} scope="col" className="px-3 py-2 font-semibold whitespace-nowrap">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.join('|')} className="border-t border-line align-top">
                  {row.map((cell, index) =>
                    index === 0 ? (
                      <th
                        key={index}
                        scope="row"
                        className="px-3 py-2 font-medium whitespace-nowrap text-fg-accent"
                      >
                        {cell}
                      </th>
                    ) : (
                      <td key={index} className="tabular px-3 py-2 text-fg-secondary">
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {block.note ? <p className="mt-2 text-xs text-fg-muted">{block.note}</p> : null}
      </div>
    );
  const List = block.type === 'passos' ? 'ol' : 'ul';
  return (
    <div>
      {block.title ? <h3 className="mb-2 text-base">{block.title}</h3> : null}
      <List
        className={cx(
          'flex flex-col gap-1.5 pl-5 text-sm text-fg-secondary marker:text-parchment-300',
          block.type === 'passos' ? 'list-decimal' : 'list-disc',
        )}
      >
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </List>
    </div>
  );
}

/** Guia rápido: nove cartões do sistema, com busca. Um clique abre; dá para deixar vários abertos. */
export function QuickGuide({ initial }: { initial?: string }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(initial ? [initial] : []));
  const cards = searchCpGuide(query);
  const searching = query.trim() !== '';
  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const card = (entry: CpGuideCard) => {
    const Icon = ICONS[entry.key] ?? Lightbulb;
    // Um ou dois resultados já abrem: quem buscou quer ler, não clicar de novo.
    const shown = open.has(entry.key) || (searching && cards.length <= 2);
    return (
      <article
        key={entry.key}
        id={`guia-${entry.key}`}
        className={cx(
          'min-w-0 rounded-lg border bg-card shadow-card',
          shown ? 'border-parchment-400/50 lg:col-span-full' : 'border-line',
        )}
      >
        <button
          type="button"
          aria-expanded={shown}
          onClick={() => toggle(entry.key)}
          className="flex w-full items-center gap-3 p-4 text-left hover:bg-hover"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-line-strong bg-raised text-parchment-300">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg text-fg-accent">{entry.title}</span>
            <span className="block text-sm text-fg-muted">{entry.summary}</span>
          </span>
          <ChevronDown
            className={cx('h-5 w-5 shrink-0 transition-transform', shown && 'rotate-180')}
            aria-hidden="true"
          />
        </button>
        {shown ? (
          <div className="flex flex-col gap-5 border-t border-line p-4">
            {entry.blocks.map((block, index) => (
              <Block key={index} block={block} />
            ))}
          </div>
        ) : null}
      </article>
    );
  };
  return (
    <section aria-labelledby="guia-rapido" className="flex flex-col gap-4">
      <header>
        <h2 id="guia-rapido" className="text-2xl">
          Guia rápido
        </h2>
        <p className="mt-1 text-sm text-fg-secondary">
          Dúvida no meio da sessão? Abra o cartão do assunto ou busque uma palavra. São as regras do
          sistema, iguais para todas as mesas.
        </p>
      </header>
      <label className="relative block max-w-md">
        <span className="sr-only">Buscar no guia</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ex.: tiro na cabeça, aluguel, perna quebrada"
          className="h-11 w-full rounded-md border border-line-strong bg-sunken pr-3 pl-9 text-fg placeholder:text-fg-muted"
        />
      </label>
      {cards.length ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{cards.map(card)}</div>
      ) : (
        <p className="text-sm text-fg-muted">
          Nada no guia com “{query.trim()}”. Tente uma palavra só, ou pergunte ao Tomo na Taverna.
        </p>
      )}
    </section>
  );
}
