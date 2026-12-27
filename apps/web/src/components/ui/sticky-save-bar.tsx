import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

/**
 * Barra que mantém o botão de salvar à vista em formulário longo: gruda no pé da janela enquanto o
 * formulário passa e, no celular, fica acima da navegação. Coloque como último filho do `<form>`.
 */
export function StickySaveBar({
  hint,
  children,
  className,
}: {
  /** O que este botão salva, em uma frase. */
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-line-strong bg-raised/95 px-4 py-3 shadow-overlay backdrop-blur lg:bottom-4',
        className,
      )}
    >
      {hint ? <div className="min-w-0 flex-1 basis-48 text-sm text-fg-muted">{hint}</div> : null}
      <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
