'use client';

import { CP_BODY_REGIONS, type CpBodyRegion } from '@codexveil/rpg-systems/cyberpunk-red';
import { cx } from '@/lib/cx';

/** Onde cada região fica na silhueta (coordenadas do viewBox 200 × 360). */
const SPOTS: Record<CpBodyRegion, { x: number; y: number }> = {
  neural: { x: 100, y: 22 },
  eyes: { x: 100, y: 44 },
  ears: { x: 126, y: 46 },
  internal: { x: 100, y: 128 },
  skin: { x: 72, y: 104 },
  arms: { x: 160, y: 150 },
  legs: { x: 118, y: 282 },
  fashion: { x: 40, y: 182 },
  borg: { x: 100, y: 196 },
};

/**
 * Silhueta própria do Codexveil (formas simples, traço neon): cada região com cromo acende e mostra
 * quantas peças tem; tocar abre a lista ao lado.
 */
export function BodyMap({
  counts,
  selected,
  onSelect,
}: {
  counts: Record<CpBodyRegion, number>;
  selected: CpBodyRegion | null;
  onSelect: (region: CpBodyRegion) => void;
}) {
  return (
    <svg
      viewBox="0 0 200 360"
      className="mx-auto h-auto w-full max-w-72"
      role="group"
      aria-label="Mapa do corpo com os implantes"
    >
      <defs>
        <filter id="cp-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        className="text-fg-muted/60"
      >
        <ellipse cx="100" cy="38" rx="24" ry="28" />
        <path d="M88 64 L88 76 L112 76 L112 64" />
        <path d="M58 86 Q100 70 142 86 L136 196 Q100 208 64 196 Z" />
        <path d="M58 88 L36 170 L42 210 M142 88 L164 170 L158 210" />
        <path d="M70 198 L66 344 M96 204 L94 344 M104 204 L106 344 M130 198 L134 344" />
        <path d="M82 120 L118 120 M86 150 L114 150" strokeDasharray="4 5" />
      </g>
      {CP_BODY_REGIONS.map((region) => {
        const spot = SPOTS[region.id];
        const count = counts[region.id];
        const active = selected === region.id;
        return (
          <g
            key={region.id}
            role="button"
            tabIndex={0}
            aria-pressed={active}
            aria-label={`${region.label}: ${count ? `${count} implante${count === 1 ? '' : 's'}` : 'nenhum implante'}`}
            onClick={() => onSelect(region.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelect(region.id);
              }
            }}
            className={cx(
              'cursor-pointer outline-none',
              count ? 'text-fg-accent' : 'text-fg-muted/50',
              active && 'text-fg-brand',
            )}
          >
            <circle
              cx={spot.x}
              cy={spot.y}
              r={count ? 11 : 8}
              fill="currentColor"
              fillOpacity={count ? 0.22 : 0.06}
              stroke="currentColor"
              strokeWidth={active ? 3 : 1.5}
              filter={count ? 'url(#cp-glow)' : undefined}
            />
            {count ? (
              <text
                x={spot.x}
                y={spot.y + 4}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="currentColor"
              >
                {count}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
