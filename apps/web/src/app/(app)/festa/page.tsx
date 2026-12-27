import { listMyPartyRooms } from '@codexveil/database';
import type { Metadata } from 'next';
import { PartyGuide } from '@/components/party/party-guide';
import { PageHeader } from '@/components/ui/page-header';
import { requireSessionUser } from '@/lib/auth';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { PartyRooms } from './party-rooms';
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
        description="RPG rápido para jogar junto: o mestre narra na tela grande, cada um escreve a ação no próprio celular, todo mundo vota na melhor e um dado de 20 lados decide como ela termina."
      />
      <PartyStart />
      <PartyRooms rooms={rooms} />
      <PartyGuide />
    </div>
  );
}
