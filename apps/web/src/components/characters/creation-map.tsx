'use client';

import type { PendingItem } from '@codexveil/rpg-systems';
import { Check } from 'lucide-react';
import { cx } from '@/lib/cx';
import { goToStep } from './pending-list';

/**
 * Passos da criação numa página só (Triangle Agency e Ordem 2): a ordem, o que já está pronto e um
 * atalho para cada passo, no mesmo formato numerado de O Som das Seis.
 */
export function CreationMap({
  steps,
  pending,
}: {
  /** `ids`: as etapas (`etapa-…`) que esse passo resolve; a primeira é para onde o botão leva. */
  steps: readonly { label: string; ids: readonly string[] }[];
  pending: readonly PendingItem[];
}) {
  return (
    <nav aria-label="Passos da criação">
      <ol className="flex flex-wrap gap-2">
        {steps.map((step, index) => {
          const done = !pending.some((item) => step.ids.includes(item.step));
          return (
            <li key={step.label}>
              <button
                type="button"
                onClick={() => goToStep(step.ids[0]!)}
                className={cx(
                  'flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm hover:bg-hover',
                  done
                    ? 'border-verdigris-300/50 text-verdigris-300'
                    : 'border-line text-fg-secondary',
                )}
              >
                {done ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
                {index + 1}. {step.label}
                <span className="sr-only">{done ? ' (pronto)' : ' (falta preencher)'}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
