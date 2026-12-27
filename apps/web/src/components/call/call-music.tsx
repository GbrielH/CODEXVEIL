'use client';

import {
  controlCampaignMusic,
  listCallMusicPending,
  listCallParticipants,
  type CampaignMusic,
} from '@codexveil/database';
import { useLocalParticipant, useParticipants } from '@livekit/components-react';
import { ChevronDown, Music, Pause, Play, RefreshCw, Square } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SpotifyConnectLink } from '@/components/call/spotify-connect';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  disconnectMusic,
  loadMusicState,
  musicNotice,
  syncMyMusic,
  type MusicState,
  type MusicStatus,
} from '@/lib/table-music';
import { useRealtimeRefresh } from '@/lib/use-realtime';

/** Só para o mestre: quem, dos que estão na call agora, ainda não conectou o Spotify. */
function PendingConnections({ roomId }: { roomId: string }) {
  const present = useParticipants()
    .map((participant) => participant.identity)
    .sort()
    .join('|');
  const me = useLocalParticipant().localParticipant.identity;
  const [names, setNames] = useState<string[] | null>(null);
  useEffect(() => {
    let active = true;
    const client = getSupabaseBrowserClient();
    const live = new Set(present.split('|'));
    Promise.all([listCallMusicPending(client, roomId), listCallParticipants(client, roomId)])
      .then(([pending, people]) => {
        if (!active) return;
        const missing = new Set(pending);
        setNames(
          people
            .filter(
              (person) =>
                person.userId !== me && live.has(person.userId) && missing.has(person.userId),
            )
            .map((person) => person.displayName),
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [me, present, roomId]);
  if (!names || present.split('|').length < 2) return null;
  return (
    <p className="text-xs break-words text-fg-secondary">
      {names.length ? (
        <>
          <strong className="text-fg">Falta conectar o Spotify:</strong> {names.join(', ')}.
        </>
      ) : (
        'Todos os outros na call já conectaram o Spotify.'
      )}
    </p>
  );
}

/**
 * Música da mesa, na Call. O banco diz qual faixa e em que ponto; cada pessoa conectada toca na
 * própria conta do Spotify, então o som sai do aparelho dela e não passa pela Call (nem pela
 * transcrição). Sem Spotify, a pessoa só vê o nome da música e segue na mesa.
 */
export function CallMusic({ roomId, returnTo }: { roomId: string; returnTo: string }) {
  const { toast } = useToast();
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [state, setState] = useState<Extract<MusicState, { ligado: true }> | null>(null);
  const [status, setStatus] = useState<MusicStatus>('nao_conectado');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Tocando na conta desta pessoa por causa da mesa: só então faz sentido mandar parar. */
  const sounding = useRef(false);

  useEffect(() => {
    let active = true;
    void getSupabaseBrowserClient()
      .from('call_rooms')
      .select('campaign_id')
      .eq('id', roomId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setCampaignId(data?.campaign_id ?? null);
      });
    return () => {
      active = false;
    };
  }, [roomId]);

  const load = useCallback(async () => {
    if (!campaignId) return;
    try {
      const next = await loadMusicState(campaignId);
      if (!next.ligado) return setState(null);
      setState(next);
      setStatus((current) =>
        !next.conectado ? 'nao_conectado' : current === 'nao_conectado' ? next.status : current,
      );
    } catch {
      // Sem rede: a próxima mudança tenta de novo. A mesa segue.
    }
  }, [campaignId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useRealtimeRefresh(
    `musica:${campaignId ?? 'nenhuma'}`,
    [{ table: 'campaign_music', filter: `campaign_id=eq.${campaignId ?? ''}` }],
    () => void load(),
    Boolean(campaignId),
  );

  const music: CampaignMusic | null = state?.musica ?? null;
  const connected = state?.conectado ?? false;
  const moment = music ? `${music.runId}:${music.state}` : null;
  const playing = music?.state === 'tocando';

  // Entrou, conectou, ou o mestre tocou/pausou/parou: a conta desta pessoa acompanha.
  const sync = useCallback(
    async (stop = false) => {
      if (!campaignId) return;
      setBusy(true);
      try {
        const result = await syncMyMusic(campaignId, stop);
        if (!stop) setStatus(result.status);
        sounding.current = !stop && result.status === 'ok' && result.musica?.state === 'tocando';
      } catch {
        if (!stop) setStatus('ocupado');
      } finally {
        setBusy(false);
      }
    },
    [campaignId],
  );
  useEffect(() => {
    if (!connected) return;
    // Nada tocando e nada que tenha vindo da mesa: não mexe no que a pessoa ouve por conta própria.
    if (!playing && !sounding.current) return;
    const timer = window.setTimeout(() => void sync(!playing), 0);
    return () => window.clearTimeout(timer);
  }, [connected, moment, playing, sync]);

  // A faixa acabou: relê (vira silêncio) antes de o Spotify emendar outra.
  const left = playing ? music.durationMs - music.positionMs : null;
  useEffect(() => {
    if (left === null) return;
    const timer = window.setTimeout(() => void load(), Math.max(500, left + 300));
    return () => window.clearTimeout(timer);
  }, [left, moment, load]);

  // Saiu da Call ou fechou a página: a música da mesa para na conta dela.
  useEffect(() => {
    if (!campaignId) return;
    const silence = () => {
      if (!sounding.current) return;
      sounding.current = false;
      void syncMyMusic(campaignId, true).catch(() => undefined);
    };
    window.addEventListener('pagehide', silence);
    return () => {
      window.removeEventListener('pagehide', silence);
      silence();
    };
  }, [campaignId]);

  if (!campaignId || !state) return null;

  const control = async (action: 'pausar' | 'retomar' | 'parar') => {
    try {
      await controlCampaignMusic(getSupabaseBrowserClient(), campaignId, action);
      await load();
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'A música não mudou',
        description: failureMessage(cause, 'Tente novamente.'),
      });
    }
  };
  const disconnect = async () => {
    try {
      if (sounding.current) await sync(true);
      await disconnectMusic();
      setStatus('nao_conectado');
      await load();
      toast({ tone: 'success', title: 'Spotify desconectado. A conexão foi apagada daqui.' });
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'Não foi possível desconectar',
        description: failureMessage(cause, 'Tente novamente.'),
      });
    }
  };
  const connect = (
    <div className="flex flex-col gap-1">
      <SpotifyConnectLink returnTo={returnTo}>
        {status === 'reconectar' ? 'Conectar de novo' : 'Conectar Spotify Premium'}
      </SpotifyConnectLink>
      <span className="text-xs text-fg-muted">
        Você sai da call por um instante e volta para a entrada da sala.
      </span>
    </div>
  );

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className="fixed bottom-20 left-3 z-[84] inline-flex max-w-[16rem] items-center gap-2 rounded-full border border-line bg-raised/95 px-3 py-2 text-sm text-fg shadow-lg backdrop-blur hover:bg-hover lg:bottom-4"
      >
        <Music className="h-4 w-4 shrink-0 text-fg-brand" aria-hidden="true" />
        <span className="truncate">{music ? music.title : 'Música da mesa'}</span>
        {status === 'ok' ? null : (
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
            title={musicNotice[status]}
          />
        )}
      </button>
    );

  return (
    <aside
      aria-label="Música da mesa"
      className="fixed bottom-20 left-3 z-[84] flex max-h-[70dvh] w-[min(20rem,calc(100vw-1.5rem))] flex-col gap-3 overflow-y-auto rounded-lg border border-line-strong bg-raised/95 p-3 text-sm shadow-2xl backdrop-blur lg:bottom-4"
    >
      <div className="flex items-center gap-2">
        <Music className="h-4 w-4 text-fg-brand" aria-hidden="true" />
        <strong className="flex-1">Música da mesa</strong>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Recolher a música"
          className="-m-2 inline-flex h-11 w-11 items-center justify-center rounded text-fg-muted hover:text-fg"
        >
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {music ? (
        <a
          href={`https://open.spotify.com/track/${music.id}`}
          target="_blank"
          rel="noopener"
          className="flex items-center gap-3 rounded-md hover:bg-hover"
        >
          {music.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- capa do próprio Spotify, sem cópia
            <img src={music.coverUrl} alt="" className="h-14 w-14 shrink-0 rounded" />
          ) : null}
          <span className="flex min-w-0 flex-col">
            <strong className="truncate text-fg">{music.title}</strong>
            <span className="truncate text-xs text-fg-secondary">{music.artist}</span>
            <span className="text-xs text-fg-muted">
              {playing ? 'Tocando' : 'Pausada'} · abrir no Spotify
            </span>
          </span>
        </a>
      ) : (
        <p className="text-fg-muted">
          {state.mestre
            ? 'Nada tocando. Use “Tocar” numa caixinha de música do Quadro.'
            : 'Nada tocando agora.'}
        </p>
      )}
      {status === 'ok' ? null : (
        <p role="status" className="text-xs text-amber-300">
          {musicNotice[status]}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {state.mestre && music ? (
          <>
            <Button
              size="sm"
              variant="secondary"
              icon={
                playing ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )
              }
              onClick={() => void control(playing ? 'pausar' : 'retomar')}
            >
              {playing ? 'Pausar para todos' : 'Retomar'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={<Square className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void control('parar')}
            >
              Parar
            </Button>
          </>
        ) : null}
        {!connected || status === 'reconectar' ? connect : null}
        {connected && status !== 'reconectar' && playing ? (
          <Button
            size="sm"
            variant="ghost"
            loading={busy}
            icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void sync()}
          >
            Sincronizar
          </Button>
        ) : null}
      </div>
      {state.mestre ? <PendingConnections roomId={roomId} /> : null}
      <div className="flex flex-col gap-2 border-t border-line pt-2 text-xs text-fg-secondary">
        <p>
          <strong className="text-fg">Sem o Spotify:</strong> no canal de voz do Discord com bot de
          música, escreva <code className="font-mono text-fg">m!p</code> e o nome da música.
        </p>
        {music ? (
          <CopyButton
            value={`m!p https://open.spotify.com/track/${music.id}`}
            label="Copiar para o bot do Discord"
          />
        ) : null}
      </div>
      <p className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-xs text-fg-muted">
        <span>Toca na sua conta do Spotify, fora da call e da transcrição.</span>
        {connected ? (
          <button type="button" onClick={() => void disconnect()} className="min-h-11 underline">
            Desconectar
          </button>
        ) : null}
      </p>
    </aside>
  );
}
