import { updateSessionMap, type SessionMap, type SessionMapPatch } from '@codexveil/database';
import { useRef, useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';

interface Pending {
  mapId: string;
  patch: SessionMapPatch;
  /** Leituras começadas antes deste número ainda não trazem a mudança. */
  stamp: number;
}

/**
 * Mudanças do mestre no mapa (névoa, clima): aparecem no toque e são gravadas em fila, juntando o que
 * acumular. Uma leitura antiga que chegue no meio não desfaz o que já foi pintado.
 */
export function useMapEdits() {
  const toast = useToast();
  const clock = useRef(0);
  const queue = useRef(new Map<string, SessionMapPatch>());
  const running = useRef(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const save = async (reload: () => void) => {
    if (running.current) return;
    running.current = true;
    try {
      while (queue.current.size) {
        const [mapId, patch] = [...queue.current][0]!;
        queue.current.delete(mapId);
        await updateSessionMap(getSupabase(), mapId, patch);
      }
      const stamp = ++clock.current;
      setPending((current) => current && { ...current, stamp });
    } catch (cause) {
      queue.current.clear();
      setPending(null);
      toast({ tone: 'danger', title: 'O mapa não foi salvo', description: failureMessage(cause) });
    } finally {
      running.current = false;
      reload();
    }
  };

  return {
    /** Marca o começo de uma leitura do banco. */
    stamp: () => clock.current,
    /** O mapa lido com as mudanças que ele ainda não traz. */
    apply: (map: SessionMap, readAt: number): SessionMap =>
      pending?.mapId === map.id && readAt < pending.stamp ? { ...map, ...pending.patch } : map,
    edit: (map: SessionMap, readAt: number, patch: SessionMapPatch, reload: () => void) => {
      const stamp = ++clock.current;
      setPending((current) => ({
        mapId: map.id,
        patch:
          current?.mapId === map.id && readAt < current.stamp
            ? { ...current.patch, ...patch }
            : patch,
        stamp,
      }));
      queue.current.set(map.id, { ...queue.current.get(map.id), ...patch });
      void save(reload);
    },
  };
}
