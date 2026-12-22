import type { CampaignVideo } from '@codexveil/database';
import { Clapperboard, Play } from 'lucide-react';
import { formatDuration } from '@/lib/video-upload';

/** Card de vídeo do quadro: miniatura, nome, duração e o play para a mesa inteira. */
export function VideoCard({
  name,
  video,
  ring,
  onPlay,
}: {
  name: string;
  /** `undefined` carregando; `null` se o vídeo foi apagado na Biblioteca. */
  video: CampaignVideo | null | undefined;
  ring: string;
  onPlay: (() => void) | null;
}) {
  const title = video?.name ?? name;
  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden rounded-lg border border-line-strong bg-raised shadow-lg ${ring}`}
    >
      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black text-parchment-300">
        {video?.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura guardada como data URL.
          <img
            src={video.thumbnail}
            alt=""
            draggable={false}
            className="h-full w-full object-cover select-none"
          />
        ) : (
          <Clapperboard className="h-8 w-8" aria-hidden="true" />
        )}
        {video?.durationSeconds ? (
          <span className="tabular absolute right-1 bottom-1 rounded bg-black/80 px-1.5 text-xs text-white">
            {formatDuration(video.durationSeconds)}
          </span>
        ) : null}
      </div>
      <div className="flex items-center gap-2 p-2">
        <span className="flex min-w-0 flex-1 flex-col select-none">
          <strong className="truncate text-sm text-fg">{title}</strong>
          <span className="text-xs text-fg-muted">
            {video === null
              ? 'Este vídeo foi apagado'
              : video?.ready === false
                ? 'Envio não terminou'
                : 'Vídeo · só você vê até tocar'}
          </span>
        </span>
        {onPlay && video?.ready ? (
          <button
            type="button"
            aria-label={`Tocar ${title} para todos`}
            onPointerDown={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
            onClick={onPlay}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-wine-600 px-2 text-xs font-semibold text-white hover:bg-wine-500"
          >
            <Play className="h-4 w-4" aria-hidden="true" /> Tocar
          </button>
        ) : null}
      </div>
    </div>
  );
}
