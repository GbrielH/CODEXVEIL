'use client';

import { LogOut } from 'lucide-react';
import { useTransition } from 'react';
import { routes } from '@/lib/routes';
import { signOutEverywhere } from '@/lib/sign-out';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

/** Sair da conta de qualquer página (aba Jogo, ficha, painel); ver `lib/sign-out.ts`. */
export function SignOutButton({
  compact = false,
  sidebar = false,
}: {
  compact?: boolean;
  /** No menu lateral: o ícone alinha com os outros e o nome apaga quando o menu encolhe. */
  sidebar?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await signOutEverywhere(
            getSupabaseBrowserClient(),
            (path) => window.location.assign(path),
            routes.home,
          );
        })
      }
      className={
        sidebar
          ? 'flex h-9 items-center gap-3 overflow-hidden rounded-md px-3.5 text-sm text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-60'
          : compact
            ? 'flex h-11 w-11 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-60'
            : 'flex h-9 items-center gap-2 rounded-md px-2 text-sm text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-60'
      }
      aria-label={compact || sidebar ? 'Sair da conta' : undefined}
      title={sidebar ? 'Sair da conta' : undefined}
    >
      <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
      {sidebar ? (
        <span className="transition-opacity duration-150 group-data-[collapsed=true]/shell:opacity-0 whitespace-nowrap">
          Sair da conta
        </span>
      ) : compact ? null : (
        'Sair'
      )}
    </button>
  );
}
