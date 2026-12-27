'use client';

import type { PendingItem } from '@codexveil/rpg-systems';
import { ArrowUp } from 'lucide-react';
import { Alert } from '@/components/ui/alert';

/** Rola até a etapa (`id="etapa-…"`) e põe o cursor no primeiro campo dela. */
export function goToStep(step: string) {
  const section = document.getElementById(`etapa-${step}`);
  if (!section) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  section
    .querySelector<HTMLElement>('input, select, textarea, button')
    ?.focus({ preventScroll: true });
}

/** O que falta para criar o personagem: cada linha é um botão que leva até a etapa. */
export function PendingList({ title, items }: { title: string; items: readonly PendingItem[] }) {
  if (items.length === 0) return null;
  return (
    <Alert tone="warning" title={title}>
      <p>Toque no que falta para ir direto até lá.</p>
      <ul className="mt-2 flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.text}>
            <button
              type="button"
              onClick={() => goToStep(item.step)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-fg underline decoration-dotted underline-offset-4 hover:bg-hover"
            >
              <ArrowUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              {item.text}
            </button>
          </li>
        ))}
      </ul>
    </Alert>
  );
}
