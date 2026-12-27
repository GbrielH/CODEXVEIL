'use client';

import { CircleHelp } from 'lucide-react';
import { Popover } from 'radix-ui';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

/**
 * Explicação curta de um termo do jogo (DT, CA, SRD…): um "?" ao lado da palavra, que abre no
 * clique, no toque e no teclado. Não use dentro de botão nem de link.
 */
export function TermHint({
  term,
  children,
  className,
}: {
  /** O termo explicado, como aparece na tela. */
  term: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        type="button"
        aria-label={`O que é ${term}?`}
        className={cx(
          'relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full align-middle text-fg-muted hover:text-fg data-[state=open]:text-fg-accent',
          // Alvo de toque de 44 px sem empurrar o texto em volta.
          "before:absolute before:-inset-3 before:content-['']",
          className,
        )}
      >
        <CircleHelp className="h-4 w-4" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={term}
          side="top"
          sideOffset={6}
          collisionPadding={12}
          className="z-[120] w-72 max-w-[calc(100vw-1.5rem)] rounded-lg border border-line-strong bg-raised p-3 text-left text-sm font-normal tracking-normal text-fg-secondary normal-case shadow-overlay outline-none"
        >
          <strong className="block text-fg">{term}</strong>
          <div className="mt-1">{children}</div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
