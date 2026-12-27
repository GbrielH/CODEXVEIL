import { useEffect, useEffectEvent, useSyncExternalStore } from 'react';
import { ConnectionMonitor, isNetworkFailure } from './connection-monitor';

const PROBE_TIMEOUT_MS = 8_000;

/** Sem resposta em 8 s conta como sem conexão (sinal fraco deixa o pedido pendurado). */
async function probe(): Promise<void> {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (!url) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '' },
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export const connection = new ConnectionMonitor(probe);

/** `fetch` do cliente Supabase: igual ao normal, mas conta ao monitor se a rede respondeu. */
export const trackedFetch: typeof fetch = async (input, init) => {
  try {
    const response = await fetch(input, init);
    connection.succeeded();
    return response;
  } catch (error) {
    if (isNetworkFailure(error)) void connection.check();
    throw error;
  }
};

export const useOffline = () => useSyncExternalStore(connection.watch, connection.isOffline);

/** Refaz algo quando a conexão volta. */
export function useOnReconnect(handler: () => void) {
  const handle = useEffectEvent(handler);
  useEffect(() => connection.onReturn(() => handle()), []);
}
