'use client';

import '@livekit/components-styles';
import {
  endCallPresence,
  heartbeatCallPresence,
  leaveCallRoom,
  listCallParticipants,
  saveTranscriptSegment,
  startCallPresence,
} from '@codexveil/database';
import { formatCallDuration } from '@codexveil/domain';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useLocalParticipant,
  useParticipants,
  useTracks,
} from '@livekit/components-react';
import { DisconnectReason, LocalAudioTrack, MediaDeviceFailure, Track } from 'livekit-client';
import { Mic, MicOff, PhoneOff } from 'lucide-react';
import Link from 'next/link';
import type { Route } from 'next';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { CallMusic } from '@/components/call/call-music';
import type { CallMediaChoice } from '@/components/call/call-preview';
import { CallStage } from '@/components/call/call-stage';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { createBrowserTranscription } from '@/lib/browser-transcription';
import { callErrorMessage, mediaErrorMessage } from '@/lib/call-errors';
import { failureMessage } from '@/lib/client-errors';
import { RnnoiseProcessor, supportsRnnoise } from '@/lib/rnnoise-processor';
import { callPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import { VoiceEffectProcessor, type VoiceEffectId } from '@/lib/voice-effects';

/** Call em andamento: continua conectada enquanto a pessoa navega pelo app. */
export interface ActiveCall {
  roomId: string;
  slug: string;
  title: string;
  token: string;
  url: string;
  transcriptionEnabled: boolean;
  /** Criou a sala: é quem aprova a sala de espera. */
  isOwner: boolean;
  media: CallMediaChoice;
}

interface ActiveCallValue {
  call: ActiveCall | null;
  connected: boolean;
  connectedAt: Date | null;
  /** Entra (ou troca de sala). */
  join: (call: ActiveCall) => void;
  /** Sai de verdade (registra a saída). */
  leave: () => Promise<void>;
  /** Onde a página da call desenha o vídeo (sem ela, aparece a barrinha flutuante). */
  setStage: (element: HTMLElement | null) => void;
  transcription: {
    supported: boolean;
    paused: boolean;
    setPaused: (paused: boolean) => void;
    problem: string | null;
  };
  /** Áudio do próprio microfone: redução de ruído e efeito de voz (o efeito é só do mestre). */
  audio: {
    noiseReduction: boolean;
    setNoiseReduction: (enabled: boolean) => void;
    voiceEffect: VoiceEffectId;
    setVoiceEffect: (effect: VoiceEffectId) => void;
    /** `ok`: microfone ligado; `off`: desligado pela pessoa; `blocked`: navegador bloqueou; `none`: ainda sem microfone. */
    micState: MicState;
    micMessage: string | null;
    /** Prévia do efeito: deixa o microfone mudo na call enquanto o mestre se ouve. */
    setPreviewing: (previewing: boolean) => void;
  };
  /** Contas conectadas agora no LiveKit (atualiza na hora em que alguém entra ou sai). */
  liveIdentities: string[];
}

export type MicState = 'ok' | 'off' | 'blocked' | 'none';

const ActiveCallContext = createContext<ActiveCallValue | null>(null);

export function useActiveCall(): ActiveCallValue | null {
  return useContext(ActiveCallContext);
}

const noSubscribe = () => () => undefined;

/**
 * Processamento do próprio microfone, num lugar só (o LiveKit aceita um processador por faixa):
 * efeito de voz do mestre (com a redução de ruído dentro dele) ou só a redução de ruído (RNNoise;
 * sem suporte no navegador, o filtro embutido do WebRTC, reabrindo o microfone).
 */
function AudioProcessingBridge({
  noiseReduction,
  voiceEffect,
  previewing,
  onMicState,
  onError,
}: {
  noiseReduction: boolean;
  voiceEffect: VoiceEffectId;
  previewing: boolean;
  onMicState: (state: MicState, message: string | null) => void;
  onError: (message: string) => void;
}) {
  const { localParticipant, microphoneTrack, isMicrophoneEnabled, lastMicrophoneError } =
    useLocalParticipant();
  const track = microphoneTrack?.audioTrack;
  const ready = track instanceof LocalAudioTrack;
  const applied = useRef('');

  useEffect(() => {
    if (lastMicrophoneError)
      onMicState('blocked', mediaErrorMessage(lastMicrophoneError, 'microfone'));
    else if (ready && isMicrophoneEnabled) onMicState('ok', null);
    else if (ready) onMicState('off', null);
    else onMicState('none', null);
  }, [ready, isMicrophoneEnabled, lastMicrophoneError, onMicState]);

  useEffect(() => {
    if (!ready) return;
    const key = `${track.mediaStreamTrack?.id ?? ''}|${noiseReduction}|${voiceEffect}`;
    if (applied.current === key) return;
    const first = applied.current === '';
    applied.current = key;
    void (async () => {
      if (voiceEffect !== 'normal') {
        await track.setProcessor(new VoiceEffectProcessor(voiceEffect, noiseReduction));
        return;
      }
      if (noiseReduction && supportsRnnoise()) {
        try {
          await track.setProcessor(new RnnoiseProcessor());
          return;
        } catch {
          await track.stopProcessor().catch(() => undefined);
        }
      } else {
        await track.stopProcessor().catch(() => undefined);
      }
      // Filtro embutido: só reabre o microfone quando a escolha mudou (evita um corte à toa).
      if (!first || !noiseReduction)
        await track.restartTrack({
          deviceId: track.mediaStreamTrack.getSettings().deviceId,
          echoCancellation: true,
          noiseSuppression: noiseReduction,
          autoGainControl: true,
        });
    })().catch(() =>
      onError(
        voiceEffect !== 'normal'
          ? 'Não foi possível aplicar o efeito de voz neste navegador. A voz segue normal.'
          : 'O navegador não conseguiu alterar a redução de ruído deste microfone.',
      ),
    );
  }, [ready, track, noiseReduction, voiceEffect, onError]);

  // Prévia do efeito: o microfone fica mudo na call e volta como estava depois.
  const before = useRef<boolean | null>(null);
  useEffect(() => {
    if (previewing && before.current === null) {
      before.current = isMicrophoneEnabled;
      if (isMicrophoneEnabled)
        void localParticipant.setMicrophoneEnabled(false).catch(() => undefined);
    } else if (!previewing && before.current !== null) {
      const restore = before.current;
      before.current = null;
      if (restore) void localParticipant.setMicrophoneEnabled(true).catch(() => undefined);
    }
  }, [previewing, isMicrophoneEnabled, localParticipant]);

  return null;
}

/** Quem está conectado agora no LiveKit (identidade = id da conta). */
function LiveRosterBridge({ onChange }: { onChange: (identities: string[]) => void }) {
  const participants = useParticipants();
  const key = participants
    .map((participant) => participant.identity)
    .sort()
    .join('|');
  useEffect(() => {
    onChange(key ? key.split('|') : []);
  }, [key, onChange]);
  return null;
}

function CallLiveStatus({ startedAt }: { startedAt: Date | null }) {
  const [now, setNow] = useState(() => new Date());
  const cameras = useTracks([{ source: Track.Source.Camera, withPlaceholder: false }], {
    onlySubscribed: false,
  }).filter((track) => track.publication && !track.publication.isMuted).length;
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="absolute top-3 left-3 z-20 max-w-[65%] rounded-md bg-black/75 px-3 py-2 text-xs text-white">
      <p className="font-medium">
        {startedAt ? formatCallDuration(startedAt, now) : 'Conectando…'}
      </p>
      <p>
        {cameras} {cameras === 1 ? 'pessoa está' : 'pessoas estão'} com a câmera ligada
      </p>
      <p className="text-white/70">Vídeo gasta mais; desligue a câmera para economizar.</p>
    </div>
  );
}

