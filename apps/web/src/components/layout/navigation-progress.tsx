'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { startsNavigation } from './navigation-click';

/** Troca mais rápida que isso não precisa de aviso. */
const SHOW_AFTER_MS = 150;
/** Navegação que não chegou a acontecer (link cancelado, sem internet): a barra não fica presa. */
const GIVE_UP_AFTER_MS = 20_000;

/**
 * Barra fina no topo enquanto a página do link clicado não chega. Sem ela, quando o esqueleto da
 * tela ainda não foi baixado, a tela antiga fica parada e parece que o clique não funcionou.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = search ? `${pathname}?${search}` : pathname;
  const [waitingFrom, setWaitingFrom] = useState<string | null>(null);
  const current = useRef(here);

  useEffect(() => {
    current.current = here;
  }, [here]);

  useEffect(() => {
    let show = 0;
    let giveUp = 0;
    const onClick = (event: MouseEvent) => {
      if (!startsNavigation(event, window.location.href)) return;
      const from = current.current;
      window.clearTimeout(show);
      window.clearTimeout(giveUp);
      show = window.setTimeout(() => {
        if (current.current === from) setWaitingFrom(from);
      }, SHOW_AFTER_MS);
      giveUp = window.setTimeout(() => setWaitingFrom(null), GIVE_UP_AFTER_MS);
    };
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('click', onClick);
      window.clearTimeout(show);
      window.clearTimeout(giveUp);
    };
  }, []);

  // Chegou a outra página: esquece a espera, senão a barra voltaria ao retornar para esta.
  if (waitingFrom !== null && waitingFrom !== here) setWaitingFrom(null);
  if (waitingFrom !== here) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-[130] h-1 overflow-hidden"
    >
      <span className="sr-only">Abrindo a página…</span>
      <span className="navigation-progress block h-full bg-wine-300" aria-hidden="true" />
    </div>
  );
}
