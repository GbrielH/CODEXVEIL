'use client';

import { ChevronLeft } from 'lucide-react';
import type { MotionPreference } from '@codexveil/validation';
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { MOTION_STORAGE_KEY } from '@/lib/motion';
import { SIDEBAR_COOKIE } from '@/lib/sidebar';

/**
 * O menu lateral fica do jeito que a pessoa deixou. A escolha vai num cookie para o servidor já
 * mandar a página na largura certa (sem abrir larga e encolher depois).
 */
const InitialCollapsed = createContext(false);
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readCollapsed(): boolean {
  const saved = new RegExp(`(?:^|; )${SIDEBAR_COOKIE}=(\\w+)`).exec(document.cookie)?.[1];
  if (saved) return saved === 'collapsed';
  // Quem encolheu o menu antes do cookie existir.
  try {
    return localStorage.getItem(SIDEBAR_COOKIE) === 'collapsed';
  } catch {
    return false;
  }
}

function setCollapsed(collapsed: boolean) {
  document.cookie = `${SIDEBAR_COOKIE}=${collapsed ? 'collapsed' : 'expanded'}; path=/; max-age=31536000; samesite=lax`;
  for (const listener of listeners) listener();
}

function useCollapsed(): boolean {
  const initial = useContext(InitialCollapsed);
  return useSyncExternalStore(subscribe, readCollapsed, () => initial);
}

/**
 * Moldura das áreas autenticadas. `data-collapsed` encolhe o menu lateral para só ícones (os
 * filhos reagem com as variantes `group-data-[collapsed=true]/shell:`).
 */
export function ShellFrame({
  initialCollapsed,
  ...props
}: {
  initialCollapsed: boolean;
  motion: MotionPreference;
  children: ReactNode;
}) {
  return (
    <InitialCollapsed value={initialCollapsed}>
      <Frame {...props} />
    </InitialCollapsed>
  );
}

function Frame({ motion, children }: { motion: MotionPreference; children: ReactNode }) {
  const collapsed = useCollapsed();
  // Janelas soltas no <body> (Taverna) encostam no menu pela largura dele.
  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-width', collapsed ? '4.25rem' : '16rem');
  }, [collapsed]);
  // Efeitos soltos no <body> (subida de nível, momentos, abertura) leem a preferência no <html>;
  // o navegador guarda uma cópia para a abertura respeitá-la antes de carregar o perfil.
  useEffect(() => {
    document.documentElement.dataset.motion = motion;
    try {
      localStorage.setItem(MOTION_STORAGE_KEY, motion);
    } catch {
      // Sem armazenamento: vale só nesta página.
    }
  }, [motion]);
  return (
    <div
      data-motion={motion}
      data-collapsed={collapsed}
      className="group/shell min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:transition-[grid-template-columns] lg:duration-200 lg:ease-out lg:data-[collapsed=true]:grid-cols-[4.25rem_minmax(0,1fr)]"
    >
      {children}
    </div>
  );
}

/** Alça redonda na borda do menu lateral: encolhe para só ícones e abre de novo. */
export function SidebarToggle() {
  const collapsed = useCollapsed();
  const label = collapsed ? 'Abrir o menu' : 'Encolher o menu';
  return (
    <button
      type="button"
      onClick={() => setCollapsed(!collapsed)}
      aria-label={label}
      aria-expanded={!collapsed}
      title={label}
      className="absolute top-7 -right-3 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-line-strong bg-raised text-fg-muted shadow-card transition-colors before:absolute before:-inset-2 before:content-[''] hover:border-wine-400 hover:text-fg"
    >
      <ChevronLeft
        className={`h-3.5 w-3.5 transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}
        aria-hidden="true"
      />
    </button>
  );
}
