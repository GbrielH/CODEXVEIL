'use client';

import { Ellipsis } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '@/lib/cx';

/** "Mais" da barra de baixo no celular: abre os destinos que não cabem na largura da tela. */
export function BottomNavMore({
  items,
}: {
  items: { href: Route; label: string; icon: ReactNode }[];
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const active = items.some((item) => isActive(item.href));

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="flex min-w-0 flex-1">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="mais-destinos"
        onClick={() => setOpen((current) => !current)}
        className={cx(
          'flex min-h-14 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
          active || open ? 'text-fg-accent' : 'text-fg-muted hover:text-fg',
        )}
      >
        <span
          className={cx(
            'rounded-full px-4 py-1 transition-colors',
            active && 'bg-wine-700 text-parchment-50',
          )}
        >
          <Ellipsis className="h-5 w-5" aria-hidden="true" />
        </span>
        Mais
      </button>
      {open ? (
        <ul
          id="mais-destinos"
          className="absolute right-2 bottom-full mb-2 w-56 rounded-xl border border-line-strong bg-raised p-1.5 shadow-2xl"
        >
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive(item.href) ? 'page' : undefined}
                onClick={() => setOpen(false)}
                className={cx(
                  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium hover:bg-card',
                  isActive(item.href) ? 'text-fg-accent' : 'text-fg',
                )}
              >
                {item.icon}
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
