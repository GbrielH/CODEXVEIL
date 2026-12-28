import { SYSTEM_DESCRIPTIONS, listSystems, type SystemId } from '@codexveil/rpg-systems';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { SystemSymbol } from '@/components/brand/symbol-svg';
import { PageHeader } from '@/components/ui/page-header';
import { requireSessionUser } from '@/lib/auth';
import { routes } from '@/lib/routes';

export const metadata: Metadata = { title: 'Guia dos sistemas' };

/** Guia do sistema fora da campanha: para ler as regras antes de criar personagem. */
export default async function SystemGuidesPage() {
  await requireSessionUser(routes.guides);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Regras rápidas"
        title="Guia dos sistemas"
        description="Como funciona um teste, o que dá para fazer no seu turno, como se defender. Escolha o jogo."
      />
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {listSystems().map((system) => (
          <li key={system.id}>
            <Link
              href={`${routes.guides}/${system.id}` as Route}
              className="flex h-full items-center gap-3 rounded-lg border border-line bg-card p-4 hover:border-parchment-400/50"
            >
              <SystemSymbol systemId={system.id} className="h-9 w-9 shrink-0" />
              <span className="min-w-0">
                <span className="block font-display text-lg text-fg-accent">{system.name}</span>
                <span className="block text-sm text-fg-muted">
                  {SYSTEM_DESCRIPTIONS[system.id as SystemId]}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
