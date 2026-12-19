'use client';

import { partyStatusLabels } from '@codexveil/domain';
import { deletePartyRoom, type PartyRoomSummary } from '@codexveil/database';
import { PartyPopper, Trash2 } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/use-confirm';
import { failureMessage } from '@/lib/client-errors';
import { partyPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

/** Salas da pessoa; o mestre apaga as já encerradas. */
export function PartyRooms({ rooms }: { rooms: PartyRoomSummary[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirm, confirmDialog] = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);

  const remove = async (room: PartyRoomSummary) => {
    const ok = await confirm({
      title: `Apagar “${room.title || 'Modo Festa'}”?`,
      description: 'A sala, o ranking e o histórico somem para todos os participantes.',
      confirmLabel: 'Apagar',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy(room.id);
    try {
      await deletePartyRoom(getSupabaseBrowserClient(), room.id);
      toast({ tone: 'success', title: 'Sala apagada' });
      router.refresh();
    } catch (cause) {
      toast({ tone: 'danger', title: failureMessage(cause, 'Não deu para apagar a sala.') });
    } finally {
      setBusy(null);
    }
  };

  if (!rooms.length) return null;
  return (
    <Card>
      {confirmDialog}
      <CardHeader
        icon={<PartyPopper className="h-5 w-5" aria-hidden="true" />}
        title="Suas salas"
        description="Salas que você criou ou em que entrou. O mestre apaga as encerradas."
      />
      <ul className="flex flex-col divide-y divide-line">
        {rooms.map((room) => (
          <li key={room.id} className="flex items-center gap-2">
            <Link
              href={partyPath(room.id) as Route}
              className="flex flex-1 items-center justify-between gap-3 py-2 text-sm hover:text-fg-accent"
            >
              <span>
                {room.title || 'Modo Festa'}
                <span className="ml-2 text-xs text-fg-muted">
                  {room.isGm ? 'Mestre' : 'Jogador'} · {partyStatusLabels[room.status]}
                </span>
              </span>
              <span className="font-mono text-xs text-fg-muted">{room.code}</span>
            </Link>
            {room.isGm && room.status === 'fim' ? (
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Apagar a sala ${room.title || room.code}`}
                loading={busy === room.id}
                disabled={busy !== null}
                icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                onClick={() => void remove(room)}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  );
}