/** Com a sala de espera, quem criou precisa saber que alguém chegou mesmo fora da página da call. */
function useWaitingCount(roomId: string, enabled: boolean): number {
  const [count, setCount] = useState(0);
  const load = useCallback(() => {
    if (!enabled) return;
    listCallParticipants(getSupabaseBrowserClient(), roomId)
      .then((people) => setCount(people.filter((person) => person.status === 'waiting').length))
      .catch(() => undefined);
  }, [enabled, roomId]);
  useEffect(() => load(), [load]);
  useRealtimeRefresh(
    `call-espera:${roomId}`,
    [{ table: 'call_participants', filter: `room_id=eq.${roomId}` }],
    load,
    enabled,
  );
  return count;
}

/** Barrinha flutuante quando a pessoa está fora da página da call: microfone, voltar e sair. */
function MiniCallBar({ call, onLeave }: { call: ActiveCall; onLeave: () => void }) {
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const waiting = useWaitingCount(call.roomId, call.isOwner);
  return (
    <div className="fixed bottom-4 left-1/2 z-[85] flex w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-raised/95 py-1.5 pr-1.5 pl-4 text-sm shadow-lg backdrop-blur">
      {waiting > 0 ? (
        <Link
          href={callPath(call.slug) as Route}
          role="status"
          className="absolute bottom-full left-1/2 mb-2 inline-flex min-h-11 w-max -translate-x-1/2 items-center rounded-full border border-amber-400/60 bg-raised px-4 font-medium text-amber-300 shadow-lg"
        >
          {waiting === 1 ? '1 pessoa quer entrar: ver' : `${waiting} pessoas querem entrar: ver`}
        </Link>
      ) : null}
      <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-verdigris-400" />
      <span className="max-w-[12rem] truncate text-fg">Na call: {call.title}</span>
      <Button
        size="icon"
        variant="ghost"
        aria-label={isMicrophoneEnabled ? 'Desligar o microfone' : 'Ligar o microfone'}
        onClick={() => void localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)}
      >
        {isMicrophoneEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
      </Button>
      <Link
        href={callPath(call.slug) as Route}
        className="rounded-full px-3 py-1.5 text-fg-brand hover:bg-hover"
      >
        Voltar à call
      </Link>
      <Button size="icon" variant="danger" aria-label="Sair da call" onClick={onLeave}>
        <PhoneOff className="h-4 w-4" />
      </Button>
    </div>
  );
}

