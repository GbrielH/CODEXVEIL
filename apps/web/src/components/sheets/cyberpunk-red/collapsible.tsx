'use client';

import { ChevronDown } from 'lucide-react';
import { useCallback, useId, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cx } from '@/lib/cx';

const storageKey = (characterId: string) => `codexveil:cp-abertos:${characterId}`;
const CHANGE = 'codexveil:cp-abertos';

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(CHANGE, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(CHANGE, callback);
  };
}

/**
 * Seções que a pessoa abriu, lembradas por personagem neste navegador. Tudo começa fechado (também
 * no servidor, sem diferença na hidratação); o que estava aberto entra logo depois.
 */
export function useOpenSections(characterId: string) {
  const key = storageKey(characterId);
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(key) ?? '{}';
      } catch {
        return '{}';
      }
    },
    () => '{}',
  );
  const opened = useMemo(() => {
    try {
      return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      return {};
    }
  }, [raw]);
  const setOpen = useCallback(
    (section: string, value: boolean) => {
      try {
        window.localStorage.setItem(key, JSON.stringify({ ...opened, [section]: value }));
        window.dispatchEvent(new Event(CHANGE));
      } catch {
        // Sem armazenamento (modo privado): o card só não lembra o estado.
      }
    },
    [opened, key],
  );
  return [opened, setOpen] as const;
}

/**
 * Card que abre com um clique. Fechado, mostra o título, um resumo e o selo "Falta preencher"
 * quando há algo obrigatório em branco (`incomplete`).
 */
export function CollapsibleCard({
  title,
  description,
  preview,
  incomplete = false,
  open,
  onToggle,
  children,
}: {
  title: string;
  description?: ReactNode;
  /** Resumo de uma linha mostrado com o card recolhido. */
  preview?: string;
  incomplete?: boolean;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  const bodyId = useId();
  return (
    <Card>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? bodyId : undefined}
        onClick={() => onToggle(!open)}
        className="flex w-full items-start gap-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-lg leading-tight">{title}</span>
            {incomplete ? <Badge tone="warning">Falta preencher</Badge> : null}
          </span>
          {open && description ? (
            <span className="mt-1 block text-sm text-fg-muted">{description}</span>
          ) : null}
          {!open && preview ? (
            <span className="mt-1 block truncate text-sm text-fg-muted">{preview}</span>
          ) : null}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-xs text-fg-muted">
          {open ? 'Recolher' : 'Abrir'}
          <ChevronDown
            className={cx('h-4 w-4 transition-transform', open && 'rotate-180')}
            aria-hidden="true"
          />
        </span>
      </button>
      {open ? (
        <div id={bodyId} className="mt-4">
          {children}
        </div>
      ) : null}
    </Card>
  );
}

/** Grupo de uma lista que abre na setinha, com a contagem sempre à vista (inventário). */
export function CollapsibleGroup({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  count: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  const bodyId = useId();
  return (
    <section className="rounded-md border border-line">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? bodyId : undefined}
          onClick={() => onToggle(!open)}
          className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left hover:bg-hover"
        >
          <span className="min-w-0 flex-1 text-sm font-medium text-fg">{title}</span>
          <span className="text-xs text-fg-muted">{count}</span>
          <ChevronDown
            className={cx('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')}
            aria-hidden="true"
          />
        </button>
      </h3>
      {open ? (
        <div id={bodyId} className="border-t border-line p-3">
          {children}
        </div>
      ) : null}
    </section>
  );
}
