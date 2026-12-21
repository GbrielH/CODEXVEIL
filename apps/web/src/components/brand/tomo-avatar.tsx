import Image from 'next/image';

import { cx } from '@/lib/cx';

/**
 * O rosto pequeno do Tomo dentro dos mesmos anéis do Tomo grande (painel e página inicial):
 * runas por fora num sentido, marcas por dentro no outro. O traço é mais grosso que o do
 * `ArcaneSigil` porque aqui o desenho tem 28 a 56 px. Para com movimento reduzido.
 */
export function TomoAvatar({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cx('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
      data-tomo-avatar
    >
      <svg
        viewBox="-50 -50 100 100"
        className="arcane-sigil arcane-sigil-small pointer-events-none absolute inset-0 h-full w-full overflow-visible text-wine-300"
      >
        <g fill="none" stroke="currentColor" strokeLinecap="round">
          <g className="sigil-spin-slow">
            <circle r="47" strokeWidth="2" />
            {/* Seis runas (losangos) no aro de fora: mostram que ele gira. */}
            {[0, 60, 120, 180, 240, 300].map((angle) => (
              <path
                key={angle}
                d="M0 -50 L3.4 -46 L0 -42 L-3.4 -46 Z"
                fill="currentColor"
                strokeWidth="1"
                transform={`rotate(${angle})`}
              />
            ))}
          </g>
          <g className="sigil-spin-fast" opacity="0.8">
            <circle r="39" strokeWidth="2" strokeDasharray="14 7 3 7" />
          </g>
        </g>
      </svg>
      <Image
        src="/mestre/icone.webp"
        alt=""
        width={size}
        height={size}
        className="relative h-[70%] w-[70%] rounded-full"
      />
    </span>
  );
}
