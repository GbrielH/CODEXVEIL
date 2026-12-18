'use client';

import { getPartyState, partySecondsLeft, type PartyState } from '@codexveil/database';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

/**
 * Estado da sala do Modo Festa, recarregado a cada mudança (a sala avisa pelo Realtime) e o
 * relógio da fase pelo horário do servidor.
 */
export function useParty(roomId: string) {
  const { toast } = useToast();
  const [snapshot, setSnapshot] = useState<{ state: PartyState; offset: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);
  const state = snapshot?.state ?? null;

  useEffect(() => {
    let active = true;
    getPartyState(getSupabaseBrowserClient(), roomId)
      .then((next) => {
        if (!active) return;
        setSnapshot({ state: next, offset: new Date(next.now).getTime() - Date.now() });
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) setError(failureMessage(cause, 'Não foi possível abrir a sala.'));
      });
    return () => {
      active = false;
    };
  }, [roomId, tick]);
  const status = useRealtimeRefresh(
    `festa:${roomId}`,
    [{ table: 'party_rooms', filter: `id=eq.${roomId}` }],
    reload,
  );
  useEffect(() => {
    if (!state?.room.phaseEndsAt) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [state?.room.phaseEndsAt]);

  const run = async (action: () => Promise<unknown>, success?: string) => {
    if (busy) return false;
    setBusy(true);
    try {
      await action();
      if (success) toast({ tone: 'success', title: success });
      reload();
      return true;
    } catch (cause) {
      toast({ tone: 'danger', title: failureMessage(cause, 'Não deu certo. Tente de novo.') });
      reload();
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    state,
    error,
    busy,
    live: status,
    reload,
    run,
    secondsLeft: state ? partySecondsLeft(state, snapshot?.offset ?? 0, now) : null,
  };
}

export type PartyApi = ReturnType<typeof useParty> & { state: PartyState };
