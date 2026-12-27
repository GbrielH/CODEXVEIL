import type { AvatarIcon } from '@codexveil/validation';
import { SignOutButton } from './sign-out-button';
import {
  BookOpen,
  Dices,
  LayoutDashboard,
  PartyPopper,
  ScrollText,
  Swords,
  Users,
  Video,
} from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Emblem } from '@/components/brand/emblem';
import { EmberField } from '@/components/brand/ember-field';
import { Avatar } from '@/components/ui/avatar';
import { callsEnabled } from '@/lib/env';
import { routes } from '@/lib/routes';
import { TavernCard, TavernHost } from '@/components/tavern/tavern';
import { BottomNavMore } from './bottom-nav-more';
import { CallInviteListener } from './call-invite-listener';
import { NavLink } from './nav-link';
import { NavigationProgress } from './navigation-progress';
import { ShellFrame, SidebarToggle } from './shell-frame';

interface NavItem {
  href: Route;
  label: string;
  icon: ReactNode;
}

const navItems: NavItem[] = [
  {
    href: routes.dashboard,
    label: 'Painel',
    icon: <LayoutDashboard className="h-5 w-5" aria-hidden="true" />,
  },
  {
    href: routes.campaigns,
    label: 'Campanhas',
    icon: <ScrollText className="h-5 w-5" aria-hidden="true" />,
  },
  {
    href: routes.characters,
    label: 'Personagens',
    icon: <Swords className="h-5 w-5" aria-hidden="true" />,
  },
  {
    href: routes.call,
    label: 'Call',
    icon: <Video className="h-5 w-5" aria-hidden="true" />,
  },
  {
    href: routes.party,
    label: 'Modo Festa',
    icon: <PartyPopper className="h-5 w-5" aria-hidden="true" />,
  },
  {
    href: routes.friends,
    label: 'Amigos',
    icon: <Users className="h-5 w-5" aria-hidden="true" />,
  },
  {
    href: routes.books,
    label: 'Meus livros',
    icon: <BookOpen className="h-5 w-5" aria-hidden="true" />,
  },
  {
    href: routes.myDice,
    label: 'Meus dados',
    icon: <Dices className="h-5 w-5" aria-hidden="true" />,
  },
];

import type { MotionPreference } from '@codexveil/validation';

interface AppShellProps {
  displayName: string;
  /** Retrato escolhido no perfil. */
  avatarIcon?: AvatarIcon | null;
  /** Mostra o card do assistente de IA (só com a chave configurada no servidor). */
  assistant?: boolean;
  motion: MotionPreference;
  /** Menu lateral encolhido (cookie da pessoa). */
  sidebarCollapsed?: boolean;
  children: ReactNode;
}

/**
 * Estrutura das áreas autenticadas: barra lateral no desktop e navegação inferior no
 * celular (alvos de toque de 56 px), com o conteúdo principal ao centro.
 */
export function AppShell({
  displayName,
  avatarIcon = null,
  assistant: _assistant = false,
  motion,
  sidebarCollapsed = false,
  children,
}: AppShellProps) {
  // Call ainda em teste: some do menu enquanto a chave estiver desligada.
  const items = callsEnabled() ? navItems : navItems.filter((item) => item.href !== routes.call);
  return (
    <ShellFrame motion={motion} initialCollapsed={sidebarCollapsed}>
      <EmberField />
      <NavigationProgress />
      {/*
        Encolhido, o menu mostra só os ícones, que não saem do lugar: a largura fechada (4,25rem) é
        o dobro da distância deles até a borda. Os nomes apagam e o vão corta o que sobrar.
      */}
      <aside className="sticky top-0 z-20 hidden h-dvh border-r border-line bg-raised/80 backdrop-blur lg:block">
        <SidebarToggle />
        <div className="flex h-full flex-col overflow-hidden">
          <Link
            href={routes.dashboard}
            aria-label="Codexveil — painel"
            className="flex h-20 shrink-0 items-center gap-2.5 px-5"
          >
            <Emblem className="h-7 w-7" />
            <span className="transition-opacity duration-150 group-data-[collapsed=true]/shell:opacity-0 font-display text-base font-semibold tracking-[0.18em] text-fg-accent uppercase">
              Codexveil
            </span>
          </Link>
          <nav
            aria-label="Navegação principal"
            className="flex min-h-0 flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto px-3 [scrollbar-width:none]"
          >
            {items.map((item) => (
              <NavLink key={item.href} {...item} variant="sidebar" />
            ))}
          </nav>
          <div className="flex shrink-0 flex-col gap-2 px-3 pt-2 pb-3">
            <TavernCard />
            {/* O cartão do usuário abre o perfil (o menu não tem mais o item "Perfil"). */}
            <Link
              href={routes.profile}
              title={`Abrir o perfil de ${displayName}`}
              className="flex h-14 items-center gap-3 overflow-hidden rounded-xl border border-line bg-card/70 px-[5px] hover:border-line-strong hover:text-fg-accent"
            >
              <span className="relative shrink-0">
                <Avatar name={displayName} size="sm" icon={avatarIcon} />
                <span
                  className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-verdigris-400"
                  aria-hidden="true"
                />
              </span>
              <span className="transition-opacity duration-150 group-data-[collapsed=true]/shell:opacity-0 min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-fg">{displayName}</span>
                <span className="block truncate text-[11px] text-verdigris-300/90">
                  Online · abrir o perfil
                </span>
              </span>
            </Link>
            <SignOutButton sidebar />
          </div>
        </div>
      </aside>

      <TavernHost />
      {callsEnabled() ? <CallInviteListener /> : null}
      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur lg:hidden">
          <Link
            href={routes.dashboard}
            className="flex items-center gap-2"
            aria-label="Codexveil — painel"
          >
            <Emblem className="h-7 w-7" />
            <span className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-fg-accent">
              Codexveil
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <TavernCard compact />
            <Link href={routes.profile} aria-label="Abrir o perfil" className="rounded-full">
              <Avatar name={displayName} size="sm" icon={avatarIcon} />
            </Link>
            <SignOutButton compact />
          </div>
        </header>

        <main
          id="conteudo"
          className="animate-fade-up w-full min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12 2xl:px-14"
        >
          {children}
        </main>

        <nav
          aria-label="Navegação principal"
          className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-raised/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        >
          {items.slice(0, 4).map((item) => (
            <NavLink key={item.href} {...item} variant="bottom" />
          ))}
          <BottomNavMore items={items.slice(4)} />
        </nav>
      </div>
    </ShellFrame>
  );
}
