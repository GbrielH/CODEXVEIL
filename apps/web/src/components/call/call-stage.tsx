'use client';

import {
  ParticipantTile,
  StartAudio,
  useChat,
  useConnectionState,
  useLocalParticipant,
  useMediaDeviceSelect,
  useTracks,
} from '@livekit/components-react';
import { ConnectionState, RoomEvent, Track } from 'livekit-client';
import {
  ChevronDown,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  MonitorX,
  PhoneOff,
  Send,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useToast } from '@/components/ui/toast';
import { mediaErrorMessage, type CallMediaKind } from '@/lib/call-errors';
import { cx } from '@/lib/cx';

/** Botão da barra da call: ícone + texto sempre visíveis (nada de botão sem rótulo). */
function BarButton({
  label,
  icon,
  onClick,
  pressed,
  tone = 'default',
  disabled,
}: {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  pressed?: boolean;
  tone?: 'default' | 'off' | 'danger';
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={cx(
        'inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors disabled:opacity-50',
        tone === 'danger'
          ? 'border-ember-400/60 bg-ember-500/90 text-white hover:bg-ember-500'
          : tone === 'off'
            ? 'border-line bg-black/50 text-white/80 hover:bg-black/70'
            : 'border-white/15 bg-white/10 text-white hover:bg-white/20',
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

/** Escolha do microfone ou da câmera; lista vazia explica em vez de abrir um menu em branco. */
function DeviceMenu({ kind, label }: { kind: 'audioinput' | 'videoinput'; label: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const { devices, activeDeviceId, setActiveMediaDevice } = useMediaDeviceSelect({
    kind,
    requestPermissions: open,
  });
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !root.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={`Escolher ${label}`}
        title={`Escolher ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-10 items-center rounded-md border border-white/15 bg-white/10 px-2 text-white hover:bg-white/20"
      >
        <ChevronDown className="h-4 w-4" aria-hidden="true" />
      </button>
      {open ? (
        <ul
          id={id}
          role="menu"
          aria-label={`Escolher ${label}`}
          className="absolute bottom-12 left-0 z-30 max-h-64 min-w-64 overflow-y-auto rounded-md border border-line-strong bg-raised p-1 text-sm shadow-lg"
        >
          {devices.length === 0 ? (
            <li role="none" className="px-3 py-2 text-fg-muted">
              Nenhum dispositivo encontrado. Conecte {kind === 'audioinput' ? 'um microfone' : 'uma câmera'} ou
              libere o acesso nas permissões do site.
            </li>
          ) : (
            devices.map((device, index) => (
              <li key={device.deviceId || index} role="none">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={device.deviceId === activeDeviceId}
                  onClick={() => {
                    setOpen(false);
                    void setActiveMediaDevice(device.deviceId).catch((error: unknown) =>
                      toast({
                        tone: 'warning',
                        title: 'Não foi possível trocar o dispositivo',
                        description: mediaErrorMessage(
                          error,
                          kind === 'audioinput' ? 'microfone' : 'camera',
                        ),
                      }),
                    );
                  }}
                  className={cx(
                    'flex w-full rounded px-3 py-2 text-left hover:bg-hover',
                    device.deviceId === activeDeviceId ? 'text-fg-accent' : 'text-fg',
                  )}
                >
                  {device.deviceId === 'default'
                    ? `Padrão do sistema${device.label ? ` (${device.label.replace(/^Default - /, '')})` : ''}`
                    : device.label || `${label[0]!.toUpperCase()}${label.slice(1)} ${index + 1}`}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}

/** Conversa escrita da call (some quando a call acaba, como no LiveKit). */
function CallChat({ onClose }: { onClose: () => void }) {
  const { chatMessages, send, isSending } = useChat();
  const [text, setText] = useState('');
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [chatMessages.length]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const message = text.trim();
    if (!message) return;
    setText('');
    void send(message);
  };
  return (
    <aside
      aria-label="Conversa da call"
      className="absolute top-3 right-3 bottom-20 z-20 flex w-72 flex-col rounded-lg border border-white/15 bg-black/85 text-sm text-white"
    >
      <header className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <h2 className="font-semibold">Conversa</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded px-2 py-1 text-xs text-white/80 hover:bg-white/10"
        >
          Fechar
        </button>
      </header>
      <ol ref={list} className="flex-1 space-y-2 overflow-y-auto px-3 py-2">
        {chatMessages.length === 0 ? (
          <li className="text-white/60">Nenhuma mensagem ainda. O que você escrever aqui todos na call veem.</li>
        ) : (
          chatMessages.map((message) => (
            <li key={`${message.timestamp}-${message.from?.identity ?? ''}`}>
              <span className="font-semibold text-parchment-200">
                {message.from?.name || 'Alguém'}:
              </span>{' '}
              <span className="break-words">{message.message}</span>
            </li>
          ))
        )}
      </ol>
      <form onSubmit={submit} className="flex gap-2 border-t border-white/10 p-2">
        <label className="sr-only" htmlFor="call-chat-texto">
          Mensagem
        </label>
        <input
          id="call-chat-texto"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={1000}
          placeholder="Escreva uma mensagem…"
          className="min-w-0 flex-1 rounded-md border border-white/15 bg-white/10 px-2 py-1.5 text-white placeholder:text-white/50"
        />
        <button
          type="submit"
          disabled={isSending || !text.trim()}
          aria-label="Enviar mensagem"
          className="inline-flex items-center gap-1 rounded-md bg-wine-600 px-2.5 text-white hover:bg-wine-500 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" /> Enviar
        </button>
      </form>
    </aside>
  );
}

const CONNECTION_LABELS: Partial<Record<ConnectionState, string>> = {
  [ConnectionState.Connecting]: 'Conectando à call…',
  [ConnectionState.Reconnecting]: 'Reconectando… a conexão oscilou, aguarde um instante.',
  [ConnectionState.SignalReconnecting]: 'Reconectando… a conexão oscilou, aguarde um instante.',
  [ConnectionState.Disconnected]: 'Desconectado da call.',
};

/**
 * Palco da call em português: vídeos de quem está na call, barra com microfone, câmera,
 * compartilhar tela, conversa e sair, e os avisos de conexão e de erro em linguagem clara.
 */
export function CallStage({
  onLeave,
  noiseReduction,
  onToggleNoiseReduction,
  children,
}: {
  onLeave: () => void;
  noiseReduction: { supported: boolean; enabled: boolean };
  onToggleNoiseReduction: () => void;
  /** Sobreposições extras (duração, aviso de câmera…). */
  children?: ReactNode;
}) {
  const { toast } = useToast();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } =
    useLocalParticipant();
  const connection = useConnectionState();
  const [busy, setBusy] = useState<CallMediaKind | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { updateOnlyOn: [RoomEvent.ActiveSpeakersChanged], onlySubscribed: false },
  );
  // Tela compartilhada primeiro (ocupa mais espaço).
  const ordered = [
    ...tracks.filter((track) => track.source === Track.Source.ScreenShare),
    ...tracks.filter((track) => track.source !== Track.Source.ScreenShare),
  ];
  const sharing = ordered.some((track) => track.source === Track.Source.ScreenShare);

  const toggle = async (kind: CallMediaKind) => {
    setBusy(kind);
    try {
      if (kind === 'microfone') await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
      else if (kind === 'camera') await localParticipant.setCameraEnabled(!isCameraEnabled);
      // Abre o seletor de tela do navegador (janela, aba ou tela inteira).
      else await localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
    } catch (error) {
      toast({
        tone: 'warning',
        title:
          kind === 'tela'
            ? 'Compartilhamento de tela'
            : kind === 'camera'
              ? 'Câmera'
              : 'Microfone',
        description: mediaErrorMessage(error, kind),
      });
    } finally {
      setBusy(null);
    }
  };

  const status = CONNECTION_LABELS[connection];

  return (
    <div data-lk-theme="default" className="relative flex h-full flex-col bg-black">
      {status ? (
        <p
          role="status"
          className="absolute top-14 left-1/2 z-30 -translate-x-1/2 rounded-full bg-black/80 px-4 py-1.5 text-sm text-white"
        >
          {status}
        </p>
      ) : null}
      <div
        className={cx(
          'grid flex-1 gap-2 overflow-y-auto p-2',
          sharing
            ? 'grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]'
            : ordered.length <= 1
              ? 'grid-cols-1'
              : ordered.length <= 4
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-2 lg:grid-cols-3',
        )}
      >
        {ordered.map((track, index) => (
          <ParticipantTile
            key={`${track.participant.identity}-${track.source}`}
            trackRef={track}
            className={cx(
              'min-h-40 overflow-hidden rounded-lg',
              sharing && index === 0 && 'lg:row-span-3',
            )}
          />
        ))}
      </div>
      {chatOpen ? <CallChat onClose={() => setChatOpen(false)} /> : null}
      {children}
      <StartAudio
        label="O navegador pausou o som da call: clique aqui para ouvir"
        className="absolute top-1/2 left-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-md bg-wine-600 px-4 py-2 text-white"
      />
      <div
        role="toolbar"
        aria-label="Controles da call"
        className="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 bg-black/90 px-3 py-2"
      >
        <span className="flex items-center gap-1">
          <BarButton
            label={isMicrophoneEnabled ? 'Microfone ligado' : 'Microfone desligado'}
            pressed={isMicrophoneEnabled}
            tone={isMicrophoneEnabled ? 'default' : 'off'}
            disabled={busy === 'microfone'}
            icon={
              isMicrophoneEnabled ? (
                <Mic className="h-4 w-4" aria-hidden="true" />
              ) : (
                <MicOff className="h-4 w-4" aria-hidden="true" />
              )
            }
            onClick={() => void toggle('microfone')}
          />
          <DeviceMenu kind="audioinput" label="microfone" />
        </span>
        <span className="flex items-center gap-1">
          <BarButton
            label={isCameraEnabled ? 'Câmera ligada' : 'Câmera desligada'}
            pressed={isCameraEnabled}
            tone={isCameraEnabled ? 'default' : 'off'}
            disabled={busy === 'camera'}
            icon={
              isCameraEnabled ? (
                <Video className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VideoOff className="h-4 w-4" aria-hidden="true" />
              )
            }
            onClick={() => void toggle('camera')}
          />
          <DeviceMenu kind="videoinput" label="câmera" />
        </span>
        <BarButton
          label={isScreenShareEnabled ? 'Parar de compartilhar' : 'Compartilhar tela'}
          pressed={isScreenShareEnabled}
          disabled={busy === 'tela'}
          icon={
            isScreenShareEnabled ? (
              <MonitorX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <MonitorUp className="h-4 w-4" aria-hidden="true" />
            )
          }
          onClick={() => void toggle('tela')}
        />
        {noiseReduction.supported ? (
          <BarButton
            label={noiseReduction.enabled ? 'Reduzir ruído: ligado' : 'Reduzir ruído: desligado'}
            pressed={noiseReduction.enabled}
            tone={noiseReduction.enabled ? 'default' : 'off'}
            icon={
              noiseReduction.enabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )
            }
            onClick={onToggleNoiseReduction}
          />
        ) : null}
        <BarButton
          label="Conversa"
          pressed={chatOpen}
          icon={<MessageSquare className="h-4 w-4" aria-hidden="true" />}
          onClick={() => setChatOpen((value) => !value)}
        />
        <BarButton
          label="Sair da call"
          tone="danger"
          icon={<PhoneOff className="h-4 w-4" aria-hidden="true" />}
          onClick={onLeave}
        />
      </div>
    </div>
  );
}
