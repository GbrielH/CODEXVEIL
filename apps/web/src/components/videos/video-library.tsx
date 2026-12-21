'use client';

import {
  VIDEO_MAX_BYTES,
  VIDEO_TOTAL_BYTES,
  VIDEO_TYPES,
  getVideoUsage,
  listCampaignVideos,
  playCutscene,
  updateCampaignVideo,
  type CampaignVideo,
  type VideoType,
} from '@codexveil/database';
import { Clapperboard, Eye, Pencil, Trash2, Upload, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { MenuButton } from '@/components/ui/menu';
import { Modal } from '@/components/ui/modal';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useConfirm } from '@/components/ui/use-confirm';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { cx } from '@/lib/cx';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { StorageHelp } from './storage-help';
import {
  StorageBlockedError,
  formatBytes,
  formatDuration,
  probeVideo,
  sendVideo,
  videoRequest,
} from '@/lib/video-upload';

interface Sending {
  name: string;
  progress: number;
  /** `null` enquanto prepara; depois, cancela o envio. */
  cancel: (() => void) | null;
}

/**
 * Vídeos da campanha (só o mestre): envia, renomeia, liga a uma sessão, confere, toca para a mesa e
 * apaga. O arquivo vai do navegador direto para o armazenamento privado.
 */
