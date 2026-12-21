'use client';

import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Formulário de filtro que age sozinho: um instante depois de digitar (ou ao trocar uma opção) a
 * lista muda sem recarregar a página, com o foco no lugar. Enter não envia nada.
 */
export function InstantFilterForm({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const apply = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (!form.current) return;
      const params = new URLSearchParams();
      for (const [name, value] of new FormData(form.current))
        if (typeof value === 'string' && value.trim()) params.set(name, value.trim());
      const query = params.toString();
      router.replace((query ? `${pathname}?${query}` : pathname) as Route, { scroll: false });
    }, 250);
  };
  return (
    <form
      ref={form}
      role="search"
      className={className}
      onSubmit={(event) => event.preventDefault()}
      onInput={apply}
      onChange={apply}
    >
      {children}
    </form>
  );
}
