'use client';

import { LogOut } from 'lucide-react';
import { useTransition } from 'react';
import { signOutAction } from '@/app/(auth)/actions';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

/**
 * Sair da conta. Encerra primeiro a sessão no navegador (derruba as assinaturas em tempo real e as
 * consultas da página) e só então a do servidor, que redireciona: antes, sair pelo painel deixava
 * componentes da página consultando sem sessão e a tela de erro aparecia.
 */
export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const client = getSupabaseBrowserClient();
          void client.removeAllChannels();
          await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
          await signOutAction();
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
