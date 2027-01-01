'use client';

import {
  CP_BODY_LAYOUT,
  CP_BODY_REGIONS,
  CP_BODY_SPOTS,
  chromeItemImagePath,
  chromePieceImagePath,
  chromeThumb,
  chromeThumbFor,
  type CpBodyRegion,
  type CpChromeThumb,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { cx } from '@/lib/cx';

/** Imagem de cada categoria de cromo (arte própria do Codexveil, em `public/cyberpunk`). */
export const chromeThumbSrc = (thumb: CpChromeThumb) => `/cyberpunk/cromo-${thumb}.webp`;

/** Imagem da peça instalada: a do item (`public/cyberpunk/cromos`) ou a da categoria. */
export const chromeImageSrc = (
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CyberpunkSheet['cyberware'][number],
) => chromePieceImagePath(sheet, piece) ?? chromeThumbSrc(chromeThumb(sheet, piece));

/** Imagem de um item da loja, antes de instalar. */
export const chromeItemSrc = (key: string, group: string) =>
  chromeItemImagePath(key, group) ?? chromeThumbSrc(chromeThumbFor(key, group));

const W = 1200;
const H = W / CP_BODY_LAYOUT.aspect;
const pct = (value: number) => `${(value * 100).toFixed(2)}%`;

/**
 * Corpo holográfico (arte própria) com um marcador por região: o rótulo na lateral diz quantas
 * peças há ali e é a área de toque; uma linha liga o rótulo ao ponto do corpo. O fundo preto da
 * imagem some no tema escuro com `mix-blend-mode: screen`.
 */
export function BodyMap({
  counts,
  sides = {},
  selected,
  onSelect,
}: {
  counts: Record<CpBodyRegion, { pieces: number; options: number }>;
  /** Quantas de cada lado ("1 dir. · 1 esq."), nas regiões que têm dois lados. */
  sides?: Partial<Record<CpBodyRegion, string>>;
  selected: CpBodyRegion | 'all';
  onSelect: (region: CpBodyRegion) => void;
}) {
  const regions = CP_BODY_REGIONS.filter((region) => region.id !== 'other' || counts.other.pieces);
  return (
    <div
      className="relative mx-auto grid w-full max-w-xl grid-cols-2 gap-2 @lg:block @lg:aspect-[6/5]"
      role="group"
      aria-label="Mapa do corpo com os implantes"
    >
      {/* O corpo falha junto com a mente: as duas cópias coloridas e o ruído só aparecem com a
          classe `cp-strain-N` da ficha (globals.css). */}
      <div
        aria-hidden="true"
        className="cp-doll pointer-events-none relative col-span-2 aspect-[2/3] select-none @lg:absolute @lg:top-0 @lg:h-full"
        style={{ left: pct(CP_BODY_LAYOUT.imageLeft), width: pct(CP_BODY_LAYOUT.imageWidth) }}
      >
        {(['base', 'red', 'cyan'] as const).map((layer) => (
          // eslint-disable-next-line @next/next/no-img-element -- imagem estática, já otimizada
          <img
            key={layer}
            src="/cyberpunk/avatar-corpo.webp"
            alt=""
            draggable={false}
            className={`cp-doll-${layer} absolute inset-0 h-full w-full mix-blend-screen`}
          />
        ))}
        <span className="cp-doll-noise absolute inset-0" />
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="pointer-events-none absolute inset-x-0 top-0 aspect-[6/5] w-full @max-lg:[&_line]:hidden"
        aria-hidden="true"
      >
        {regions.map((region) => {
          const spot = CP_BODY_SPOTS[region.id];
          const count = counts[region.id].pieces;
          const active = selected === region.id;
          const edge =
            spot.side === 'left'
              ? CP_BODY_LAYOUT.imageLeft - 0.005
              : 1 - CP_BODY_LAYOUT.imageLeft + 0.005;
          return (
            <g
              key={region.id}
              className={cx(active ? 'text-fg-brand' : count ? 'text-fg-accent' : 'text-fg-muted')}
              opacity={active || count ? 1 : 0.45}
            >
              {spot.anchors.map((anchor, index) => (
                <g key={index}>
                  <line
                    x1={edge * W}
                    y1={spot.labelY * H}
                    x2={anchor.x * W}
                    y2={anchor.y * H}
                    stroke="currentColor"
                    strokeWidth={active ? 3 : 1.5}
                    strokeDasharray={count ? undefined : '6 8'}
                  />
                  <circle
                    cx={anchor.x * W}
                    cy={anchor.y * H}
                    r={count ? 11 : 7}
                    fill="currentColor"
                    fillOpacity={count ? 0.35 : 0.1}
                    stroke="currentColor"
                    strokeWidth={2}
                  />
                </g>
              ))}
            </g>
          );
        })}
      </svg>
      {regions.map((region) => {
        const spot = CP_BODY_SPOTS[region.id];
        const { pieces: count, options } = counts[region.id];
        const active = selected === region.id;
        return (
          <button
            key={region.id}
            type="button"
            aria-pressed={active}
            aria-label={`${region.label}: ${count ? `${count} ${count === 1 ? 'peça' : 'peças'}${options ? ` com ${options} ${options === 1 ? 'opção' : 'opções'}` : ''}${sides[region.id] ? ` (${sides[region.id]})` : ''}` : 'nada instalado'}`}
            onClick={() => onSelect(region.id)}
            className={cx(
              'flex min-h-11 min-w-0 items-center gap-1 rounded-md border px-1.5 py-1 text-xs transition-colors @lg:absolute @lg:w-[21.2%] @lg:-translate-y-1/2',
              spot.side === 'left' ? 'text-left @lg:flex-row-reverse @lg:text-right' : 'text-left',
              active
                ? 'border-fg-brand bg-hover text-fg'
                : count
                  ? 'border-line-strong bg-raised/80 text-fg hover:bg-hover'
                  : 'border-line bg-raised/60 text-fg-muted hover:text-fg',
            )}
            style={{
              top: pct(spot.labelY),
              ...(spot.side === 'left' ? { left: 0 } : { right: 0 }),
            }}
          >
            <span
              className={cx(
                'tabular grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1 text-xs font-semibold',
                count ? 'bg-sunken text-fg-accent' : 'bg-sunken text-fg-muted',
              )}
            >
              {count || '–'}
            </span>
            <span className="min-w-0 flex-1 leading-tight whitespace-normal [overflow-wrap:anywhere]">
              {region.label}
              {sides[region.id] ? (
                <span className="block text-[0.65rem] text-fg-muted">{sides[region.id]}</span>
              ) : null}
              {options ? (
                <span className="block text-[0.65rem] text-fg-muted">
                  +{options} {options === 1 ? 'opção' : 'opções'}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
