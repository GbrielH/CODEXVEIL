'use client';

import {
  GUIDE_SECTIONS,
  guideSectionLabels,
  searchGuide,
  type GuideBlock,
  type GuideCard,
  type GuideSection,
  type QuickGuide,
} from '@codexveil/rpg-systems/quick-guide';
import {
  ChevronDown,
  Dices,
  HeartPulse,
  Lightbulb,
  Search,
  Sparkles,
  Swords,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { cx } from '@/lib/cx';

const ICONS: Record<GuideSection, LucideIcon> = {
  testes: Dices,
  combate: Swords,
  recursos: HeartPulse,
  especial: Sparkles,
};

function Block({ block }: { block: GuideBlock }) {
  if (block.type === 'texto') return <p className="text-fg-secondary">{block.text}</p>;
  if (block.type === 'numeros')
    return (
      <div>
        {block.title ? <h4 className="mb-2 text-base">{block.title}</h4> : null}
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {block.items.map((item) => (
            <div
              key={item.label}
              className="flex min-w-0 flex-col-reverse justify-end rounded-md border border-line-strong bg-raised px-3 py-2"
            >
              <dt className="text-xs text-fg-muted">{item.label}</dt>
              <dd className="tabular text-lg font-semibold break-words text-fg-accent">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    );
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
        <h4 className="mb-2 text-base">{block.title}</h4>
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
                        className="min-w-24 px-3 py-2 font-medium text-fg-accent"
                      >
                        {cell}
                      </th>
                    ) : (
                      <td key={index} className="tabular min-w-24 px-3 py-2 text-fg-secondary">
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
      {block.title ? <h4 className="mb-2 text-base">{block.title}</h4> : null}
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

/**
 * Guia do sistema: cartões de consulta das regras, com busca e índice por assunto. Um clique no
 * índice abre o cartão; dá para deixar vários abertos.
 */
export function SystemGuideView({
  guide,
  systemName,
  initial,
}: {
  guide: QuickGuide;
  systemName: string;
  initial?: string | undefined;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(initial ? [initial] : []));
  const cards = searchGuide(guide.cards, query);
  const searching = query.trim() !== '';
  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const jump = (key: string) => {
    setOpen((current) => new Set([...current, key]));
    requestAnimationFrame(() =>
      document.getElementById(`guia-${key}`)?.scrollIntoView({ block: 'start' }),
    );
  };
  const card = (entry: GuideCard) => {
    const Icon = ICONS[entry.section];
    // Um ou dois resultados já abrem: quem buscou quer ler, não clicar de novo.
    const shown = open.has(entry.key) || (searching && cards.length <= 2);
    return (
      <article
        key={entry.key}
        id={`guia-${entry.key}`}
        className={cx(
          'min-w-0 scroll-mt-24 rounded-lg border bg-card shadow-card',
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
    <section aria-labelledby="guia-do-sistema" className="flex flex-col gap-4">
      <header>
        <h2 id="guia-do-sistema" className="text-2xl">
          Guia do sistema: {systemName}
        </h2>
        <p className="mt-1 text-sm text-fg-secondary">
          Dúvida no meio da sessão? Toque no assunto ou busque uma palavra. São as regras do jogo,
          iguais para mestre e jogadores.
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
          placeholder={`Ex.: ${guide.examples}`}
          className="h-11 w-full rounded-md border border-line-strong bg-sunken pr-3 pl-9 text-fg placeholder:text-fg-muted"
        />
      </label>
      {searching ? (
        cards.length ? (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{cards.map(card)}</div>
        ) : (
          <p className="text-sm text-fg-muted">
            Nada no guia com “{query.trim()}”. Tente uma palavra só, ou pergunte ao Tomo na Taverna.
          </p>
        )
      ) : (
        <>
          <nav
            aria-label="Assuntos do guia"
            className="grid grid-cols-1 gap-3 rounded-lg border border-line bg-card p-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {GUIDE_SECTIONS.map((section) => (
              <div key={section} className="min-w-0">
                <p className="eyebrow mb-1">{guideSectionLabels[section]}</p>
                <ul>
                  {guide.cards
                    .filter((entry) => entry.section === section)
                    .map((entry) => (
                      <li key={entry.key}>
                        <button
                          type="button"
                          onClick={() => jump(entry.key)}
                          className="min-h-11 w-full py-1 text-left text-sm text-fg-accent underline-offset-4 hover:underline sm:min-h-8"
                        >
                          {entry.title}
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </nav>
          {GUIDE_SECTIONS.map((section) => (
            <section key={section} aria-label={guideSectionLabels[section]}>
              <h3 className="mb-2 text-lg">{guideSectionLabels[section]}</h3>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {guide.cards.filter((entry) => entry.section === section).map(card)}
              </div>
            </section>
          ))}
        </>
      )}
      <p className="text-xs text-fg-muted">
        Resumo escrito pelo Codexveil, com os números conferidos em: {guide.source}.
      </p>
    </section>
  );
}
