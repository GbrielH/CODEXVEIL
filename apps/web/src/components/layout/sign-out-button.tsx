'use client';

import { LogOut } from 'lucide-react';
import { useTransition } from 'react';
import { routes } from '@/lib/routes';
import { signOutEverywhere } from '@/lib/sign-out';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

/** Sair da conta de qualquer página (aba Jogo, ficha, painel); ver `lib/sign-out.ts`. */
export function SignOutButton({ compact = false }: { compact?: boolean }) {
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
        compact
          ? 'flex h-11 w-11 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-60'
          : 'flex h-9 items-center gap-2 rounded-md px-2 text-sm text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-60'
      }
      aria-label={compact ? 'Sair da conta' : undefined}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      {compact ? null : 'Sair'}
    </button>
  );
}
