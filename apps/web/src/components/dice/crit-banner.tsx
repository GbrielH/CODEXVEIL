import { createPortal } from 'react-dom';
import { cx } from '@/lib/cx';

/**
 * Crítico ou falha crítica: explosão na tela inteira, sem bloquear cliques. Sai da árvore porque o
 * fundo animado da campanha prende o `fixed`, e a faixa caía no meio da página, fora da vista.
 */
export function CritBanner({ kind }: { kind: 'critical' | 'fumble' }) {
  const critical = kind === 'critical';
  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center overflow-hidden"
    >
      <div
        className={cx(
          'animate-crit-flash absolute inset-0',
          critical
            ? 'bg-[radial-gradient(circle,rgb(251_191_36/0.45),transparent_60%)]'
            : 'bg-[radial-gradient(circle,rgb(239_68_68/0.4),transparent_60%)]',
        )}
      />
      <p
        className={cx(
          'font-display text-6xl tracking-wider uppercase sm:text-8xl',
          critical
            ? 'animate-crit-banner text-amber-300 [text-shadow:0_0_24px_rgb(251_191_36/0.9),0_0_60px_rgb(251_191_36/0.6)]'
            : 'animate-fumble-banner text-ember-400 [text-shadow:0_0_24px_rgb(239_68_68/0.8)]',
        )}
      >
        {critical ? 'Crítico!' : 'Falha crítica'}
      </p>
    </div>,
    document.body,
  );
}