export function VideoLibrary({
  campaignId,
  sessions,
  sessionId = null,
  canManage,
}: {
  campaignId: string;
  sessions: { id: string; number: number; title: string }[];
  /** Sessão a que os vídeos enviados por aqui ficam ligados. */
  sessionId?: string | null;
  canManage: boolean;
}) {
  const id = useId();
  const { toast } = useToast();
  const [confirm, dialog] = useConfirm();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [sending, setSending] = useState<Sending | null>(null);
  const [preview, setPreview] = useState<{ name: string; url: string } | null>(null);
  const [renaming, setRenaming] = useState<CampaignVideo | null>(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [data, setData] = useState<{
    videos: CampaignVideo[];
    usage: { campaign: number; total: number };
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    const client = getSupabaseBrowserClient();
    return Promise.all([
      listCampaignVideos(client, campaignId),
      getVideoUsage(client, campaignId),
    ]).then(
      ([videos, usage]) => {
        setData({ videos, usage });
        setError(null);
      },
      (failure: unknown) => setError(failureMessage(failure, 'Não foi possível abrir os vídeos.')),
    );
  }, [campaignId]);
  useEffect(() => {
    void reload();
  }, [reload]);

  // Fechar a aba no meio do envio perde o que já subiu: o navegador pergunta antes.
  const active = sending !== null;
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [active]);
  const abandon = useEffectEvent(() => sending?.cancel?.());
  useEffect(() => () => abandon(), []);

  const upload = async (file: File) => {
    setProblem(null);
    setBlocked(false);
    if (!(VIDEO_TYPES as readonly string[]).includes(file.type))
      return setProblem(
        `“${file.name}” não é MP4 nem WebM. Converta o vídeo (o HandBrake, grátis, faz isso) e envie de novo.`,
      );
    if (file.size > VIDEO_MAX_BYTES)
      return setProblem(
        `“${file.name}” tem ${formatBytes(file.size)} e o limite é ${formatBytes(VIDEO_MAX_BYTES)}. Corte o trecho que vai usar ou exporte com qualidade menor (1080p costuma bastar).`,
      );
    if (data && data.usage.total + file.size > VIDEO_TOTAL_BYTES)
      return setProblem(
        `Não cabe: faltam ${formatBytes(Math.max(0, VIDEO_TOTAL_BYTES - data.usage.total))} no espaço de vídeo e o arquivo tem ${formatBytes(file.size)}. Apague um vídeo que não usa mais.`,
      );
    setSending({ name: file.name, progress: 0, cancel: null });
    const probe = await probeVideo(file);
    if (!probe.ok) {
      setSending(null);
      return setProblem(probe.message);
    }
    let created: string | null = null;
    try {
      const start = await videoRequest<{
        id: string;
        url: string;
        headers: Record<string, string>;
      }>('/api/videos', 'POST', {
        campaignId,
        sessionId,
        name: file.name.replace(/\.\w+$/, '').slice(0, 120) || 'Vídeo',
        contentType: file.type as VideoType,
        sizeBytes: file.size,
      });
      created = start.id;
      const job = sendVideo(start.url, start.headers, file, (progress) =>
        setSending((current) => (current ? { ...current, progress } : current)),
      );
      setSending((current) => (current ? { ...current, cancel: job.cancel } : current));
      const outcome = await job.done;
      if (outcome === 'cancelado') {
        await videoRequest(`/api/videos/${created}`, 'DELETE').catch(() => undefined);
        toast({ tone: 'info', title: 'Envio cancelado', description: 'Nada ficou guardado.' });
        return;
      }
      await videoRequest(`/api/videos/${created}`, 'POST', {
        durationSeconds: probe.duration,
        thumbnail: probe.thumbnail,
      });
      toast({
        tone: 'success',
        title: 'Vídeo pronto',
        description: 'Só você vê até dar play. Confira na prévia antes da sessão.',
      });
    } catch (failure) {
      if (created) await videoRequest(`/api/videos/${created}`, 'DELETE').catch(() => undefined);
      setBlocked(failure instanceof StorageBlockedError);
      setProblem(
        failure instanceof Error ? failure.message : 'O envio não terminou. Tente de novo.',
      );
    } finally {
      setSending(null);
      void reload();
    }
  };

  const act = async (video: CampaignVideo, work: () => Promise<unknown>, done?: string) => {
    setBusy(video.id);
    try {
      await work();
      if (done) toast({ tone: 'success', title: done });
      return true;
    } catch (failure) {
      toast({
        tone: 'danger',
        title: 'Não deu certo',
        description:
          failure instanceof Error && failure.name === 'VideoRequestError'
            ? failure.message
            : failureMessage(failure, 'Tente novamente.'),
      });
      return false;
    } finally {
      setBusy(null);
      void reload();
    }
  };
  const remove = async (video: CampaignVideo) => {
    const ok = await confirm({
      title: `Apagar “${video.name}”?`,
      description: `O arquivo sai do armazenamento e libera ${formatBytes(video.sizeBytes)}. Não dá para desfazer.`,
      confirmLabel: 'Apagar vídeo',
    });
    if (!ok) return;
    await act(video, async () => {
      const { pending } = await videoRequest<{ pending: boolean }>(
        `/api/videos/${video.id}`,
        'DELETE',
      );
      toast(
        pending
          ? {
              tone: 'info',
              title: 'Vídeo tirado da campanha',
              description:
                'O armazenamento não respondeu agora; o arquivo sai na próxima limpeza automática.',
            }
          : { tone: 'success', title: 'Vídeo apagado, inclusive o arquivo.' },
      );
    });
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    const file = event.dataTransfer.files[0];
    if (file && !sending) void upload(file);
  };

  if (error && !data)
    return (
      <ErrorState
        title="Os vídeos não abriram"
        description={error}
        action={<Button onClick={() => void reload()}>Tentar de novo</Button>}
      />
    );
  if (!data) return <LoadingState />;
  const sessionName = (value: string | null) => {
    const session = sessions.find((entry) => entry.id === value);
    return session ? `Sessão ${session.number}: ${session.title}` : 'Campanha toda';
  };
  const percent = Math.round((sending?.progress ?? 0) * 100);

  return (
    <div className="flex flex-col gap-4">
      {dialog}
      <p className="text-sm text-fg-secondary">
        Cutscene: ao dar play, o vídeo abre em tela cheia para todo mundo que estiver com a campanha
        aberta, no site e no app, ao mesmo tempo. Você pausa e encerra para todos. Os jogadores não
        veem esta lista.
      </p>
      {canManage ? (
        <div
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          className={cx(
            'flex flex-col items-center gap-3 rounded-lg border-2 border-dashed p-6 text-center transition-colors',
            over ? 'border-parchment-300 bg-hover' : 'border-line-strong',
          )}
        >
          {sending ? (
            <div className="flex w-full max-w-md flex-col gap-2">
              <p className="truncate text-sm text-fg">
                {sending.cancel ? `Enviando “${sending.name}”` : `Preparando “${sending.name}”…`}
              </p>
              <div
                role="progressbar"
                aria-label="Progresso do envio"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                className="h-2 overflow-hidden rounded-full bg-sunken"
              >
                <div
                  className="h-full bg-parchment-300 transition-[width]"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-fg-muted">
                <span>{percent === 100 ? 'Conferindo o arquivo…' : `${percent}%`}</span>
                {sending.cancel && percent < 100 ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<X className="h-4 w-4" aria-hidden="true" />}
                    onClick={sending.cancel}
                  >
                    Cancelar
                  </Button>
                ) : null}
              </div>
            </div>
          ) : (
            <>
              <Upload className="h-8 w-8 text-parchment-300" aria-hidden="true" />
              <p className="text-sm text-fg">Arraste o vídeo para cá, ou</p>
              <input
                ref={input}
                type="file"
                accept={VIDEO_TYPES.join(',')}
                aria-label="Escolher vídeo"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void upload(file);
                }}
              />
              <Button onClick={() => input.current?.click()}>Escolher vídeo</Button>
            </>
          )}
          <p className="text-xs text-fg-muted">
            MP4 (H.264) ou WebM, até {formatBytes(VIDEO_MAX_BYTES)} por vídeo. Esta campanha usa{' '}
            <strong>{formatBytes(data.usage.campaign)}</strong> em vídeo; o Codexveil inteiro usa{' '}
            {formatBytes(data.usage.total)} dos 10 GB.
          </p>
        </div>
      ) : null}
      {problem ? (
        <Alert tone="danger" title="O vídeo não foi enviado">
          {problem}
          {blocked ? <StorageHelp /> : null}
        </Alert>
      ) : null}
      {data.videos.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.videos.map((video) => (
            <li
              key={video.id}
              className="flex flex-col gap-2 rounded-lg border border-line bg-card p-3 shadow-card"
            >
              <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-md bg-black text-parchment-300">
                {video.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element -- miniatura guardada como data URL.
                  <img src={video.thumbnail} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Clapperboard className="h-8 w-8" aria-hidden="true" />
                )}
                {video.durationSeconds ? (
                  <span className="tabular absolute right-1 bottom-1 rounded bg-black/80 px-1.5 text-xs text-white">
                    {formatDuration(video.durationSeconds)}
                  </span>
                ) : null}
              </div>
              <div className="flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-lg text-fg-accent">{video.name}</p>
                  <p className="truncate text-xs text-fg-muted">
                    {sessionName(video.sessionId)} · {formatBytes(video.sizeBytes)}
                  </p>
                  {video.ready ? null : <Badge tone="warning">Envio não terminou</Badge>}
                </div>
                {canManage ? (
                  <MenuButton
                    label={`Opções de ${video.name}`}
                    items={[
                      {
                        label: 'Nome e sessão',
                        icon: <Pencil className="h-4 w-4" aria-hidden="true" />,
                        onSelect: () => {
                          setTitle(video.name);
                          setRenaming(video);
                        },
                      },
                      {
                        label: 'Apagar',
                        tone: 'danger',
                        icon: <Trash2 className="h-4 w-4" aria-hidden="true" />,
                        onSelect: () => void remove(video),
                      },
                    ]}
                  />
                ) : null}
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                {canManage ? (
                  <Button
                    size="sm"
                    disabled={!video.ready}
                    loading={busy === video.id}
                    icon={<Clapperboard className="h-4 w-4" aria-hidden="true" />}
                    onClick={() =>
                      void act(video, () => playCutscene(getSupabaseBrowserClient(), video.id))
                    }
                  >
                    Tocar para todos
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!video.ready || busy === video.id}
                  icon={<Eye className="h-4 w-4" aria-hidden="true" />}
                  onClick={() =>
                    void act(video, async () => {
                      const { url } = await videoRequest<{ url: string }>(
                        `/api/videos/${video.id}`,
                        'GET',
                      );
                      setPreview({ name: video.name, url });
                    })
                  }
                >
                  Prévia (só você)
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">Nenhum vídeo nesta campanha ainda.</p>
      )}
      {preview ? (
        <Modal open size="lg" onClose={() => setPreview(null)} title={`Prévia: ${preview.name}`}>
          {/* Vídeo do próprio mestre, sem legenda para oferecer. */}
          <video src={preview.url} controls autoPlay className="max-h-[70vh] w-full bg-black" />
        </Modal>
      ) : null}
      {renaming ? (
        <Modal open onClose={() => setRenaming(null)} title="Nome e sessão do vídeo">
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const chosen = new FormData(event.currentTarget).get('sessao');
              void act(
                renaming,
                () =>
                  updateCampaignVideo(getSupabaseBrowserClient(), renaming.id, {
                    name: title,
                    sessionId: typeof chosen === 'string' && chosen ? chosen : null,
                  }),
                'Vídeo salvo.',
              ).then((ok) => {
                if (ok) setRenaming(null);
              });
            }}
          >
            <TextField
              id={`${id}-nome`}
              label="Nome"
              required
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <label className="flex flex-col gap-1.5 text-sm text-fg">
              Ligado a
              <select
                name="sessao"
                defaultValue={renaming.sessionId ?? ''}
                className="h-10 rounded-md border border-line-strong bg-sunken px-3 text-fg"
              >
                <option value="">Campanha toda</option>
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    Sessão {session.number}: {session.title}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" disabled={!title.trim()} loading={busy === renaming.id}>
              Salvar
            </Button>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