/**
 * Mantém a call (LiveKit), a presença e a transcrição vivas no layout do app: trocar de página
 * não derruba mais a pessoa. Queda de conexão (aba em segundo plano, rede) reconecta sozinha;
 * só sai de verdade quando a pessoa sai (ou é removida).
 */
export function ActiveCallProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [call, setCall] = useState<ActiveCall | null>(null);
  const [connected, setConnected] = useState(false);
  const [connectedAt, setConnectedAt] = useState<Date | null>(null);
  const [stage, setStage] = useState<HTMLElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [noiseReduction, setNoiseReduction] = useState(true);
  const [voiceEffect, setVoiceEffect] = useState<VoiceEffectId>('normal');
  const [previewing, setPreviewing] = useState(false);
  const [mic, setMic] = useState<{ state: MicState; message: string | null }>({
    state: 'none',
    message: null,
  });
  // Como o microfone estava por último: quem se silenciou não volta falando depois de uma queda.
  const micOn = useRef(false);
  const [liveIdentities, setLiveIdentities] = useState<string[]>([]);
  const onMicState = useCallback((state: MicState, message: string | null) => {
    micOn.current = state === 'ok';
    setMic((current) =>
      current.state === state && current.message === message ? current : { state, message },
    );
  }, []);
  const intentional = useRef(false);
  const [provider] = useState(() => createBrowserTranscription());
  const supported = useSyncExternalStore(
    noSubscribe,
    () => provider.supported,
    () => false,
  );

  const join = useCallback((next: ActiveCall) => {
    setCall((current) => {
      if (current && current.roomId !== next.roomId) {
        intentional.current = true;
        void leaveCallRoom(getSupabaseBrowserClient(), current.roomId).catch(() => undefined);
      }
      return next;
    });
    setEnabled(next.transcriptionEnabled);
  }, []);

  const leave = useCallback(async () => {
    const current = call;
    intentional.current = true;
    setCall(null);
    setConnected(false);
    setConnectedAt(null);
    setLiveIdentities([]);
    setVoiceEffect('normal');
    setPreviewing(false);
    if (current)
      await leaveCallRoom(getSupabaseBrowserClient(), current.roomId).catch(() => undefined);
  }, [call]);

  /** Queda inesperada (aba em segundo plano, rede): pede um token novo e entra de novo. */
  const reconnect = useCallback(
    async (current: ActiveCall) => {
      const microphone = micOn.current;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await fetch('/api/call/token', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ roomId: current.roomId }),
          });
          const body = (await response.json()) as { token?: string; url?: string };
          if (body.token && body.url) {
            const { token, url } = body;
            // A câmera não volta sozinha, e o microfone só se estava ligado na hora da queda.
            setCall((now) =>
              now?.roomId === current.roomId
                ? { ...now, token, url, media: { ...now.media, camera: false, microphone } }
                : now,
            );
            return;
          }
        } catch {
          // Sem rede agora: tenta de novo em instantes.
        }
        await new Promise((resolve) => window.setTimeout(resolve, 3_000));
      }
      toast({
        tone: 'danger',
        title: 'A conexão com a call caiu.',
        description: 'Entre de novo pela página da call.',
      });
      await leave();
    },
    [leave, toast],
  );

  // Presença (tempo de call) enquanto conectado.
  useEffect(() => {
    if (!call || !connected) return;
    const roomId = call.roomId;
    let active = true;
    let presenceId: string | null = null;
    let timer: number | null = null;
    void startCallPresence(getSupabaseBrowserClient(), roomId)
      .then((id) => {
        if (!active) {
          void endCallPresence(getSupabaseBrowserClient(), id).catch(() => undefined);
          return;
        }
        presenceId = id;
        timer = window.setInterval(
          () => void heartbeatCallPresence(getSupabaseBrowserClient(), id).catch(() => undefined),
          60_000,
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
      if (timer !== null) window.clearInterval(timer);
      if (presenceId)
        void endCallPresence(getSupabaseBrowserClient(), presenceId).catch(() => undefined);
    };
  }, [call?.roomId, connected]); // eslint-disable-line react-hooks/exhaustive-deps

  // O dono liga ou desliga a gravação da transcrição: todos recebem na hora.
  useRealtimeRefresh(
    `transcricao-ativa:${call?.roomId ?? 'nenhuma'}`,
    [{ table: 'call_rooms', filter: `id=eq.${call?.roomId ?? ''}` }],
    () => {
      if (!call) return;
      void getSupabaseBrowserClient()
        .from('call_rooms')
        .select('transcription_enabled')
        .eq('id', call.roomId)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setEnabled(data.transcription_enabled);
        });
    },
    Boolean(call),
  );

  // Transcreve a própria voz enquanto conectado, com o microfone da call aberto, a gravação ligada e
  // sem pausa (em qualquer página). O navegador escuta por fora da call: sem olhar o microfone dela,
  // quem está mudo teria a fala gravada.
  const roomId = call?.roomId ?? null;
  const speaking = mic.state === 'ok';
  useEffect(() => {
    if (!roomId || !connected || !enabled || !speaking || paused || !provider.supported) return;
    provider.start(
      (speech) => {
        setProblem(null);
        void saveTranscriptSegment(getSupabaseBrowserClient(), roomId, speech).catch(
          (error: unknown) => setProblem(failureMessage(error, 'Um trecho não foi salvo.')),
        );
      },
      (message) => setProblem(message),
    );
    return () => provider.stop();
  }, [roomId, connected, enabled, speaking, paused, provider]);

  const value = useMemo<ActiveCallValue>(
    () => ({
      call,
      connected,
      connectedAt,
      join,
      leave,
      setStage,
      transcription: { supported, paused, setPaused, problem },
      audio: {
        noiseReduction,
        setNoiseReduction,
        voiceEffect,
        setVoiceEffect,
        micState: mic.state,
        micMessage: mic.message,
        setPreviewing,
      },
      liveIdentities,
    }),
    [
      call,
      connected,
      connectedAt,
      join,
      leave,
      supported,
      paused,
      problem,
      noiseReduction,
      voiceEffect,
      mic,
      liveIdentities,
    ],
  );

  const reportNoise = useCallback(
    (message: string) =>
      toast({ tone: 'warning', title: 'Áudio do microfone', description: message }),
    [toast],
  );

  return (
    <ActiveCallContext.Provider value={value}>
      {children}
      {call ? (
        <LiveKitRoom
          key={call.token}
          token={call.token}
          serverUrl={call.url}
          connect
          audio={
            call.media.microphone && call.media.microphoneId
              ? { deviceId: call.media.microphoneId }
              : call.media.microphone
          }
          video={
            call.media.camera && call.media.cameraId
              ? { deviceId: call.media.cameraId }
              : call.media.camera
          }
          style={{ display: 'contents' }}
          onConnected={() => {
            intentional.current = false;
            setConnected(true);
            setConnectedAt((at) => at ?? new Date());
          }}
          onDisconnected={(reason) => {
            setConnected(false);
            if (intentional.current) return;
            const left =
              reason === DisconnectReason.CLIENT_INITIATED ||
              reason === DisconnectReason.ROOM_DELETED ||
              reason === DisconnectReason.PARTICIPANT_REMOVED ||
              reason === DisconnectReason.DUPLICATE_IDENTITY;
            if (left) void leave();
            else void reconnect(call);
          }}
          onError={(error) =>
            toast({
              tone: 'danger',
              title: 'Problema na call',
              description: callErrorMessage(error),
            })
          }
          onMediaDeviceFailure={(failure, kind) => {
            const media =
              kind === 'videoinput' ? 'camera' : kind === 'audioinput' ? 'microfone' : null;
            const name =
              failure === MediaDeviceFailure.PermissionDenied
                ? 'NotAllowedError'
                : failure === MediaDeviceFailure.NotFound
                  ? 'NotFoundError'
                  : failure === MediaDeviceFailure.DeviceInUse
                    ? 'NotReadableError'
                    : '';
            toast({
              tone: 'warning',
              title:
                media === 'camera' ? 'Câmera' : media === 'microfone' ? 'Microfone' : 'Dispositivo',
              description: mediaErrorMessage({ name }, media ?? 'microfone'),
            });
          }}
          options={{
            adaptiveStream: true,
            dynacast: true,
            audioCaptureDefaults: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            publishDefaults: { simulcast: true, red: true, dtx: true },
          }}
        >
          <RoomAudioRenderer />
          <AudioProcessingBridge
            noiseReduction={noiseReduction}
            voiceEffect={voiceEffect}
            previewing={previewing}
            onMicState={onMicState}
            onError={reportNoise}
          />
          <LiveRosterBridge onChange={setLiveIdentities} />
          {connected ? <CallMusic roomId={call.roomId} returnTo={callPath(call.slug)} /> : null}
          {stage ? (
            createPortal(
              <div className="relative h-full">
                <CallStage
                  onLeave={() => void leave()}
                  noiseReduction={{ supported: true, enabled: noiseReduction }}
                  onToggleNoiseReduction={() => setNoiseReduction((value) => !value)}
                >
                  <CallLiveStatus startedAt={connectedAt} />
                </CallStage>
              </div>,
              stage,
            )
          ) : (
            <MiniCallBar call={call} onLeave={() => void leave()} />
          )}
        </LiveKitRoom>
      ) : null}
    </ActiveCallContext.Provider>
  );
}
