'use client';

import { ChevronDown } from 'lucide-react';
import { useCallback, useId, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cx } from '@/lib/cx';

const storageKey = (characterId: string) => `codexveil:cp-recolhidos:${characterId}`;
const CHANGE = 'codexveil:cp-recolhidos';

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(CHANGE, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(CHANGE, callback);
  };
}

/**
 * Cards recolhidos da ficha, lembrados por personagem neste navegador. No servidor tudo começa
 * aberto (sem diferença na hidratação); o estado salvo entra logo depois.
 */
export function useCollapsed(characterId: string) {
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
  const closed = useMemo(() => {
    try {
      return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      return {};
    }
  }, [raw]);
  const setClosed = useCallback(
    (section: string, value: boolean) => {
      try {
        window.localStorage.setItem(key, JSON.stringify({ ...closed, [section]: value }));
        window.dispatchEvent(new Event(CHANGE));
      } catch {
        // Sem armazenamento (modo privado): o card só não lembra o estado.
      }
    },
    [closed, key],
  );
  return [closed, setClosed] as const;
}

/**
 * Card que recolhe com um clique. Recolhido, mostra o título, se está completo e um resumo. Card
 * com algo obrigatório faltando fica aberto (`incomplete`), para a pendência não sumir da vista.
 */
export function CollapsibleCard({
  title,
  description,
  preview,
  incomplete = false,
  closed,
  onToggle,
  children,
}: {
  title: string;
  description?: ReactNode;
  /** Resumo de uma linha mostrado com o card recolhido. */
  preview?: string;
  incomplete?: boolean;
  closed: boolean;
  onToggle: (closed: boolean) => void;
  children: ReactNode;
}) {
  const bodyId = useId();
  const open = incomplete || !closed;
  return (
    <Card>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        disabled={incomplete}
        onClick={() => onToggle(open)}
        className="flex w-full items-start gap-3 text-left disabled:cursor-default"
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
        {incomplete ? null : (
          <span className="flex shrink-0 items-center gap-1 text-xs text-fg-muted">
            {open ? 'Recolher' : 'Abrir'}
            <ChevronDown
              className={cx('h-4 w-4 transition-transform', open && 'rotate-180')}
              aria-hidden="true"
            />
          </span>
        )}
      </button>
      {open ? (
        <div id={bodyId} className="mt-4">
          {children}
        </div>
      ) : null}
    </Card>
  );
}
