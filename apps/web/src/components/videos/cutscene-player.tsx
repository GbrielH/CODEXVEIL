'use client';

import { controlCutscene } from '@codexveil/database';
import { Clapperboard, Maximize2, Pause, Play, Square, Volume2, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import {
  driftSeek,
  fetchCutscene,
  tablePosition,
  type CutsceneClock,
  type LiveCutscene,
} from '@/lib/cutscene';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';

/**
 * Cutscene da campanha: quando o mestre dá play, o vídeo cobre a tela de todo mundo, na aba em que
 * a pessoa estiver, e acompanha a posição da mesa. Pausar, continuar e encerrar do mestre valem para
 * todos; fechar (Esc ou botão) vale só para quem fechou, que pode reabrir enquanto durar.
 */
export function CutscenePlayer({ campaignId, isGm }: { campaignId: string; isGm: boolean }) {
  const [scene, setScene] = useState<LiveCutscene | null>(null);
  const [clock, setClock] = useState<CutsceneClock | null>(null);
  const [closedRun, setClosedRun] = useState<string | null>(null);
  /** Já acabou nesta tela: não reabre nos segundos até o banco também dar por encerrada. */
  const [endedRun, setEndedRun] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const current = await fetchCutscene(campaignId);
      setClock(current?.clock ?? null);
      // O endereço assinado muda a cada pedido: trocar de `src` recomeçaria o vídeo.
      setScene((previous) =>
        current && previous?.runId === current.cutscene.runId
          ? { ...current.cutscene, url: previous.url }
          : (current?.cutscene ?? null),
      );
    } catch {
      // Sem rede: o próximo aviso do tempo real (ou a volta da conexão) tenta de novo.
    }
  }, [campaignId]);

  useRealtimeRefresh(
    `cutscene:${campaignId}`,
    [{ table: 'campaign_cutscenes', filter: `campaign_id=eq.${campaignId}` }],
    () => void refresh(),
  );

  if (!scene || !clock || endedRun === scene.runId) return null;
  if (closedRun === scene.runId)
    return createPortal(
      <div className="fixed right-4 bottom-4 z-[130] flex items-center gap-2 rounded-full border border-line-strong bg-charcoal-900 py-2 pr-2 pl-4 text-sm text-fg shadow-card">
        <Clapperboard className="h-4 w-4" aria-hidden="true" />A cutscene ainda está passando
        <Button size="sm" onClick={() => setClosedRun(null)}>
          Voltar ao vídeo
        </Button>
      </div>,
      document.body,
    );
  return (
    <CutsceneScreen
      key={scene.runId}
      campaignId={campaignId}
      isGm={isGm}
      scene={scene}
      clock={clock}
      onClose={() => setClosedRun(scene.runId)}
      onEnded={() => setEndedRun(scene.runId)}
      onStuck={() => void refresh()}
    />
  );
}

