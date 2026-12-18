import type { Metadata } from 'next';
import { PartyRoom } from '@/components/party/party-room';
import { requireSessionUser } from '@/lib/auth';
import { partyPath } from '@/lib/routes';

export const metadata: Metadata = { title: 'Modo Festa' };

/** Sala do Modo Festa: o estado vem das funções do banco (só participantes leem). */
export default async function PartyRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  await requireSessionUser(partyPath(roomId));
  return <PartyRoom roomId={roomId} />;
}
