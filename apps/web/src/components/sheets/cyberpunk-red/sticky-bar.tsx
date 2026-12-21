'use client';

import {
  CP_STATS,
  cpStatLabels,
  describeCheck,
  type CpStat,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { cx } from '@/lib/cx';
import type { CpSheetApi } from './api';
import type { CpCheckEntry } from './play-tab';

export interface CpBarStat {
  label: string;
  value: string;
  /** Explicação que aparece ao parar o mouse em cima. */
  title: string;
  alert?: boolean;
}

/**
 * O card da ficha acompanhando a rolagem: quando o card grande sai da tela, esta versão baixa
 * ocupa o topo com os mesmos números, os STATs (que continuam rolando dado) e a última rolagem.
 * O invólucro tem altura zero para nada pular; ele cobre só o resto do card grande, nunca as abas.
 */
export function StickySheetBar({
  api,
  name,
  stats,
  feeling,
  glitch,
  checks,
  onRoll,
  watch,
}: {
  api: CpSheetApi;
  name: string;
  stats: readonly CpBarStat[];
  /** "Como você se sente" (jogador) ou a Humanidade (mestre). */
  feeling: { label: string; text: string; alert: boolean };
  glitch: string;
  checks: readonly CpCheckEntry[];
  onRoll: (stat: CpStat) => void;
  /** O card grande: a barra aparece quando ele sai da tela. */
  watch: RefObject<HTMLElement | null>;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const card = watch.current;
    if (!card) return;
    let observer: IntersectionObserver | null = null;
    const observe = () => {
      observer?.disconnect();
      // O topo já é ocupado pelo cabeçalho do site no celular; a barra entra logo abaixo dele.
      const top = parseFloat(getComputedStyle(wrap.current!).top) || 0;
      const height = bar.current?.offsetHeight ?? 0;
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry) setStuck(!entry.isIntersecting && entry.boundingClientRect.top < 0);
        },
        { rootMargin: `-${Math.round(top + height)}px 0px 0px 0px` },
      );
      observer.observe(card);
    };
    // Muda de altura com a largura da tela e com a última rolagem.
    const resize = new ResizeObserver(observe);
    resize.observe(bar.current!);
    return () => {
      resize.disconnect();
      observer?.disconnect();
    };
  }, [watch]);
  const last = checks[0];
  return (
    <div ref={wrap} className="sticky top-14 z-20 -mb-6 h-0 lg:top-0">
      <div
        ref={bar}
        inert={!stuck}
        className={cx(
          'absolute inset-x-0 top-0 rounded-b-lg bg-canvas shadow-[0_14px_30px_-12px_rgb(0_0_0/0.9)] transition-opacity duration-150 motion-reduce:transition-none',
          stuck ? 'opacity-100' : 'pointer-events-none invisible opacity-0',
        )}
      >
        <div
          role="group"
          aria-label={`Resumo de ${name}`}
          className={cx('cp-grid rounded-b-lg border border-t-0 border-line px-3 py-2', glitch)}
        >
          <dl className="flex items-baseline gap-x-4 gap-y-1 overflow-x-auto text-xs whitespace-nowrap [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
            {stats.map((item) => (
              <div
                key={item.label}
                title={item.title}
                className="flex shrink-0 items-baseline gap-1"
              >
                <dt className="text-fg-muted">{item.label}</dt>
                <dd
                  className={cx(
                    'tabular text-sm font-semibold',
                    item.alert ? 'text-fg-brand' : 'text-fg',
                  )}
                >
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-0.5 truncate text-xs" title={feeling.text}>
            <span className="text-fg-muted">{feeling.label}: </span>
            <span className={feeling.alert ? 'text-fg-brand' : 'text-fg-secondary'}>
              {feeling.text}
            </span>
          </p>
          <ul
            className="mt-1.5 flex gap-1 overflow-x-auto [scrollbar-width:none]"
            aria-label="Atributos (STATs): clique para rolar"
          >
            {CP_STATS.map((stat) => (
              <li key={stat} className="min-w-14 flex-1">
                <button
                  type="button"
                  disabled={!api.canPlay || api.busy}
                  title={`${cpStatLabels[stat].hint} Clique para rolar ${cpStatLabels[stat].name} + 1d10.`}
                  aria-label={`Rolar ${cpStatLabels[stat].name}: ${api.derived.stats[stat]}`}
                  onClick={() => onRoll(stat)}
                  className="flex h-9 w-full items-center justify-center gap-1 rounded border border-line bg-sunken px-1 text-xs transition-colors hover:border-line-strong hover:bg-hover disabled:cursor-default disabled:hover:bg-sunken"
                >
                  <span className="truncate text-fg-muted">{cpStatLabels[stat].name}</span>
                  <span className="tabular text-sm font-semibold text-fg">
                    {api.derived.stats[stat]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {last ? (
            <p className="mt-1 truncate text-xs text-fg-secondary" aria-live="polite">
              <span className="text-fg-muted">Última rolagem: </span>
              <strong className="text-fg-accent">
                {last.check.label} {last.check.total}
              </strong>
              {last.check.success === null ? '' : last.check.success ? ' · passou' : ' · falhou'}
              {last.check.critical
                ? last.check.critical === 'sucesso'
                  ? ' · crítico'
                  : ' · falha crítica'
                : ''}
              {last.parts.length ? ` · ${describeCheck(last.check, last.parts)}` : ''}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