function CutsceneScreen({
  campaignId,
  isGm,
  scene,
  clock,
  onClose,
  onEnded,
  onStuck,
}: {
  campaignId: string;
  isGm: boolean;
  scene: LiveCutscene;
  clock: CutsceneClock;
  onClose: () => void;
  onEnded: () => void;
  onStuck: () => void;
}) {
  const { toast } = useToast();
  // Com o mapa em tela cheia, só o que está dentro dele aparece: o vídeo entra ali.
  const [host] = useState(() => document.fullscreenElement ?? document.body);
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [starting, setStarting] = useState(true);
  const [busy, setBusy] = useState(false);
  /** Som que a pessoa quer; a aba em segundo plano fica muda para não dobrar o áudio. */
  const wantsMute = useRef(false);

  /** Toca; se o navegador não deixar com som, toca mudo e mostra o aviso de ligar o som. */
  const start = useEffectEvent(async () => {
    const element = video.current;
    if (!element || !element.paused) return;
    try {
      await element.play();
    } catch (error) {
      if (!(error instanceof DOMException) || error.name !== 'NotAllowedError') return;
      element.muted = true;
      setSoundBlocked(true);
      await element.play().catch(() => undefined);
    }
  });

  /** Põe a tela na posição da mesa (chamado a cada meio segundo e a cada comando do mestre). */
  const sync = useEffectEvent(() => {
    const element = video.current;
    if (!element || element.readyState < 1) return;
    const target = tablePosition(clock, performance.now());
    setStarting(clock.state === 'tocando' && target < 0);
    if (scene.duration !== null && target >= scene.duration + 1.5) return onEnded();
    const seek = driftSeek(element.currentTime, target, clock.state === 'pausada');
    if (seek !== null && !element.seeking) element.currentTime = seek;
    if (clock.state === 'pausada' || target < 0) element.pause();
    else if (!element.ended) void start();
  });

  // `loaded` só para sincronizar assim que o vídeo souber a própria duração.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const first = window.setTimeout(sync, 0);
    const timer = window.setInterval(sync, 500);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [clock, loaded]);

  // Tela cheia de verdade quando o navegador deixa (precisa de um clique recente na página); sem
  // isso o vídeo cobre a janela inteira do mesmo jeito.
  const enterFullscreen = () => root.current?.requestFullscreen?.().catch(() => undefined);
  const leave = useEffectEvent(() => onClose());
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = root.current;
    element?.focus();
    if (navigator.userActivation?.isActive) void enterFullscreen();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let entered = false;
    const onFullscreen = () => {
      const now = document.fullscreenElement === element;
      setFullscreen(now);
      // Esc na tela cheia só sai dela no navegador; aqui a pessoa quis fechar o vídeo.
      if (entered && !now) leave();
      entered = now;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      leave();
    };
    const onVisibility = () => {
      if (video.current) video.current.muted = document.hidden || wantsMute.current;
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('visibilitychange', onVisibility);
      document.body.style.overflow = overflow;
      if (document.fullscreenElement === element) void document.exitFullscreen();
      previous?.focus?.();
    };
  }, []);

  const setSound = (on: boolean) => {
    const element = video.current;
    if (!element) return;
    wantsMute.current = !on;
    element.muted = !on;
    setMuted(!on);
    setSoundBlocked(false);
    void element.play().catch(() => undefined);
  };
  const command = async (action: 'pausar' | 'retomar' | 'encerrar') => {
    setBusy(true);
    try {
      await controlCutscene(getSupabaseBrowserClient(), campaignId, scene.runId, action);
      onStuck();
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'O comando não chegou à mesa',
        description: failureMessage(error, 'Tente novamente.'),
      });
    } finally {
      setBusy(false);
    }
  };

  const paused = clock.state === 'pausada';
  return createPortal(
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label="Cutscene da campanha"
      tabIndex={-1}
      data-cutscene={scene.runId}
      className="group fixed inset-0 z-[130] flex items-center justify-center bg-black outline-none"
    >
      <video
        ref={video}
        src={scene.url}
        playsInline
        preload="auto"
        disablePictureInPicture
        controlsList="nodownload noremoteplayback"
        onLoadedMetadata={() => setLoaded(true)}
        onEnded={() => {
          // O mestre encerra para a mesa: quem entrar agora não reabre um vídeo acabado.
          if (isGm)
            void controlCutscene(
              getSupabaseBrowserClient(),
              campaignId,
              scene.runId,
              'encerrar',
            ).catch(() => undefined);
          onEnded();
        }}
        onError={() => setFailed(true)}
        className="h-full w-full object-contain"
      />
      {failed ? (
        <p className="absolute max-w-md rounded-lg bg-charcoal-900 p-4 text-center text-fg">
          Este navegador não conseguiu abrir o vídeo. Feche e continue na mesa; os outros seguem
          assistindo.
        </p>
      ) : starting ? (
        <p className="absolute font-display text-2xl text-white/80">Começando…</p>
      ) : paused ? (
        <p className="absolute rounded-full bg-black/70 px-5 py-2 font-display text-xl text-white">
          {isGm ? 'Pausado para todos' : 'O mestre pausou'}
        </p>
      ) : null}
      {soundBlocked ? (
        <button
          type="button"
          onClick={() => setSound(true)}
          className="absolute top-1/2 left-1/2 flex -translate-x-1/2 translate-y-16 items-center gap-3 rounded-full border-2 border-white bg-black/80 px-6 py-4 text-lg font-semibold text-white shadow-2xl hover:bg-black"
        >
          <Volume2 className="h-6 w-6" aria-hidden="true" />
          Tocar para ligar o som
        </button>
      ) : null}
      <div
        className={`absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-2 bg-gradient-to-t from-black/90 to-transparent p-4 pt-12 transition-opacity focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 ${paused || starting || failed ? 'opacity-100' : 'opacity-0'}`}
      >
        {isGm ? (
          <>
            <Button
              loading={busy}
              icon={
                paused ? (
                  <Play className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                )
              }
              onClick={() => void command(paused ? 'retomar' : 'pausar')}
            >
              {paused ? 'Continuar para todos' : 'Pausar para todos'}
            </Button>
            <Button
              variant="danger"
              loading={busy}
              icon={<Square className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void command('encerrar')}
            >
              Encerrar para todos
            </Button>
          </>
        ) : null}
        <Button
          variant="secondary"
          aria-pressed={muted}
          icon={
            muted || soundBlocked ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )
          }
          onClick={() => setSound(muted || soundBlocked)}
        >
          {muted || soundBlocked ? 'Ligar som' : 'Sem som'}
        </Button>
        {fullscreen ? null : (
          <Button
            variant="secondary"
            icon={<Maximize2 className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void enterFullscreen()}
          >
            Tela cheia
          </Button>
        )}
        <Button
          variant="secondary"
          icon={<X className="h-4 w-4" aria-hidden="true" />}
          onClick={onClose}
        >
          Fechar só para mim (Esc)
        </Button>
      </div>
    </div>,
    host,
  );
}
