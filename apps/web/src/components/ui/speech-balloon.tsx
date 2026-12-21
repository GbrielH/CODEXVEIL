import type { SpeechColor } from '@codexveil/domain';
import { MessageCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

/** Fundo do balão e cor do rabo (as mesmas cores das notas do quadro). */
const BALLOON: Record<SpeechColor, { box: string; tail: string }> = {
  amber: { box: 'bg-amber-300', tail: 'text-amber-300' },
  violet: { box: 'bg-arcane-300', tail: 'text-arcane-300' },
  sky: { box: 'bg-silver-100', tail: 'text-silver-100' },
  emerald: { box: 'bg-verdigris-300', tail: 'text-verdigris-300' },
  rose: { box: 'bg-wine-200', tail: 'text-wine-200' },
  slate: { box: 'bg-parchment-200', tail: 'text-parchment-200' },
};

export const speechColorLabels: Record<SpeechColor, string> = {
  amber: 'Âmbar',
  violet: 'Violeta',
  sky: 'Prata',
  emerald: 'Verde',
  rose: 'Vinho claro',
  slate: 'Pergaminho',
};

/**
 * Balão de fala de história em quadrinhos: cantos bem redondos, contorno e rabo apontando para
 * quem fala. `fill` ocupa a altura do bloco (quadro), com o rabo para fora dele.
 */
export function SpeechBalloon({
  speaker,
  portrait,
  color,
  children,
  fill = false,
  className,
}: {
  speaker: ReactNode;
  /** Foto de quem fala, no lugar do ícone de balão. */
  portrait?: ReactNode;
  color: SpeechColor;
  children: ReactNode;
  fill?: boolean;
  className?: string;
}) {
  const style = BALLOON[color];
  return (
    <figure
      className={cx('relative m-0 text-ink-900', fill ? 'h-full w-full' : 'mb-5 w-full', className)}
    >
      <div
        className={cx(
          'rounded-[1.75rem] border-2 border-ink-900 px-5 py-3 shadow-lg',
          style.box,
          fill && 'flex h-full w-full flex-col overflow-hidden',
        )}
      >
        <figcaption className="mb-1 flex shrink-0 items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
          {portrait ?? <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          {speaker}
        </figcaption>
        {children}
      </div>
      <svg
        viewBox="0 0 40 24"
        className={cx('absolute left-8 h-6 w-10', fill ? 'top-full -mt-0.5' : 'top-full -mt-0.5')}
        aria-hidden="true"
      >
        <path d="M4 0 L2 22 L30 0 Z" fill="currentColor" className={style.tail} />
        <path
          d="M4 1 L2 22 L30 1"
          fill="none"
          stroke="#14101f"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </figure>
  );
}
