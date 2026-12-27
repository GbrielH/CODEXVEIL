import {
  getBoard,
  getBoardVersion,
  listCampaignHandouts,
  listVideosById,
  signedMediaUrls,
  type Board,
  type CampaignHandout,
  type CampaignVideo,
} from '@codexveil/database';
import { useCallback, useEffect, useRef, useState } from 'react';
import { failureMessage } from '@/lib/errors';
import { useRealtimeRefresh } from '@/lib/hooks';
import { getSupabase } from '@/lib/supabase';
import { parseBoardItems, type BoardItem } from './items';

/** O endereço assinado vale 1 hora; trocá-lo a cada novidade faria as imagens piscarem. */
const FRESH_MS = 40 * 60_000;
const signed = new Map<string, { url: string; at: number }>();

export async function boardImageUrls(
  paths: readonly (string | null | undefined)[],
): Promise<Record<string, string>> {
  const wanted = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  const now = Date.now();
  const old = wanted.filter((path) => now - (signed.get(path)?.at ?? 0) > FRESH_MS);
  if (old.length)
    for (const [path, url] of Object.entries(await signedMediaUrls(getSupabase(), old)))
      signed.set(path, { url, at: now });
  return Object.fromEntries(
    wanted.flatMap((path) => {
      const entry = signed.get(path);
      return entry ? [[path, entry.url]] : [];
    }),
  );
}

export interface LiveBoard {
  board: Board;
  items: BoardItem[];
  images: Record<string, string>;
  /** `null`: o vídeo foi apagado na Biblioteca. */
  videos: Record<string, CampaignVideo | null>;
}

/** Quadro aberto pelo mestre, com o que muda no site chegando sozinho. */
export function useLiveBoard(campaignId: string, boardId: string | null) {
  const [state, setState] = useState<{ id: string; live: LiveBoard | null } | null>(null);
  const [handouts, setHandouts] = useState<ReadonlyMap<string, CampaignHandout>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const seen = useRef<{ id: string; version: number } | null>(null);
  const current = useRef(boardId);
  useEffect(() => {
    current.current = boardId;
  }, [boardId]);

  const adopt = useCallback(
    async (board: Board) => {
      const items = parseBoardItems(board.items);
      const videoIds = items.flatMap((item) => (item.type === 'video' ? [item.videoId] : []));
      const [images, videos] = await Promise.all([
        boardImageUrls(items.map((item) => (item.type === 'image' ? item.path : null))),
        listVideosById(getSupabase(), campaignId, videoIds),
      ]);
      // Resposta atrasada: não troca o quadro aberto nem volta a uma versão anterior.
      if (current.current !== board.id) return;
      if (seen.current?.id === board.id && seen.current.version > board.version) return;
      seen.current = { id: board.id, version: board.version };
      const byId = new Map(videos.map((video) => [video.id, video]));
      setState({
        id: board.id,
        live: {
          board,
          items,
          images,
          videos: Object.fromEntries(videoIds.map((id) => [id, byId.get(id) ?? null])),
        },
      });
    },
    [campaignId],
  );

  const refresh = useCallback(
    async (force = false) => {
      if (!boardId) return;
      try {
        const client = getSupabase();
        const [version, list] = await Promise.all([
          getBoardVersion(client, boardId),
          listCampaignHandouts(client, campaignId),
        ]);
        if (current.current !== boardId) return;
        setHandouts(new Map(list.map((handout) => [handout.id, handout])));
        if (
          version !== null &&
          (force || seen.current?.id !== boardId || seen.current.version !== version)
        ) {
          const board = await getBoard(client, boardId);
          if (board) await adopt(board);
        } else if (version === null) setState({ id: boardId, live: null });
        setError(null);
      } catch (cause) {
        if (current.current === boardId) setError(failureMessage(cause));
      }
    },
    [adopt, boardId, campaignId],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial assíncrona do quadro.
    void refresh();
  }, [refresh]);
  const status = useRealtimeRefresh(
    `app-quadro:${campaignId}:${boardId ?? 'nenhum'}`,
    [
      { table: 'campaign_boards', filter: `campaign_id=eq.${campaignId}` },
      { table: 'campaign_handouts', filter: `campaign_id=eq.${campaignId}` },
    ],
    () => void refresh(),
  );

  return {
    /** `undefined` carregando; `null` se o quadro foi apagado. */
    live: state && state.id === boardId ? state.live : undefined,
    handouts,
    error,
    status,
    refresh,
    adopt,
  };
}
