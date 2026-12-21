'use client';

import { Maximize2, Minimize2 } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { cx } from '@/lib/cx';

/**
 * Tela de narração: o quadro de um lado e o painel do roteiro do outro. Trocar o painel não
 * desmonta o quadro (a visão e a seleção ficam). "Tela cheia" só esconde o resto do site, para a
 * Call e o Tomo continuarem por cima.
 */
export function BoardStage({
  board,
  panel,
  tabs,
}: {
  board: ReactNode;
  /** Conteúdo do painel; `null` = recolhido, o quadro ocupa a largura toda. */
  panel: ReactNode;
  tabs: { label: string; href: string; active: boolean }[];
}) {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    if (!wide) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    // Solta a área do conteúdo (ver `data-quadro` no CSS), senão o `fixed` fica preso nela.
    document.documentElement.dataset.quadro = 'cheio';
    return () => {
      delete document.documentElement.dataset.quadro;
      document.body.style.overflow = overflow;
    };
  }, [wide]);
  return (
    <div
      className={cx(
        'flex flex-col gap-3',
        wide && 'fixed inset-0 z-[70] overflow-y-auto bg-canvas p-3',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <nav className="flex flex-wrap items-center gap-2" aria-label="Painel ao lado do quadro">
          {tabs.map((tab) => (
            <Link
              key={tab.label}
              href={tab.href as Route}
              scroll={false}
              replace
              aria-current={tab.active ? 'page' : undefined}
              className="rounded-full border border-line px-3 py-1 text-sm text-fg-secondary hover:bg-hover aria-[current=page]:border-fg-brand aria-[current=page]:bg-hover aria-[current=page]:text-fg"
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          aria-pressed={wide}
          onClick={() => setWide(!wide)}
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-md border border-line px-2.5 text-sm text-fg hover:bg-hover"
        >
          {wide ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
          {wide ? 'Sair da tela cheia' : 'Tela cheia'}
        </button>
      </div>
      <div
        className={cx(
          'grid items-start gap-4',
          panel !== null &&
            'lg:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_30rem]',
        )}
      >
        <div className="min-w-0">{board}</div>
        {panel ? (
          <aside
            aria-label="Painel da sessão"
            className={cx(
              'min-w-0 lg:sticky lg:overflow-y-auto lg:overscroll-contain',
              wide
                ? 'lg:top-0 lg:max-h-[calc(100dvh-5rem)]'
                : 'lg:top-4 lg:max-h-[calc(100dvh-2rem)]',
            )}
          >
            {panel}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
