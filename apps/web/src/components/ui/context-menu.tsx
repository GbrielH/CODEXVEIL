'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@/lib/cx';
import type { MenuItem } from './menu';

interface OpenMenu {
  x: number;
  y: number;
  title?: string;
  items: MenuItem[];
}

/**
 * Menu do botão direito: `open(event, items)` no `onContextMenu` abre a lista no ponto do clique
 * (dentro da tela). Fecha com Esc, clique fora, rolagem ou ao escolher; setas navegam. Devolve o
 * elemento do menu para renderizar uma vez no componente.
 */
export function useContextMenu(): [
  (event: MouseEvent, items: MenuItem[], title?: string) => void,
  ReactNode,
] {
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const list = useRef<HTMLUListElement>(null);

  const open = useCallback((event: MouseEvent, items: MenuItem[], title?: string) => {
    if (!items.length) return;
    event.preventDefault();
    event.stopPropagation();
    const width = 240;
    const height = 48 * items.length + (title ? 32 : 8);
    setMenu({
      x: Math.max(8, Math.min(event.clientX, window.innerWidth - width - 8)),
      y: Math.max(8, Math.min(event.clientY, window.innerHeight - height - 8)),
      items,
      ...(title ? { title } : {}),
    });
  }, []);

  useEffect(() => {
    if (!menu) return;
    list.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    const close = (event: Event) => {
      if (event.type === 'keydown') {
        const key = (event as KeyboardEvent).key;
        if (key === 'Escape') setMenu(null);
        if (key === 'ArrowDown' || key === 'ArrowUp') {
          event.preventDefault();
          const buttons = [
            ...(list.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []),
          ];
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
          const next = key === 'ArrowDown' ? index + 1 : index - 1;
          buttons[(next + buttons.length) % buttons.length]?.focus();
        }
        return;
      }
      if (!list.current?.contains(event.target as Node)) setMenu(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [menu]);

  const element =
    menu && typeof document !== 'undefined'
      ? createPortal(
          <ul
            ref={list}
            role="menu"
            aria-label={menu.title ?? 'Ações'}
            style={{ left: menu.x, top: menu.y }}
            className="fixed z-[80] min-w-56 rounded-md border border-line-strong bg-raised p-1 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.85)]"
            onContextMenu={(event) => event.preventDefault()}
          >
            {menu.title ? (
              <li role="none" className="truncate px-3 py-1.5 text-xs text-fg-muted">
                {menu.title}
              </li>
            ) : null}
            {menu.items.map((item) => (
              <li key={item.label} role="none">
                <button
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    setMenu(null);
                    item.onSelect();
                  }}
                  className={cx(
                    'flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-hover focus-visible:bg-hover focus-visible:outline-none disabled:opacity-50',
                    item.tone === 'danger' ? 'text-ember-300' : 'text-fg',
                  )}
                >
                  {item.icon}
                  {item.label}
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )
      : null;

  return [open, element];
}
