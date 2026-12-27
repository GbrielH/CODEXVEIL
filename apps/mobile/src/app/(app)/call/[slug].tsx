import {
  endCallPresence,
  findCallRoom,
  heartbeatCallPresence,
  leaveCallRoom,
  listCallParticipants,
  startCallPresence,
} from '@codexveil/database';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { CallMusic } from '@/components/call/call-music';
import { CallStage } from '@/components/call/call-stage';
import { CallTranscript } from '@/components/call/call-transcript';
import { Button } from '@/components/ui/button';
import { AppText, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useAsyncData, useRealtimeRefresh } from '@/lib/hooks';
import { callsEnabled } from '@/lib/livekit';
import { getSupabase, siteUrl } from '@/lib/supabase';
import { colors } from '@/lib/theme';

type Entry =
  | { state: 'loading' }
  | { state: 'waiting' }
  | { state: 'rejoining' }
  | { state: 'ready'; token: string; url: string; microphone: boolean }
  | { state: 'error'; message: string };

const REJOIN_ATTEMPTS = 3;
const REJOIN_WAIT_MS = 3_000;

/** Sala de call no app (também pelo link `codexveil://call/<slug>`). */
export default function CallRoomScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const toast = useToast();
  const [entry, setEntry] = useState<Entry>({ state: 'loading' });
  const [connectedAt, setConnectedAt] = useState<Date | null>(null);
  const [connected, setConnected] = useState(false);
  // O microfone da call agora (a transcrição só escuta com ele aberto) e a última escolha da pessoa.
  const [speaking, setSpeaking] = useState(false);
  const microphone = useRef(true);
  const drops = useRef(0);
  const left = useRef(false);
  const [usageNearLimit, setUsageNearLimit] = useState(false);
  const room = useAsyncData(() => findCallRoom(getSupabase(), slug), `sala:${slug}`);
  const roomId = room.data?.id ?? null;
  const participants = useAsyncData(
    () => (roomId ? listCallParticipants(getSupabase(), roomId) : Promise.resolve([])),
    `participantes:${roomId ?? ''}`,
  );

  const askEntry = useCallback(async (): Promise<Entry> => {
    try {
      const token = (await getSupabase().auth.getSession()).data.session?.access_token;
      const response = await fetch(`${siteUrl}/api/call/token`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ roomId }),
      });
      const body = (await response.json()) as {
        status?: string;
        token?: string;
        url?: string;
        error?: string;
      };
      if (body.token && body.url)
        return {
          state: 'ready',
          token: body.token,
          url: body.url,
          microphone: microphone.current,
        };
      if (body.status === 'waiting') return { state: 'waiting' };
      if (body.status === 'denied')
        return { state: 'error', message: 'Quem criou a sala recusou a sua entrada.' };
      return { state: 'error', message: body.error ?? 'Não foi possível entrar na call.' };
    } catch {
      return { state: 'error', message: 'Sem conexão com o servidor. Tente de novo.' };
    }
  }, [roomId]);
  const requestToken = useCallback(async () => {
    const next = await askEntry();
    if (!left.current) setEntry(next);
  }, [askEntry]);

  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);

  const onMicrophone = useCallback((on: boolean) => {
    microphone.current = on;
    setSpeaking(on);
  }, []);

  /** Queda (rede ruim, app em segundo plano): pede outra entrada e volta com o microfone como estava. */
  const rejoin = async () => {
    if (left.current) return;
    setConnected(false);
    setSpeaking(false);
    drops.current += 1;
    let next: Entry = { state: 'error', message: 'A conexão com a call caiu.' };
    if (drops.current <= REJOIN_ATTEMPTS) {
      setEntry({ state: 'rejoining' });
      for (let attempt = 0; attempt < REJOIN_ATTEMPTS; attempt++) {
        next = await askEntry();
        if (left.current || next.state !== 'error') break;
        await new Promise((resolve) => setTimeout(resolve, REJOIN_WAIT_MS));
      }
    }
    if (!left.current) setEntry(next);
  };

  useEffect(() => {
    if (!roomId) return;
    const timer = setTimeout(() => void requestToken(), 0);
    return () => clearTimeout(timer);
  }, [roomId, requestToken]);

  useRealtimeRefresh(
    `call-app:${roomId ?? ''}`,
    roomId ? [{ table: 'call_participants', filter: `room_id=eq.${roomId}` }] : [],
    () => {
      participants.reload();
      if (entry.state === 'waiting') void requestToken();
    },
  );

  useEffect(() => {
    if (!roomId || !connected) return;
    let active = true;
    let presenceId: string | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    void startCallPresence(getSupabase(), roomId)
      .then((id) => {
        if (!active) {
          void endCallPresence(getSupabase(), id).catch(() => undefined);
          return;
        }
        presenceId = id;
        timer = setInterval(
          () => void heartbeatCallPresence(getSupabase(), id).catch(() => undefined),
          60_000,
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
      if (timer) clearInterval(timer);
      if (presenceId) void endCallPresence(getSupabase(), presenceId).catch(() => undefined);
    };
  }, [connected, roomId]);

  useEffect(() => {
    if (!connected) return;
    const load = async () => {
      const token = (await getSupabase().auth.getSession()).data.session?.access_token;
      if (!token) return;
      const response = await fetch(`${siteUrl}/api/call/usage?roomId=${roomId ?? ''}`, {
        headers: { authorization: `Bearer ${token}` },
      }).catch(() => null);
      if (!response?.ok) return;
      const body = (await response.json()) as { nearLimit?: boolean };
      if (active) setUsageNearLimit(Boolean(body.nearLimit));
    };
    let active = true;
    void load();
    const timer = setInterval(() => void load(), 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [connected, roomId]);

  const leave = async () => {
    if (left.current) return;
    left.current = true;
    if (roomId) await leaveCallRoom(getSupabase(), roomId).catch(() => undefined);
    router.back();
  };

  if (!callsEnabled) return <ErrorState message="A call ainda não está liberada." />;
  if (room.loading) return <LoadingState label="Abrindo a sala…" />;
  if (!room.data) return <ErrorState message="Sala não encontrada." />;
  if (Platform.OS === 'web')
    return <ErrorState message="A call do app só funciona no celular. No navegador, use o site." />;

  if (entry.state === 'ready')
    return (
      <>
        <Stack.Screen options={{ title: room.data.title || 'Call' }} />
        <CallStage
          token={entry.token}
          key={entry.token}
          url={entry.url}
          microphone={entry.microphone}
          participants={participants.data ?? []}
          connectedAt={connectedAt}
          usageNearLimit={usageNearLimit}
          onConnected={() => {
            drops.current = 0;
            setConnected(true);
            setConnectedAt((at) => at ?? new Date());
          }}
          onMicrophone={onMicrophone}
          onDropped={() => void rejoin()}
          onLeave={() => void leave()}
          onError={(message) =>
            toast({ tone: 'danger', title: 'Problema na call', description: message })
          }
        />
        {connected ? <CallMusic roomId={room.data.id} /> : null}
        <CallTranscript roomId={room.data.id} speaking={connected && speaking} />
      </>
    );

  return (
    <Screen title={room.data.title || 'Call'} subtitle={`Código ${room.data.code}`}>
      <Stack.Screen options={{ title: 'Call' }} />
      <Card>
        <AppText>
          {entry.state === 'loading'
            ? 'Entrando…'
            : entry.state === 'rejoining'
              ? 'A conexão caiu. Voltando para a call, com o microfone como estava…'
              : entry.state === 'waiting'
                ? 'Aguardando quem criou a sala aprovar a sua entrada. A tela entra sozinha.'
                : entry.message}
        </AppText>
        {entry.state === 'error' ? (
          <>
            <Button
              label="Tentar de novo"
              onPress={() => {
                drops.current = 0;
                setEntry({ state: 'loading' });
                void requestToken();
              }}
            />
            <Button label="Voltar" variant="secondary" onPress={() => router.back()} />
          </>
        ) : null}
        <AppText variant="small" style={{ color: colors.fgMuted }}>
          {room.data.campaignName ? `${room.data.campaignName} · ` : ''}Criada por{' '}
          {room.data.ownerName}
        </AppText>
      </Card>
    </Screen>
  );
}
