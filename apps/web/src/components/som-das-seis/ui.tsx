'use client';

import { cardLabel, type SdsCard } from '@codexveil/rpg-systems/som-das-seis';
import { SDS_CONSENT_NOTICE, SDS_CREDIT } from '@codexveil/rpg-systems/som-das-seis';
import { Alert } from '@/components/ui/alert';

/** 1d6 no navegador (para o que não vai ao mural da mesa: criação, geradores da Juíza). */
export function rollD6(): number {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return 1 + (buffer[0]! % 6);
}

/** Dinheiro em centavos como no livro ($150, $0,25). */
export const formatMoney = (cents: number) =>
  `${cents < 0 ? '−' : ''}$${(Math.abs(cents) / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;

export function rollN(sides: number): number {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return 1 + (buffer[0]! % sides);
}

/** Quadradinhos da ficha (0–5), clicáveis quando `onChange` existe. */
export function Pips({
  value,
  max = 5,
  label,
  onChange,
  disabledAbove,
}: {
  value: number;
  max?: number;
  label: string;
  onChange?: (value: number) => void;
  /** Bloqueia valores acima deste (ex.: máximo 2 no 1º nível). */
  disabledAbove?: number;
}) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      {Array.from({ length: max }, (_, index) => {
        const filled = index < value;
        const target = filled && index === value - 1 ? index : index + 1;
        const blocked = disabledAbove !== undefined && index + 1 > disabledAbove && !filled;
        return (
          <button
            key={index}
            type="button"
            disabled={!onChange || blocked}
            onClick={() => onChange?.(target)}
            aria-label={`${label}: ${index + 1}`}
            aria-pressed={filled}
            className={`h-5 w-5 rounded-[3px] border transition-colors ${
              filled
                ? 'border-[#e9a35a] bg-[#a34e1f] shadow-[inset_0_0_0_2px_rgba(0,0,0,0.25)]'
                : 'border-line-strong bg-sunken'
            } ${blocked ? 'opacity-30' : ''} disabled:cursor-default`}
          />
        );
      })}
    </div>
  );
}

/** Tambor do revólver: uma câmara por bala da arma (6 no revólver), preenchidas as carregadas. */
export function RevolverDrum({
  loaded,
  capacity,
  size = 64,
  spinKey,
}: {
  loaded: number;
  capacity: number;
  size?: number;
  /** Muda a cada tiro/recarga para girar o tambor. */
  spinKey?: number;
}) {
  const chambers = Math.max(1, Math.min(capacity, 12));
  const radius = 34;
  return (
    <svg
      key={spinKey}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={`${loaded} de ${capacity} balas`}
      className="sds-drum-spin shrink-0"
    >
      <circle cx="50" cy="50" r="48" fill="#3b2a1a" stroke="#c99a5b" strokeWidth="3" />
      <circle cx="50" cy="50" r="9" fill="#1a120b" stroke="#c99a5b" strokeWidth="2" />
      {Array.from({ length: chambers }, (_, index) => {
        const angle = (index / chambers) * Math.PI * 2 - Math.PI / 2;
        const x = 50 + Math.cos(angle) * radius;
        const y = 50 + Math.sin(angle) * radius;
        const full = index < loaded;
        return (
          <g key={index}>
            <circle
              cx={x}
              cy={y}
              r={chambers > 6 ? 7 : 10}
              fill="#0d0905"
              stroke="#7a5a35"
              strokeWidth="2"
            />
            {full ? (
              <circle
                cx={x}
                cy={y}
                r={chambers > 6 ? 5 : 7}
                fill="#d9a54a"
                stroke="#8a5a1a"
                strokeWidth="1.5"
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

/** Carta de baralho (virada para cima ou para baixo). */
export function PlayingCard({
  card,
  hidden,
  small,
  selected,
  onClick,
}: {
  card: SdsCard | null;
  hidden?: boolean;
  small?: boolean;
  selected?: boolean;
  onClick?: () => void;
}) {
  const red = card && (card.suit === 'copas' || card.suit === 'ouros');
  const size = small ? 'h-16 w-11 text-sm' : 'h-24 w-16 text-lg';
  const body =
    !card || hidden ? (
      <span
        className={`flex ${size} items-center justify-center rounded-md border-2 border-[#c99a5b] bg-[repeating-linear-gradient(45deg,#6e2f0e_0_6px,#8a3d12_6px_12px)] text-[#f6dfb2]`}
        aria-label="Carta virada"
      >
        ✦
      </span>
    ) : (
      <span
        className={`flex ${size} flex-col items-center justify-center rounded-md border-2 bg-[#fbf3e4] font-serif font-bold ${
          red ? 'text-[#a3241f]' : 'text-[#1d140c]'
        } ${selected ? 'border-[#e9a35a] ring-2 ring-[#e9a35a]' : 'border-[#c9b7a9]'}`}
      >
        {cardLabel(card)}
      </span>
    );
  return onClick ? (
    <button type="button" onClick={onClick} className="rounded-md">
      {body}
    </button>
  ) : (
    body
  );
}

export function SdsConsentNotice({ compact }: { compact?: boolean }) {
  return (
    <Alert tone="warning" title="Antes de sacar o revólver: combinem a mesa">
      <div className="flex flex-col gap-2 text-sm">
        {(compact ? SDS_CONSENT_NOTICE.slice(1) : SDS_CONSENT_NOTICE).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </Alert>
  );
}

export function SdsCredit() {
  return <p className="text-xs text-fg-subtle">{SDS_CREDIT}</p>;
}

export function HouseRule({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-line-strong px-3 py-2 text-xs text-fg-muted">
      <strong className="text-fg-brand">Regra da casa do Codexveil:</strong> {children}
    </p>
  );
}
