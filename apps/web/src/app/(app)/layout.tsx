import { getProfile } from '@codexveil/database';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { ActiveCallProvider } from '@/components/call/active-call';
import { BookUpdater } from '@/components/books/book-updater';
import { AppShell } from '@/components/layout/app-shell';
import { requireSessionUser } from '@/lib/auth';
import { assistantEnabled } from '@/lib/env';
import { SIDEBAR_COOKIE } from '@/lib/sidebar';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Conteúdo por usuário: nunca pré-renderizado nem compartilhado entre requisições. */
export const dynamic = 'force-dynamic';

/** Áreas autenticadas. O proxy já redireciona visitantes; aqui validamos de novo no servidor. */
export default async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const user = await requireSessionUser('/painel');
  const supabase = await createSupabaseServerClient();
  const [profile, jar] = await Promise.all([getProfile(supabase, user.id), cookies()]);

  return (
    <AppShell
      displayName={profile?.displayName ?? 'Aventureiro'}
      avatarIcon={profile?.preferences.avatar ?? null}
      assistant={assistantEnabled()}
      motion={profile?.preferences.motion ?? 'system'}
      sidebarCollapsed={jar.get(SIDEBAR_COOKIE)?.value === 'collapsed'}
    >
      <ActiveCallProvider>
        <BookUpdater userId={user.id} />
        {children}
      </ActiveCallProvider>
    </AppShell>
  );
}
