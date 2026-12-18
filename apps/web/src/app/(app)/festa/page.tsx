import { partyStatusLabels } from '@codexveil/domain';
import { listMyPartyRooms } from '@codexveil/database';
import { PartyPopper } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { requireSessionUser } from '@/lib/auth';
import { partyPath, routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { PartyStart } from './party-start';

export const metadata: Metadata = { title: 'Modo Festa' };

/** Modo Festa: criar sala (o criador é o mestre), entrar por código e voltar para as salas. */
export default async function PartyPage() {
  await requireSessionUser(routes.party);
  const supabase = await createSupabaseServerClient();
  const rooms = await listMyPartyRooms(supabase).catch(() => []);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Mesa"
        title="Modo Festa"
        description="RPG rápido para jogar junto: o mestre narra na tela grande, cada um escreve a ação no celular, todo mundo vota na melhor e o d20 decide."
      />
      <PartyStart />
      {rooms.length ? (
        <Card>
          <CardHeader
            icon={<PartyPopper className="h-5 w-5" aria-hidden="true" />}
            title="Suas salas"
            description="Salas que você criou ou em que entrou."
          />
          <ul className="flex flex-col divide-y divide-line">
            {rooms.map((room) => (
              <li key={room.id}>
                <Link
                  href={partyPath(room.id) as Route}
                  className="flex items-center justify-between gap-3 py-2 text-sm hover:text-fg-accent"
                >
                  <span>
                    {room.title || 'Modo Festa'}
                    <span className="ml-2 text-xs text-fg-muted">
                      {room.isGm ? 'Mestre' : 'Jogador'} · {partyStatusLabels[room.status]}
                    </span>
                  </span>
                  <span className="font-mono text-xs text-fg-muted">{room.code}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
