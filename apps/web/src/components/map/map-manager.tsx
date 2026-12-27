'use client';

import { StageSlot } from '@/components/game/table-stage';
import {
  CAMPAIGN_MEDIA_BUCKET,
  addMapToken,
  campaignMapPath,
  createSessionMap,
  deleteMapToken,
  deleteSessionMap,
  getCampaignTurn,
  getMapFollowsTurn,
  getMapSecrets,
  mapsWithCharacter,
  setMapFollowsTurn,
  listCampaignMaps,
  saveMapSecrets,
  setActiveMap,
  updateMapToken,
  updateSessionMap,
  type MapImageRotation,
  type MapToken,
  type SessionMap,
  type SessionMapPatch,
  type Wall,
} from '@codexveil/database';
import {
  DRAWING_COLORS,
  FLOOR_TEXTURES,
  MAP_ICON_KINDS,
  MAP_CONDITIONS,
  MAP_ILLUMINATIONS,
  MAP_WEATHERS,
  MAP_LIGHT_KINDS,
  MAP_AREA_KINDS,
  TOKEN_SIZES,
  WALL_STYLES,
  activeTurnTokenId,
  fogCells,
  generateDungeon,
  importOnePageDungeon,
  paintFog,
  paintMapTexture,
  mapConditionsFor,
  mapIlluminationLabels,
  mapWeatherLabels,
  mapWords,
  mapLightLabels,
  pointInPolygon,
  rectsFromCells,
  tokenSizeLabels,
  tokenSizeSquares,
  visibilityPolygon,
  wallBlocksSight,
  type MapArea,
  type MapDrawing,
  type DungeonSize,
  type FloorTexture,
  type MapIconKind,
  type MapConditionKey,
  type MapLightKind,
  type TokenSize,
  type WallStyle,
  sessionLabel,
} from '@codexveil/domain';
import { IMAGE_EXTENSIONS } from '@codexveil/validation';
import {
  Castle,
  CircleDot,
  Eraser,
  ExternalLink,
  Hash,
  Expand,
  Shrink,
  EyeOff,
  ImageUp,
  Map as MapIcon,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  Radio,
  RotateCw,
  Ruler,
  Square,
  SquareDashed,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useConfirm } from '@/components/ui/use-confirm';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { CheckboxField, SelectField, TextField } from '@/components/ui/field';
import { NumberInput } from '@/components/ui/number-input';
import { Modal } from '@/components/ui/modal';
import { LiveBadge } from '@/components/ui/save-status';
import { TermHint } from '@/components/ui/term-hint';
import { useToast } from '@/components/ui/toast';
import { cx } from '@/lib/cx';
import { failureMessage } from '@/lib/client-errors';
import { prepareImage } from '@/lib/images';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import { MobPicker } from './mob-picker';
import { GridChoice, type GridOption } from './grid-choice';
import { CELL, MapBoard, type MapTool } from './map-board';
import { useBoardViewport } from './use-board-viewport';
import { useMapData } from './use-map-data';
import { firstMap, isPartyToken, mapRevealSummary } from './map-reveal';
import { ZoomControls } from './zoom-controls';

export interface MapCharacter {
  id: string;
  name: string;
  /** NPC com ficha: foto copiada para o token (os jogadores não leem a ficha). */
  imagePath?: string | null;
}
export interface MapCreature {
  id: string;
  name: string;
  size: TokenSize;
}

export interface MapSession {
  id: string;
  number: number | null;
  title: string;
}

interface MapManagerProps {
  campaignId: string;
  /** Sessões da campanha (o mapa pertence a uma delas). */
  sessions: MapSession[];
  /** Sessão em andamento/atual: escolhida por padrão ao criar e ao abrir. */
  sessionId: string;
  systemId: string;
  characters: MapCharacter[];
  creatures: MapCreature[];
  /** NPCs com ficha completa (fichas do mestre guardadas na biblioteca). */
  npcs?: MapCharacter[];
  /** Campanha ativa (arquivada: só leitura). */
  canManage: boolean;
}

const TOOLS: { tool: MapTool; label: string; icon: ReactNode }[] = [
  { tool: 'move', label: 'Mover', icon: <MousePointer2 className="h-4 w-4" aria-hidden="true" /> },
  { tool: 'image', label: 'Imagem', icon: <ImageUp className="h-4 w-4" aria-hidden="true" /> },
  {
    tool: 'reveal',
    label: 'Revelar névoa',
    icon: <SquareDashed className="h-4 w-4" aria-hidden="true" />,
  },
  {
    tool: 'hide',
    label: 'Cobrir com névoa',
    icon: <Square className="h-4 w-4" aria-hidden="true" />,
  },
  { tool: 'wall', label: 'Parede', icon: <Minus className="h-4 w-4" aria-hidden="true" /> },
  {
    tool: 'erase-wall',
    label: 'Apagar parede',
    icon: <Eraser className="h-4 w-4" aria-hidden="true" />,
  },
  { tool: 'ruler', label: 'Régua', icon: <Ruler className="h-4 w-4" aria-hidden="true" /> },
  {
    tool: 'area',
    label: 'Área de efeito',
    icon: <CircleDot className="h-4 w-4" aria-hidden="true" />,
  },
  { tool: 'draw', label: 'Desenhar', icon: <Pencil className="h-4 w-4" aria-hidden="true" /> },
  { tool: 'note', label: 'Anotação', icon: <StickyNote className="h-4 w-4" aria-hidden="true" /> },
  { tool: 'room', label: 'Sala numerada', icon: <Hash className="h-4 w-4" aria-hidden="true" /> },
  { tool: 'icon', label: 'Ícone', icon: <CircleDot className="h-4 w-4" aria-hidden="true" /> },
  { tool: 'texture', label: 'Textura', icon: <Square className="h-4 w-4" aria-hidden="true" /> },
  {
    tool: 'erase-texture',
    label: 'Apagar textura',
    icon: <Eraser className="h-4 w-4" aria-hidden="true" />,
  },
  { tool: 'light', label: 'Luz', icon: <CircleDot className="h-4 w-4" aria-hidden="true" /> },
  {
    tool: 'erase-drawing',
    label: 'Apagar desenho',
    icon: <Eraser className="h-4 w-4" aria-hidden="true" />,
  },
];

const ICON_LABELS: Record<MapIconKind, string> = {
  chest: 'Baú',
  door: 'Porta',
  'secret-door': 'Porta secreta',
  trap: 'Armadilha',
  stairs: 'Escada',
  campfire: 'Fogueira',
  altar: 'Altar',
  skull: 'Caveira',
};
const TEXTURE_LABELS: Record<FloorTexture, string> = {
  stone: 'Pedra',
  dirt: 'Terra',
  wood: 'Madeira',
  grass: 'Grama',
  water: 'Água',
};

/** Sem alcance definido e sem linha de visão, a névoa automática abre 6 quadrados (9 m). */
const DEFAULT_REVEAL_RADIUS = 6;

/**
 * Mesa do mestre na grade: cria mapas da sessão, envia e ajusta a imagem sob a grade de 1,5 m,
 * ativa o mapa para os jogadores, coloca tokens (personagens, criaturas, marcadores), pinta a
 * névoa de guerra e desenha paredes para a linha de visão opcional.
 */
export function MapManager({
  campaignId,
  sessions,
  sessionId,
  systemId,
  characters,
  creatures,
  npcs = [],
  canManage,
}: MapManagerProps) {
  const { toast } = useToast();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [maps, setMaps] = useState<SessionMap[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newGrid, setNewGrid] = useState<GridOption | null>(null);
  const [loaded, setLoaded] = useState(false);
  const dungeonInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const [tool, setTool] = useState<MapTool>('move');
  const [selectedToken, setSelectedToken] = useState<string | null>(null);
  const [tokenCondition, setTokenCondition] = useState<MapConditionKey>('grappled');
  const [tokenConditionRounds, setTokenConditionRounds] = useState<number | null>(null);
  const [tokenConditionLevel, setTokenConditionLevel] = useState(1);
  const [markerLabel, setMarkerLabel] = useState('');
  // Token rápido: nome + imagem num passo só.
  const [markerImage, setMarkerImage] = useState<File | null>(null);
  const markerImageRef = useRef<HTMLInputElement>(null);
  const [wallStyle, setWallStyle] = useState<WallStyle>('stone');
  const [areaKind, setAreaKind] = useState<MapArea['kind']>('circle');
  const [drawColor, setDrawColor] = useState<string>(DRAWING_COLORS[0]);
  const [drawSecret, setDrawSecret] = useState(false);
  const [selectedIcon, setSelectedIcon] = useState<MapIconKind>('chest');
  const [floorTexture, setFloorTexture] = useState<FloorTexture>('stone');
  const [lightKind, setLightKind] = useState<MapLightKind>('torch');
  const [dungeonSeed, setDungeonSeed] = useState('codexveil');
  const [dungeonSize, setDungeonSize] = useState<DungeonSize>('medium');
  const [secrets, setSecrets] = useState<MapDrawing[]>([]);
  const [noteAt, setNoteAt] = useState<{ x: number; y: number } | null>(null);
  const [noteText, setNoteText] = useState('');
  const [drawingMenu, setDrawingMenu] = useState<{
    index: number;
    secret: boolean;
    x: number;
    y: number;
  } | null>(null);
  const [editing, setEditing] = useState<{ index: number; secret: boolean } | null>(null);
  const [editText, setEditText] = useState('');
  const [nameDraft, setNameDraft] = useState<{ mapId: string; value: string } | null>(null);
  const boardAreaRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** Novos tokens entram ocultos? (por padrão sim enquanto o mapa não está sendo mostrado). */
  const [addHiddenChoice, setAddHiddenChoice] = useState<boolean | null>(null);
  const [followsTurn, setFollowsTurn] = useState(true);
  const [centerFollowsTurn, setCenterFollowsTurn] = useState(true);
  const saveTimer = useRef<number | null>(null);
  const pendingPatch = useRef<{ mapId: string; patch: SessionMapPatch } | null>(null);
  const tokenInputRef = useRef<HTMLInputElement>(null);
  const sizeLabels = tokenSizeLabels(systemId);
  const words = mapWords(systemId);
  const conditionOptions = mapConditionsFor(systemId);
  const party = useMemo(() => new Set(characters.map((entry) => entry.id)), [characters]);
  const selectedKey = useMemo(() => (selectedId ? { id: selectedId } : null), [selectedId]);

  const {
    map,
    tokens,
    imageUrl,
    tokenImages,
    tokenSpeeds,
    inCombat,
    turn,
    layerUrls,
    live,
    reload,
    setData,
    track,
  } = useMapData(campaignId, selectedKey);
  const { zoom, setZoom, fullscreen, toggleFullscreen } = useBoardViewport({
    boardAreaRef,
    scrollRef,
    cols: map?.cols ?? 0,
    rows: map?.rows ?? 0,
    min: 0.3,
    max: 3,
  });
  const activeTokenId = activeTurnTokenId(tokens, turn);
  const centerActiveToken = useCallback(() => {
    const scroll = scrollRef.current;
    const active = tokens.find((entry) => entry.id === activeTokenId);
    if (!scroll || !active) return;
    const side = tokenSizeSquares[active.size];
    scroll.scrollTo({
      left: Math.max(0, (active.x + side / 2) * CELL * zoom - scroll.clientWidth / 2),
      top: Math.max(0, (active.y + side / 2) * CELL * zoom - scroll.clientHeight / 2),
      behavior: 'smooth',
    });
  }, [activeTokenId, tokens, zoom]);
  const centeredTurn = useRef<string | null>(null);
  useEffect(() => {
    if (!centerFollowsTurn || !activeTokenId || centeredTurn.current === activeTokenId) return;
    centeredTurn.current = activeTokenId;
    const frame = window.requestAnimationFrame(centerActiveToken);
    return () => window.cancelAnimationFrame(frame);
  }, [activeTokenId, centerActiveToken, centerFollowsTurn]);
  const [newSessionId, setNewSessionId] = useState(sessionId);
  const [selectedLayer, setSelectedLayer] = useState<number | null>(null);
  const sessionMaps = maps.filter((entry) => entry.sessionId === newSessionId);
  /** A sessão escolhida no topo acompanha o mapa aberto. */
  const openMap = useCallback((entry: SessionMap | null | undefined) => {
    setSelectedId(entry?.id ?? null);
    if (entry) setNewSessionId(entry.sessionId);
  }, []);

  const reloadMaps = useCallback(async () => {
    try {
      const next = await listCampaignMaps(getSupabaseBrowserClient(), campaignId);
      setMaps(next);
    } catch {
      // Mantém a lista anterior.
    }
  }, [campaignId]);

  useEffect(() => {
    let active = true;
    listCampaignMaps(getSupabaseBrowserClient(), campaignId)
      .then((next) => {
        if (!active) return;
        setMaps(next);
        openMap(firstMap(next, sessionId));
        setLoaded(true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a sessão da página só vale ao abrir.
  }, [campaignId]);

  // Outra aba ou aparelho trocou o mapa ativo: o mapa desta tela deixa de ser o ativo (o tempo
  // real recarrega os dados dele). A lista desta aba estava parada e a tela ficava no mapa antigo;
  // agora a lista é relida e a tela passa a mostrar o novo mapa ativo.
  const lastActive = useRef<{ id: string; active: boolean } | null>(null);
  useEffect(() => {
    if (!map) return;
    const previous = lastActive.current;
    lastActive.current = { id: map.id, active: map.isActive };
    if (!previous || previous.id !== map.id || !previous.active || map.isActive) return;
    let active = true;
    listCampaignMaps(getSupabaseBrowserClient(), campaignId)
      .then((next) => {
        if (!active) return;
        setMaps(next);
        const now = next.find((entry) => entry.isActive);
        if (now) openMap(now);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [map, campaignId, openMap]);

  const fail = (title: string, error: unknown) =>
    toast({ tone: 'danger', title, description: failureMessage(error, 'Tente novamente.') });

  /**
   * Atualiza o mapa na tela na hora e grava. Mudanças seguidas se somam numa só gravação (antes
   * uma cancelava a outra e a primeira "voltava").
   */
  const patchMap = (patch: SessionMapPatch, delay = 0) => {
    if (!map) return;
    setData((current) =>
      current.map ? { ...current, map: { ...current.map, ...patch } } : current,
    );
    const mapId = map.id;
    pendingPatch.current =
      pendingPatch.current && pendingPatch.current.mapId === mapId
        ? { mapId, patch: { ...pendingPatch.current.patch, ...patch } }
        : { mapId, patch };
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      const pending = pendingPatch.current;
      pendingPatch.current = null;
      if (!pending) return;
      void track(() =>
        updateSessionMap(getSupabaseBrowserClient(), pending.mapId, pending.patch),
      ).catch((error: unknown) => {
        fail('O mapa não foi salvo', error);
        reload();
      });
    }, delay);
  };

  const patchToken = (
    token: MapToken,
    patch: Partial<
      Pick<
        MapToken,
        | 'label'
        | 'x'
        | 'y'
        | 'size'
        | 'isHidden'
        | 'visionRadius'
        | 'imagePath'
        | 'conditions'
        | 'darkvisionRadius'
        | 'lightBrightRadius'
        | 'lightDimRadius'
      >
    >,
  ) => {
    setData((current) => ({
      ...current,
      tokens: current.tokens.map((entry) =>
        entry.id === token.id ? { ...entry, ...patch } : entry,
      ),
    }));
    void track(() => updateMapToken(getSupabaseBrowserClient(), token.id, patch)).catch(
      (error: unknown) => {
        fail('O token não foi alterado', error);
        reload();
      },
    );
  };

  /** Remove do Storage apenas arquivos que, depois da gravação, não aparecem em outra camada ou token. */
  const removeUnusedMapMedia = async (
    client: ReturnType<typeof getSupabaseBrowserClient>,
    paths: (string | null | undefined)[],
  ) => {
    const candidates = [...new Set(paths.filter((path): path is string => Boolean(path)))];
    if (!candidates.length) return;
    try {
      const [mapRefs, tokenRefs] = await Promise.all([
        client.from('session_maps').select('image_path, images').eq('campaign_id', campaignId),
        client.from('map_tokens').select('image_path').eq('campaign_id', campaignId),
      ]);
      if (mapRefs.error) throw mapRefs.error;
      if (tokenRefs.error) throw tokenRefs.error;
      const used = new Set<string>();
      for (const row of mapRefs.data ?? []) {
        if (row.image_path) used.add(row.image_path);
        if (Array.isArray(row.images))
          for (const item of row.images) {
            if (
              item &&
              typeof item === 'object' &&
              !Array.isArray(item) &&
              typeof item.path === 'string'
            )
              used.add(item.path);
          }
      }
      for (const row of tokenRefs.data ?? []) if (row.image_path) used.add(row.image_path);
      // Imagem que veio do Quadro continua sendo do Quadro.
      const unused = candidates.filter((path) => !used.has(path) && !path.includes('/boards/'));
      if (!unused.length) return;
      const { error } = await client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove(unused);
      if (error) throw error;
    } catch (error) {
      toast({
        tone: 'warning',
        title: 'O registro foi salvo, mas sobrou um arquivo antigo',
        description: failureMessage(error, 'Ele pode ser limpo depois no Storage.'),
      });
    }
  };

  const uploadTokenImage = async (target: MapToken, original: File) => {
    const client = getSupabaseBrowserClient();
    let uploadedPath: string | null = null;
    let saved = false;
    try {
      const prepared = await prepareImage(original, 'portrait');
      if (!prepared.ok) {
        toast({ tone: 'danger', title: 'Imagem recusada', description: prepared.message });
        return;
      }
      const path = campaignMapPath(
        campaignId,
        `token-${crypto.randomUUID()}.${IMAGE_EXTENSIONS[prepared.mimeType]}`,
      );
      uploadedPath = path;
      const bucket = client.storage.from(CAMPAIGN_MEDIA_BUCKET);
      const { error } = await bucket.upload(path, prepared.file, {
        contentType: prepared.mimeType,
        upsert: false,
      });
      if (error) throw error;
      const previous = target.imagePath;
      await track(() => updateMapToken(client, target.id, { imagePath: path }));
      saved = true;
      await removeUnusedMapMedia(client, [previous]);
      reload();
    } catch (error) {
      if (uploadedPath && !saved)
        await client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove([uploadedPath]);
      fail('A imagem do token não foi enviada', error);
    } finally {
      if (tokenInputRef.current) tokenInputRef.current.value = '';
    }
  };

  const removeTokenImage = async (target: MapToken) => {
    if (!target.imagePath) return;
    const previous = target.imagePath;
    const client = getSupabaseBrowserClient();
    try {
      await track(() => updateMapToken(client, target.id, { imagePath: null }));
      setData((current) => ({
        ...current,
        tokens: current.tokens.map((entry) =>
          entry.id === target.id ? { ...entry, imagePath: null } : entry,
        ),
      }));
      await removeUnusedMapMedia(client, [previous]);
    } catch (error) {
      fail('A imagem do token não foi removida', error);
      reload();
    }
  };

  const removeLayer = async (index: number) => {
    if (!map || !map.images[index]) return;
    const layer = map.images[index];
    const next = map.images.filter((_, position) => position !== index);
    const client = getSupabaseBrowserClient();
    try {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
      const pending = pendingPatch.current?.mapId === map.id ? pendingPatch.current.patch : null;
      pendingPatch.current = null;
      await track(() => updateSessionMap(client, map.id, { ...pending, images: next }));
      setData((current) =>
        current.map ? { ...current, map: { ...current.map, images: next } } : current,
      );
      setSelectedLayer(null);
      await removeUnusedMapMedia(client, [layer.path]);
    } catch (error) {
      fail('A imagem não foi retirada do mapa', error);
      reload();
    }
  };

  const removeToken = async (target: MapToken) => {
    const client = getSupabaseBrowserClient();
    try {
      await deleteMapToken(client, target.id);
      setSelectedToken(null);
      await removeUnusedMapMedia(client, [target.imagePath]);
      reload();
    } catch (error) {
      fail('O token não foi removido', error);
    }
  };

  // Desenhos e anotações só do mestre (tabela separada; o banco não envia aos jogadores).
  const mapId = map?.id ?? null;
  useEffect(() => {
    if (!mapId) return;
    let active = true;
    getMapSecrets(getSupabaseBrowserClient(), mapId)
      .then((next) => {
        if (active) setSecrets(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [mapId]);

  const mapName = nameDraft && nameDraft.mapId === mapId ? nameDraft.value : (map?.name ?? '');

  const saveSecrets = (next: MapDrawing[]) => {
    if (!map) return;
    setSecrets(next);
    saveMapSecrets(getSupabaseBrowserClient(), map.id, campaignId, next).catch((error: unknown) =>
      fail('A anotação secreta não foi salva', error),
    );
  };

  /** Sala numerada: o número público ("N") e a legenda secreta ("N. descrição") andam juntos. */
  const roomNumberOf = (index: number, secret: boolean): string | null => {
    const drawing = (secret ? secrets : (map?.drawings ?? []))[index];
    if (drawing?.type !== 'note') return null;
    const match = secret ? /^(\d+)\.\s/.exec(drawing.text) : /^(\d+)$/.exec(drawing.text.trim());
    return match ? match[1]! : null;
  };
  const roomPublicIndex = (number: string) =>
    (map?.drawings ?? []).findIndex(
      (drawing) => drawing.type === 'note' && drawing.text.trim() === number,
    );
  const roomSecretIndex = (number: string) =>
    secrets.findIndex(
      (drawing) => drawing.type === 'note' && drawing.text.startsWith(`${number}. `),
    );

  const openEdit = (index: number, secret: boolean) => {
    const number = roomNumberOf(index, secret);
    if (number) {
      const legend = secrets[roomSecretIndex(number)];
      setEditText(legend?.type === 'note' ? legend.text.slice(number.length + 2) : '');
    } else {
      const drawing = (secret ? secrets : (map?.drawings ?? []))[index];
      setEditText(drawing?.type === 'note' ? drawing.text : '');
    }
    setEditing({ index, secret });
  };

  const saveEdit = () => {
    if (!map || !editing) return;
    const text = editText.trim();
    const number = roomNumberOf(editing.index, editing.secret);
    if (number) {
      const secretIndex = roomSecretIndex(number);
      const publicNote = map.drawings[roomPublicIndex(number)];
      const color = publicNote?.type === 'note' ? publicNote.color : drawColor;
      const at = publicNote?.type === 'note' ? publicNote : { x: 0, y: 0 };
      const legend: MapDrawing = {
        type: 'note',
        x: at.x,
        y: at.y + 0.5,
        text: `${number}. ${text}`.slice(0, 120),
        color,
      };
      if (!text) saveSecrets(secrets.filter((_, position) => position !== secretIndex));
      else if (secretIndex >= 0)
        saveSecrets(
          secrets.map((drawing, position) =>
            position === secretIndex && drawing.type === 'note'
              ? { ...drawing, text: legend.type === 'note' ? legend.text : drawing.text }
              : drawing,
          ),
        );
      else saveSecrets([...secrets, legend]);
    } else if (text) {
      const edit = (list: MapDrawing[]) =>
        list.map((drawing, position) =>
          position === editing.index && drawing.type === 'note'
            ? { ...drawing, text: text.slice(0, 120) }
            : drawing,
        );
      if (editing.secret) saveSecrets(edit(secrets));
      else patchMap({ drawings: edit(map.drawings) });
    }
    setEditing(null);
  };

  const removeNote = (index: number, secret: boolean) => {
    if (!map) return;
    const number = roomNumberOf(index, secret);
    const publicIndex = number ? roomPublicIndex(number) : secret ? -1 : index;
    const secretIndex = number ? roomSecretIndex(number) : secret ? index : -1;
    if (secretIndex >= 0) saveSecrets(secrets.filter((_, position) => position !== secretIndex));
    if (publicIndex >= 0)
      patchMap({ drawings: map.drawings.filter((_, position) => position !== publicIndex) });
  };

  const addDrawing = (drawing: MapDrawing) => {
    if (!map) return;
    if (drawSecret) saveSecrets([...secrets, drawing]);
    else patchMap({ drawings: [...map.drawings, drawing] });
  };

  // Névoa automática: abre o que os tokens dos jogadores enxergam (paredes bloqueiam quando a
  // linha de visão está ligada). Calculado aqui, na tela do mestre, e gravado na névoa.
  const autoRevealKey =
    map && map.fogEnabled && map.fogAutoReveal
      ? `${map.id}:${tokens.map((token) => `${token.id}@${token.x},${token.y}`).join('|')}:${map.walls.length}:${map.lineOfSight}`
      : null;
  const lastRevealKey = useRef<string | null>(null);
  useEffect(() => {
    if (!autoRevealKey || !map || autoRevealKey === lastRevealKey.current) return;
    lastRevealKey.current = autoRevealKey;
    const blocking = map.lineOfSight
      ? map.walls
          .filter((wall) => wallBlocksSight(wall[4]))
          .map(([x1, y1, x2, y2]) => [x1, y1, x2, y2] as [number, number, number, number])
      : [];
    const revealed = fogCells(map.fogRevealed);
    const before = revealed.size;
    for (const token of tokens) {
      if (!isPartyToken(token, party)) continue;
      const side = tokenSizeSquares[token.size];
      const radius = token.visionRadius || (map.lineOfSight ? 0 : DEFAULT_REVEAL_RADIUS);
      const polygon = visibilityPolygon(
        { x: token.x + side / 2, y: token.y + side / 2 },
        blocking,
        map.cols,
        map.rows,
        radius,
      );
      for (let y = 0; y < map.rows; y += 1) {
        for (let x = 0; x < map.cols; x += 1)
          if (pointInPolygon({ x: x + 0.5, y: y + 0.5 }, polygon)) revealed.add(`${x},${y}`);
      }
    }
    if (revealed.size > before) patchMap({ fogRevealed: rectsFromCells(revealed) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave já resume mapa, tokens e paredes.
  }, [autoRevealKey]);

  /** Próximo número de sala: um a mais que o maior número já posto no mapa. */
  const nextRoomNumber = () =>
    1 +
    Math.max(
      0,
      ...(map?.drawings ?? []).flatMap((drawing) =>
        drawing.type === 'note' && /^\d+$/.test(drawing.text) ? [Number(drawing.text)] : [],
      ),
    );

  /** Sala numerada: o número fica visível a todos; a descrição, só para o mestre (legenda). */
  const addRoom = (point: { x: number; y: number }, description: string) => {
    if (!map) return;
    const number = String(nextRoomNumber());
    patchMap({
      drawings: [
        ...map.drawings,
        { type: 'note', x: point.x, y: point.y, text: number, color: DRAWING_COLORS[0] },
      ],
    });
    if (description)
      saveSecrets([
        ...secrets,
        {
          type: 'note',
          x: point.x,
          y: point.y + 0.7,
          text: `${number}. ${description}`.slice(0, 120),
          color: DRAWING_COLORS[1],
        },
      ]);
  };

  /** Masmorra do One Page Dungeon (watabou): mapa novo com grade, paredes, névoa, números e legenda. */
  const importDungeon = async (file: File) => {
    setBusy(true);
    const client = getSupabaseBrowserClient();
    try {
      const dungeon = importOnePageDungeon(JSON.parse(await file.text()) as unknown);
      const mapId = await createSessionMap(client, {
        campaignId,
        sessionId: newSessionId,
        name: dungeon.title,
        cols: dungeon.cols,
        rows: dungeon.rows,
        showGrid: true,
      });
      await updateSessionMap(client, mapId, {
        walls: dungeon.walls.map(([x1, y1, x2, y2]) => [x1, y1, x2, y2, 'stone'] as Wall),
        fogEnabled: true,
        lineOfSight: true,
        drawings: [
          ...dungeon.labels.map((label) => ({
            type: 'note' as const,
            x: label.x,
            y: label.y,
            text: label.ref,
            color: DRAWING_COLORS[0],
          })),
          ...dungeon.doors.map((door) => ({
            type: 'icon' as const,
            x: Math.floor(door.x),
            y: Math.floor(door.y),
            icon: door.secret ? ('secret-door' as const) : ('door' as const),
            color: DRAWING_COLORS[0],
          })),
        ],
      });
      const legend = dungeon.legend.flatMap((entry) => {
        const label = dungeon.labels.find((item) => item.ref === entry.ref);
        return label
          ? [
              {
                type: 'note' as const,
                x: label.x,
                y: label.y + 0.7,
                text: `${entry.ref}. ${entry.text}`.slice(0, 120),
                color: DRAWING_COLORS[1],
              },
            ]
          : [];
      });
      if (legend.length) await saveMapSecrets(client, mapId, campaignId, legend);
      await reloadMaps();
      setSelectedId(mapId);
      toast({
        tone: 'success',
        title: `“${dungeon.title}” importada.`,
        description: `${dungeon.stats.rects} salas e corredores, ${dungeon.walls.length} paredes e ${dungeon.legend.length} notas na legenda (só você vê). Névoa e linha de visão já estão ligadas.`,
      });
    } catch (error) {
      if (error instanceof SyntaxError)
        toast({
          tone: 'danger',
          title: 'Arquivo inválido',
          description: 'Envie o JSON exportado pelo One Page Dungeon.',
        });
      else if (error instanceof Error && !('code' in error))
        toast({ tone: 'danger', title: 'Não deu para importar', description: error.message });
      else fail(`A ${words.dungeon} não foi importada`, error);
    } finally {
      setBusy(false);
      if (dungeonInputRef.current) dungeonInputRef.current.value = '';
    }
  };

  const createGeneratedDungeon = async () => {
    setBusy(true);
    const client = getSupabaseBrowserClient();
    try {
      const dungeon = generateDungeon(dungeonSeed, dungeonSize);
      const title = dungeon.title.replace(
        /^Masmorra/,
        words.dungeon.charAt(0).toUpperCase() + words.dungeon.slice(1),
      );
      const mapId = await createSessionMap(client, {
        campaignId,
        sessionId: newSessionId,
        name: title,
        cols: dungeon.cols,
        rows: dungeon.rows,
        showGrid: true,
      });
      await updateSessionMap(client, mapId, {
        walls: dungeon.walls.map(([x1, y1, x2, y2]) => [x1, y1, x2, y2, 'stone'] as Wall),
        fogEnabled: true,
        lineOfSight: true,
        drawings: [
          ...dungeon.labels.map((label) => ({
            type: 'note' as const,
            x: label.x,
            y: label.y,
            text: label.ref,
            color: DRAWING_COLORS[0],
          })),
          ...dungeon.doors.map((door) => ({
            type: 'icon' as const,
            x: Math.floor(door.x),
            y: Math.floor(door.y),
            icon: door.secret ? ('secret-door' as const) : ('door' as const),
            color: DRAWING_COLORS[0],
          })),
        ],
      });
      await reloadMaps();
      setSelectedId(mapId);
      toast({
        tone: 'success',
        title: `“${title}” criada.`,
        description: `${dungeon.labels.length} salas numeradas, ${dungeon.doors.length} portas, névoa e linha de visão ligadas.`,
      });
    } catch (error) {
      fail(`A ${words.dungeon} não foi gerada`, error);
    } finally {
      setBusy(false);
    }
  };

  const createMap = async () => {
    const name = newName.trim();
    if (!name || newGrid === null) return;
    setBusy(true);
    try {
      const mapId = await createSessionMap(getSupabaseBrowserClient(), {
        campaignId,
        sessionId: newSessionId,
        name,
        showGrid: newGrid === 'grid',
      });
      setNewName('');
      setNewGrid(null);
      await reloadMaps();
      setSelectedId(mapId);
    } catch (error) {
      fail('O mapa não foi criado', error);
    } finally {
      setBusy(false);
    }
  };

  const uploadImage = async (original: File) => {
    if (!map) return;
    setBusy(true);
    const client = getSupabaseBrowserClient();
    let uploadedPath: string | null = null;
    let saved = false;
    try {
      const prepared = await prepareImage(original, 'map');
      if (!prepared.ok) {
        toast({ tone: 'danger', title: 'Imagem recusada', description: prepared.message });
        return;
      }
      const path = campaignMapPath(
        campaignId,
        `${crypto.randomUUID()}.${IMAGE_EXTENSIONS[prepared.mimeType]}`,
      );
      uploadedPath = path;
      const bucket = client.storage.from(CAMPAIGN_MEDIA_BUCKET);
      const { error } = await bucket.upload(path, prepared.file, {
        contentType: prepared.mimeType,
        upsert: false,
      });
      if (error) throw error;
      // Nova camada no canto de cima, com a largura do mapa; o mestre arrasta e ajusta.
      const layers = [...map.images, { path, x: 0, y: 0, width: map.cols }];
      // Sem grid, a primeira imagem É o mapa: ele toma a forma dela e nada sobra em volta.
      const full = !map.showGrid && map.images.length === 0;
      const rows = full ? await imageRows(URL.createObjectURL(prepared.file), map.cols) : null;
      await track(() =>
        updateSessionMap(client, map.id, { images: layers, ...(rows ? { rows } : {}) }),
      );
      saved = true;
      setSelectedLayer(full ? null : layers.length - 1);
      setTool(full ? 'move' : 'image');
      toast({
        tone: 'success',
        title: 'Imagem adicionada ao mapa.',
        description: full
          ? 'Sem grid: a imagem ocupa o mapa inteiro. Dá para ligar o grid depois, em Configurações deste mapa.'
          : 'Com a ferramenta "Imagem", arraste para posicionar e ajuste a largura até os quadrados combinarem (1 quadrado = 1,5 m).',
      });
      reload();
    } catch (error) {
      if (uploadedPath && !saved)
        await client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove([uploadedPath]);
      fail('A imagem não foi enviada', error);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  /** Faz o mapa ter o tamanho da imagem: sem faixa vazia em volta (o normal no mapa sem grid). */
  const fitToImage = async (extra: { showGrid?: boolean } = {}) => {
    const layer = map?.images[selectedLayer ?? 0] ?? map?.images[0];
    const url = layer ? layerUrls[layer.path] : undefined;
    if (!map || !layer || !url) {
      if (Object.keys(extra).length) patchMap(extra);
      return;
    }
    const rows = await imageRows(url, map.cols, layer.rotation);
    patchMap({
      ...extra,
      ...(rows ? { rows } : {}),
      images: map.images.map((entry) =>
        entry === layer
          ? {
              ...entry,
              x: 0,
              y: 0,
              // De lado, quem ocupa a largura do mapa é a altura da imagem.
              width:
                layer.rotation === 90 || layer.rotation === 270 ? (rows ?? map.cols) : map.cols,
            }
          : entry,
      ),
    });
  };

  const toggleActive = async () => {
    if (!map) return;
    if (!map.isActive) {
      const summary = mapRevealSummary(map, tokens, party);
      const other = maps.find((entry) => entry.isActive && entry.id !== map.id);
      const ok = await confirm({
        title: `Mostrar “${map.name}” aos jogadores?`,
        description: (
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              Todos os jogadores passam a ver este mapa
              {other ? `, no lugar de “${other.name}”` : ''}. {summary.background}
            </li>
            <li>
              {summary.shown.length
                ? `Tokens que aparecem, com nome e foto: ${summary.shown.join(', ')}.`
                : 'Nenhum token aparece.'}
            </li>
            {summary.hidden.length ? (
              <li>Continuam ocultos: {summary.hidden.join(', ')}.</li>
            ) : null}
            <li>Suas anotações secretas e a legenda das salas não aparecem.</li>
          </ul>
        ),
        confirmLabel: 'Mostrar aos jogadores',
        tone: 'primary',
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const client = getSupabaseBrowserClient();
      await setActiveMap(client, campaignId, map.isActive ? null : map.id);
      // Posições iniciais: os tokens dos jogadores preparados ocultos aparecem ao mostrar o mapa.
      const prepared = map.isActive
        ? []
        : tokens.filter((entry) => entry.isHidden && isPartyToken(entry, party));
      await Promise.all(
        prepared.map((entry) => updateMapToken(client, entry.id, { isHidden: false })),
      );
      toast({
        tone: 'success',
        title: map.isActive
          ? 'Mapa escondido dos jogadores.'
          : 'Mapa ativo: os jogadores já estão vendo.',
        description: prepared.length
          ? `${prepared.length} ${prepared.length === 1 ? 'personagem apareceu' : 'personagens apareceram'} na posição que você marcou.`
          : undefined,
      });
      await reloadMaps();
      reload();
    } catch (error) {
      fail('O mapa não foi ativado', error);
    } finally {
      setBusy(false);
    }
  };

  const removeMap = async () => {
    if (!map) return;
    const ok = await confirm({
      title: 'Apagar o mapa?',
      description: `"${map.name}" e os tokens dele serão apagados.`,
      confirmLabel: 'Apagar',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const client = getSupabaseBrowserClient();
      const media = [
        map.imagePath,
        ...map.images.map((layer) => layer.path),
        ...tokens.map((token) => token.imagePath),
      ];
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
      pendingPatch.current = null;
      await deleteSessionMap(client, map.id);
      await removeUnusedMapMedia(client, media);
      const rest = maps.filter((entry) => entry.id !== map.id && entry.sessionId === newSessionId);
      openMap(firstMap(rest, newSessionId));
      await reloadMaps();
    } catch (error) {
      fail('O mapa não foi apagado', error);
    } finally {
      setBusy(false);
    }
  };

  // Evita o mesmo token entrar duas vezes num clique só (a lista pode avisar a escolha duas vezes).
  const adding = useRef<string | null>(null);
  const addToken = async ({
    copyImage,
    imageFile,
    ...input
  }: {
    kind: MapToken['kind'];
    characterId?: string;
    creatureId?: string;
    label: string;
    size: TokenSize;
    isHidden?: boolean;
    copyImage?: string | null;
    imageFile?: File | null;
  }) => {
    if (!map) return;
    const key = `${input.kind}:${input.characterId ?? input.creatureId ?? input.label}`;
    if (adding.current === key) return;
    // O mesmo personagem/NPC duas vezes no mapa só se o mestre pedir (capangas iguais, por exemplo).
    const twin = tokens.find(
      (entry) =>
        (input.characterId && entry.characterId === input.characterId) ||
        (input.creatureId && entry.creatureId === input.creatureId),
    );
    if (
      twin &&
      !(await confirm({
        title: `${twin.label} já está neste mapa`,
        description:
          'Colocar outro token igual? Útil para vários capangas do mesmo tipo; para mover o que já está lá, é só arrastá-lo.',
        confirmLabel: 'Colocar outro',
      }))
    )
      return;
    adding.current = key;
    // Começa no centro do mapa; o mestre arrasta para o lugar.
    const side = tokenSizeSquares[input.size];
    const x = Math.max(0, Math.floor((map.cols - side) / 2));
    const y = Math.max(0, Math.floor((map.rows - side) / 2));
    try {
      const client = getSupabaseBrowserClient();
      const tokenId = await addMapToken(client, {
        mapId: map.id,
        campaignId,
        ...input,
        isHidden: input.isHidden ?? addHidden,
        x,
        y,
      });
      // NPC com ficha: os jogadores não leem a ficha, então a foto vai copiada para o token
      // (só nome e foto chegam a eles).
      if (copyImage) {
        const path = campaignMapPath(
          campaignId,
          `token-${crypto.randomUUID()}.${copyImage.split('.').pop() ?? 'webp'}`,
        );
        const { error } = await client.storage.from(CAMPAIGN_MEDIA_BUCKET).copy(copyImage, path);
        if (!error) await updateMapToken(client, tokenId, { imagePath: path });
      }
      // Token rápido: a imagem escolhida já vai junto.
      if (imageFile)
        await uploadTokenImage({ id: tokenId, imagePath: null } as MapToken, imageFile);
      reload();
    } catch (error) {
      fail('O token não foi adicionado', error);
    } finally {
      adding.current = null;
    }
  };

  const token = tokens.find((entry) => entry.id === selectedToken) ?? null;
  const addHidden = addHiddenChoice ?? !map?.isActive;

  // Em combate, o mapa mostrado segue o personagem da vez (opção da campanha).
  useEffect(() => {
    let active = true;
    getMapFollowsTurn(getSupabaseBrowserClient(), campaignId)
      .then((value) => {
        if (active) setFollowsTurn(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [campaignId]);
  const lastTurnCharacter = useRef<string | null>(null);
  const followTurn = useCallback(async () => {
    if (!followsTurn || !canManage) return;
    const client = getSupabaseBrowserClient();
    const turn = await getCampaignTurn(client, campaignId).catch(() => null);
    const characterId = turn && turn.status === 'active' ? turn.activeCharacterId : null;
    if (!characterId || characterId === lastTurnCharacter.current) return;
    lastTurnCharacter.current = characterId;
    const mapIds = await mapsWithCharacter(client, campaignId, characterId).catch(
      () => [] as string[],
    );
    if (mapIds.length === 0) return;
    const current = maps.find((entry) => entry.isActive);
    // Entre vários mapas com o personagem, prefere os da mesma sessão do mapa mostrado.
    const target =
      mapIds.find(
        (id) => maps.find((entry) => entry.id === id)?.sessionId === current?.sessionId,
      ) ?? mapIds[0]!;
    if (current?.id === target) return;
    await setActiveMap(client, campaignId, target);
    const next = maps.find((entry) => entry.id === target);
    if (next) openMap(next);
    else setSelectedId(target);
    await reloadMaps();
  }, [followsTurn, canManage, campaignId, maps, openMap, reloadMaps]);
  useRealtimeRefresh(
    `mapa-turno:${campaignId}`,
    [{ table: 'campaign_turns', filter: `campaign_id=eq.${campaignId}` }],
    () => void followTurn(),
    followsTurn && canManage,
  );

  const onMap = new Set(tokens.map((entry) => entry.characterId).filter(Boolean));

  return (
    <Card>
      {confirmDialog}
      <CardHeader
        icon={<MapIcon className="h-5 w-5" aria-hidden="true" />}
        title="Mapa da sessão"
        description="Cada quadrado = 1,5 m. Token é a peça de cada personagem no mapa. Os jogadores só veem o mapa que você mostrar, e movem só o próprio token."
        action={map ? <LiveBadge status={live} /> : undefined}
      />
      <div className="flex flex-wrap items-end gap-2">
        <SelectField
          id={`${id}-sessao`}
          label="1. Sessão"
          value={newSessionId}
          onChange={(event) => {
            const next = event.target.value;
            setNewSessionId(next);
            const inSession = maps.filter((entry) => entry.sessionId === next);
            setSelectedId(
              inSession.find((entry) => entry.isActive)?.id ?? inSession[0]?.id ?? null,
            );
          }}
          className="min-w-48"
        >
          {sessions.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {sessionLabel(entry)} · {entry.title}
            </option>
          ))}
        </SelectField>
        {sessionMaps.length ? (
          <SelectField
            id={`${id}-mapa`}
            label="2. Mapa desta sessão"
            value={selectedId ?? ''}
            onChange={(event) => setSelectedId(event.target.value || null)}
            className="min-w-64"
          >
            {sessionMaps.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
                {entry.isActive ? ' (os jogadores veem)' : ''}
              </option>
            ))}
          </SelectField>
        ) : (
          <p className="pb-2 text-sm text-fg-muted">Nenhum mapa preparado para esta sessão.</p>
        )}
        {canManage && map ? (
          <>
            <Button
              variant={map.isActive ? 'secondary' : 'primary'}
              icon={<Radio className="h-4 w-4" aria-hidden="true" />}
              loading={busy}
              onClick={() => void toggleActive()}
            >
              {map.isActive ? 'Esconder dos jogadores' : 'Mostrar aos jogadores'}
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(event) =>
                event.target.files?.[0] && void uploadImage(event.target.files[0])
              }
            />
            <Button
              variant="secondary"
              icon={<ImageUp className="h-4 w-4" aria-hidden="true" />}
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              Adicionar imagem
            </Button>
          </>
        ) : null}
      </div>
      {map ? (
        <div className="mt-4 flex flex-col gap-4">
          <div
            className="flex flex-wrap items-center gap-1"
            role="toolbar"
            aria-label="Ferramentas do mapa"
          >
            {TOOLS.filter((entry) => canManage || entry.tool === 'move' || entry.tool === 'ruler')
              .filter(
                (entry) => map.fogEnabled || (entry.tool !== 'reveal' && entry.tool !== 'hide'),
              )
              .map((entry) => (
                <Button
                  key={entry.tool}
                  size="sm"
                  className="min-h-11"
                  variant={tool === entry.tool ? 'primary' : 'secondary'}
                  icon={entry.icon}
                  aria-pressed={tool === entry.tool}
                  onClick={() => setTool(entry.tool)}
                >
                  {entry.tool === 'area' ? words.area : entry.label}
                </Button>
              ))}
            {canManage && map.fogEnabled ? (
              <>
                <Button
                  size="sm"
                  className="min-h-11"
                  variant="ghost"
                  onClick={async () => {
                    if (
                      !map.isActive ||
                      (await confirm({
                        title: 'Tirar toda a névoa?',
                        description: `Os jogadores estão vendo “${map.name}” e passam a ver a imagem inteira. Tokens ocultos continuam ocultos.`,
                        confirmLabel: 'Revelar tudo',
                        tone: 'primary',
                      }))
                    )
                      patchMap({ fogRevealed: [[0, 0, map.cols, map.rows]] });
                  }}
                >
                  Revelar tudo
                </Button>
                <Button
                  size="sm"
                  className="min-h-11"
                  variant="ghost"
                  onClick={() => patchMap({ fogRevealed: [] })}
                >
                  Cobrir tudo
                </Button>
              </>
            ) : null}
            {canManage && map.areas.length ? (
              <Button
                size="sm"
                className="min-h-11"
                variant="ghost"
                onClick={() => patchMap({ areas: [] })}
              >
                Limpar áreas
              </Button>
            ) : null}
            {canManage && map.drawings.some((drawing) => drawing.type === 'texture') ? (
              <Button
                size="sm"
                className="min-h-11"
                variant="ghost"
                onClick={async () => {
                  if (
                    await confirm({
                      title: 'Apagar toda a textura do chão?',
                      description:
                        'Tira a pedra, terra, madeira, grama e água pintadas em todos os quadrados. Desenhos, anotações e paredes ficam.',
                      confirmLabel: 'Apagar textura',
                    })
                  )
                    patchMap({
                      drawings: map.drawings.filter((drawing) => drawing.type !== 'texture'),
                    });
                }}
              >
                Limpar texturas
              </Button>
            ) : null}
            {canManage && map.walls.length ? (
              <Button
                size="sm"
                className="min-h-11"
                variant="ghost"
                onClick={async () => {
                  if (await confirm({ title: 'Apagar todas as paredes?', confirmLabel: 'Apagar' }))
                    patchMap({ walls: [] });
                }}
              >
                Limpar paredes
              </Button>
            ) : null}
            <span className="ml-auto">
              <ZoomControls zoom={zoom} setZoom={setZoom} />
            </span>
          </div>
          {tool === 'image' ? (
            <p className="text-xs text-fg-muted">
              Arraste uma imagem para posicioná-la dentro da grade; a largura fica em Configurações
              deste mapa, abaixo.
            </p>
          ) : null}
          {tool === 'ruler' ? (
            <p className="text-xs text-fg-muted">
              Arraste de um quadrado a outro para medir (diagonal pela regra do sistema).
            </p>
          ) : null}
          {tool === 'area' ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Forma da área">
                {MAP_AREA_KINDS.map((entry) => (
                  <Button
                    key={entry.kind}
                    size="sm"
                    variant={areaKind === entry.kind ? 'primary' : 'ghost'}
                    role="radio"
                    aria-checked={areaKind === entry.kind}
                    onClick={() => setAreaKind(entry.kind)}
                  >
                    {entry.label}
                  </Button>
                ))}
              </div>
              <p className="text-xs text-fg-muted">
                Arraste a partir de um canto de quadrado (círculo: comece no meio do quadrado para
                centrá-lo nele): o tamanho segue de 1,5 em 1,5 m e os quadrados atingidos ficam
                destacados. Todos veem as áreas que você coloca.
              </p>
            </div>
          ) : null}
          {tool === 'draw' || tool === 'note' || tool === 'icon' ? (
            <div className="flex flex-wrap items-center gap-3">
              {tool === 'icon' ? (
                <SelectField
                  id={`${id}-icone`}
                  label="Ícone"
                  value={selectedIcon}
                  onChange={(event) => setSelectedIcon(event.target.value as MapIconKind)}
                >
                  {MAP_ICON_KINDS.map((icon) => (
                    <option key={icon} value={icon}>
                      {ICON_LABELS[icon]}
                    </option>
                  ))}
                </SelectField>
              ) : null}
              <div className="flex gap-1.5" role="radiogroup" aria-label="Cor">
                {DRAWING_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    role="radio"
                    aria-checked={drawColor === color}
                    aria-label={`Cor ${color}`}
                    onClick={() => setDrawColor(color)}
                    className={cx(
                      'h-6 w-6 rounded-full border',
                      drawColor === color ? 'ring-2 ring-parchment-300' : 'border-line-strong',
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <CheckboxField
                id={`${id}-segredo`}
                label="Só eu vejo (armadilhas, segredos)"
                checked={drawSecret}
                onChange={(event) => setDrawSecret(event.target.checked)}
              />
              <p className="text-xs text-fg-muted">
                {tool === 'draw'
                  ? 'Arraste para desenhar.'
                  : tool === 'icon'
                    ? 'Clique em um quadrado para colocar; use Mover para arrastar ou Apagar desenho para remover.'
                    : 'Clique no mapa para escrever uma anotação.'}
              </p>
            </div>
          ) : null}
          {tool === 'texture' ? (
            <div className="flex flex-wrap items-end gap-3">
              <SelectField
                id={`${id}-textura`}
                label="Textura do chão"
                value={floorTexture}
                onChange={(event) => setFloorTexture(event.target.value as FloorTexture)}
              >
                {FLOOR_TEXTURES.map((texture) => (
                  <option key={texture} value={texture}>
                    {TEXTURE_LABELS[texture]}
                  </option>
                ))}
              </SelectField>
              <p className="text-xs text-fg-muted">
                Arraste sobre os quadrados. A pintura é compactada em retângulos leves e aparece no
                site e no app. Para tirar, use <strong>Apagar textura</strong> (arraste sobre os
                quadrados) ou <strong>Limpar texturas</strong>.
              </p>
              <Button
                size="sm"
                variant="secondary"
                icon={<Eraser className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setTool('erase-texture')}
              >
                Apagar textura
              </Button>
            </div>
          ) : null}
          {tool === 'erase-texture' ? (
            <p className="text-xs text-fg-muted">
              Arraste sobre os quadrados para tirar a textura do chão deles (vale também para a
              pintura já salva). Desenhos, anotações e paredes não são afetados.
            </p>
          ) : null}
          {tool === 'erase-drawing' ? (
            <p className="text-xs text-fg-muted">
              Clique num traço, ícone ou anotação, ou arraste por cima, para apagar. A textura do
              chão sai com <strong>Apagar textura</strong>; paredes, com{' '}
              <strong>Apagar parede</strong>.
            </p>
          ) : null}
          {tool === 'erase-wall' ? (
            <p className="text-xs text-fg-muted">
              Clique numa parede (ou arraste por cima de várias) para apagar, ou use{' '}
              <strong>Limpar paredes</strong> para tirar todas.
            </p>
          ) : null}
          {tool === 'light' ? (
            <div className="flex flex-wrap items-end gap-3">
              <SelectField
                id={`${id}-tipo-luz`}
                label="Fonte de luz"
                value={lightKind}
                onChange={(event) => setLightKind(event.target.value as MapLightKind)}
              >
                {MAP_LIGHT_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {mapLightLabels[kind]}
                  </option>
                ))}
              </SelectField>
              <p className="text-xs text-fg-muted">
                Clique no mapa para colocar. Tocha: clareia bem até 4 quadrados e fraco até 8.
                Lanterna: bem até 6 e fraco até 12.
              </p>
              {map.lights.map((light) => (
                <Button
                  key={light.id}
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    patchMap({ lights: map.lights.filter((entry) => entry.id !== light.id) })
                  }
                >
                  Tirar {mapLightLabels[light.kind]} ({light.x}, {light.y})
                </Button>
              ))}
            </div>
          ) : null}
          {tool === 'room' ? (
            <p className="text-xs text-fg-muted">
              Clique numa sala: o próximo número ({nextRoomNumber()}) aparece para todos e a
              descrição fica na legenda, só para você.
            </p>
          ) : null}
          {tool === 'wall' ? (
            <div className="flex flex-col gap-2">
              <div
                className="flex flex-wrap gap-1.5"
                role="radiogroup"
                aria-label="Estilo da parede"
              >
                {WALL_STYLES.map((style) => (
                  <Button
                    key={style.id}
                    size="sm"
                    variant={wallStyle === style.id ? 'primary' : 'ghost'}
                    role="radio"
                    aria-checked={wallStyle === style.id}
                    onClick={() => setWallStyle(style.id)}
                  >
                    {style.label}
                  </Button>
                ))}
              </div>
              <p className="text-xs text-fg-muted">
                Clique em dois cantos de quadrado para desenhar uma parede. Todas bloqueiam a linha
                de visão, menos a grade de ferro; a invisível só você vê.
              </p>
            </div>
          ) : null}
          {tool === 'reveal' || tool === 'hide' ? (
            <p className="text-xs text-fg-muted">
              Arraste sobre os quadrados para {tool === 'reveal' ? 'revelar' : 'cobrir'} a área.
            </p>
          ) : null}

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
            <div
              ref={boardAreaRef}
              className={cx('relative bg-canvas', fullscreen && 'fixed inset-0 z-[70] p-2')}
            >
              <StageSlot />
              <Button
                size="sm"
                variant="secondary"
                className="absolute top-2 right-2 z-10 shadow"
                icon={
                  fullscreen ? (
                    <Shrink className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Expand className="h-4 w-4" aria-hidden="true" />
                  )
                }
                onClick={toggleFullscreen}
              >
                {fullscreen ? 'Sair da tela cheia (Esc)' : 'Tela cheia'}
              </Button>
              {activeTokenId ? (
                <Button
                  size="sm"
                  variant="secondary"
                  className="absolute top-12 right-2 z-10 shadow"
                  onClick={centerActiveToken}
                >
                  Centralizar na vez
                </Button>
              ) : null}
              <div
                ref={scrollRef}
                className={cx(
                  'flex overflow-auto rounded-md border border-line',
                  fullscreen ? 'h-[calc(100vh-1rem)]' : 'h-[calc(100vh-14rem)] min-h-[28rem]',
                )}
              >
                <div className="m-auto">
                  <MapBoard
                    systemId={systemId}
                    map={map}
                    tokens={tokens}
                    imageUrl={imageUrl}
                    tokenImages={tokenImages}
                    tokenSpeeds={tokenSpeeds}
                    freeMovement={!inCombat}
                    activeTokenId={activeTokenId}
                    layerUrls={layerUrls}
                    selectedLayer={selectedLayer}
                    onSelectLayer={setSelectedLayer}
                    onMoveLayer={(index, x, y) =>
                      patchMap({
                        images: map.images.map((layer, position) =>
                          position === index ? { ...layer, x, y } : layer,
                        ),
                      })
                    }
                    wallStyle={wallStyle}
                    isGm
                    myCharacterId={null}
                    zoom={zoom}
                    tool={canManage ? tool : 'move'}
                    selectedTokenId={selectedToken}
                    onSelectToken={setSelectedToken}
                    onMoveToken={(moved, x, y) => canManage && patchToken(moved, { x, y })}
                    onPaintFog={(area, reveal) =>
                      patchMap({ fogRevealed: paintFog(map.fogRevealed, area, reveal) })
                    }
                    onAddWall={(wall) => patchMap({ walls: [...map.walls, wall] })}
                    onRemoveWall={(index) =>
                      patchMap({ walls: map.walls.filter((_, position) => position !== index) })
                    }
                    areaKind={areaKind}
                    drawColor={drawColor}
                    selectedIcon={selectedIcon}
                    floorTexture={floorTexture}
                    lightKind={lightKind}
                    secretDrawings={secrets}
                    onAddArea={(shape) => patchMap({ areas: [...map.areas, shape] })}
                    onAddDrawing={addDrawing}
                    onPaintTexture={(area, texture) =>
                      patchMap({ drawings: paintMapTexture(map.drawings, area, texture) })
                    }
                    onAddLight={(x, y, kind) =>
                      patchMap({
                        lights: [
                          ...map.lights,
                          {
                            id: crypto.randomUUID(),
                            kind,
                            x,
                            y,
                            brightRadius: kind === 'torch' ? 4 : 6,
                            dimRadius: kind === 'torch' ? 8 : 12,
                          },
                        ],
                      })
                    }
                    onRequestNote={(point) => {
                      setNoteText('');
                      setNoteAt(point);
                    }}
                    onMoveDrawing={(index, secret, x, y) => {
                      const move = (list: MapDrawing[]) =>
                        list.map((drawing, position) =>
                          position === index && (drawing.type === 'note' || drawing.type === 'icon')
                            ? { ...drawing, x, y }
                            : drawing,
                        );
                      if (secret) saveSecrets(move(secrets));
                      else patchMap({ drawings: move(map.drawings) });
                    }}
                    onDrawingMenu={
                      canManage
                        ? (index, secret, x, y) => setDrawingMenu({ index, secret, x, y })
                        : undefined
                    }
                    onRemoveDrawing={(index, secret) =>
                      secret
                        ? saveSecrets(secrets.filter((_, position) => position !== index))
                        : patchMap({
                            drawings: map.drawings.filter((_, position) => position !== index),
                          })
                    }
                  />
                </div>
              </div>
            </div>

            {canManage ? (
              <aside className="flex flex-col gap-4">
                {token ? (
                  <section
                    className="flex flex-col gap-2 rounded-md border border-parchment-300/40 p-3"
                    aria-label="Token selecionado"
                  >
                    <TextField
                      id={`${id}-rotulo`}
                      label="Nome no token"
                      maxLength={80}
                      value={token.label}
                      onChange={(event) => patchToken(token, { label: event.target.value })}
                    />
                    <SelectField
                      id={`${id}-porte`}
                      label="Tamanho"
                      value={token.size}
                      onChange={(event) =>
                        patchToken(token, { size: event.target.value as TokenSize })
                      }
                    >
                      {TOKEN_SIZES.map((size) => (
                        <option key={size} value={size}>
                          {sizeLabels[size]} ({tokenSizeSquares[size]}×{tokenSizeSquares[size]})
                        </option>
                      ))}
                    </SelectField>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={tokenInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(event) =>
                          event.target.files?.[0] &&
                          void uploadTokenImage(token, event.target.files[0])
                        }
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<ImageUp className="h-4 w-4" aria-hidden="true" />}
                        onClick={() => tokenInputRef.current?.click()}
                      >
                        {token.imagePath ? 'Trocar imagem' : 'Imagem do token'}
                      </Button>
                      {token.imagePath ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void removeTokenImage(token)}
                        >
                          Tirar imagem
                        </Button>
                      ) : null}
                    </div>
                    <p className="text-xs text-fg-muted">
                      Sem imagem própria, o token usa a foto do personagem ou a imagem da criatura.
                    </p>
                    <div className="flex flex-col gap-2 rounded-md border border-line p-2">
                      <p className="text-xs font-medium text-fg">Condições</p>
                      <div className="flex flex-wrap gap-1">
                        {token.conditions.map((condition) => {
                          const definition = MAP_CONDITIONS.find(
                            (entry) => entry.key === condition.key,
                          );
                          return (
                            <Button
                              key={condition.key}
                              size="sm"
                              variant="ghost"
                              title={definition?.description}
                              onClick={() =>
                                patchToken(token, {
                                  conditions: token.conditions.filter(
                                    (entry) => entry.key !== condition.key,
                                  ),
                                })
                              }
                            >
                              {definition?.icon} {definition?.name}
                              {condition.level ? ` ${condition.level}` : ''}
                              {condition.rounds ? ` · ${condition.rounds}` : ''} ×
                            </Button>
                          );
                        })}
                      </div>
                      <SelectField
                        id={`${id}-condicao-token`}
                        label="Nova condição"
                        value={tokenCondition}
                        onChange={(event) =>
                          setTokenCondition(event.target.value as MapConditionKey)
                        }
                      >
                        {conditionOptions.map((condition) => (
                          <option key={condition.key} value={condition.key}>
                            {condition.icon} {condition.name}
                          </option>
                        ))}
                      </SelectField>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1 text-xs text-fg-secondary">
                          Rodadas (vazio = até remover)
                          <NumberInput
                            value={tokenConditionRounds}
                            min={1}
                            max={10000}
                            onCommit={setTokenConditionRounds}
                          />
                        </label>
                        {tokenCondition === 'exhaustion' ? (
                          <label className="flex flex-col gap-1 text-xs text-fg-secondary">
                            Nível de exaustão
                            <NumberInput
                              value={tokenConditionLevel}
                              min={1}
                              max={6}
                              onCommit={(value) => setTokenConditionLevel(value ?? 1)}
                            />
                          </label>
                        ) : null}
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const next = token.conditions.filter(
                            (condition) => condition.key !== tokenCondition,
                          );
                          next.push({
                            key: tokenCondition,
                            ...(tokenConditionRounds ? { rounds: tokenConditionRounds } : {}),
                            ...(tokenCondition === 'exhaustion'
                              ? { level: tokenConditionLevel }
                              : {}),
                          });
                          patchToken(token, { conditions: next });
                        }}
                      >
                        Aplicar condição
                      </Button>
                    </div>
                    {token.kind === 'character' ? (
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1 text-xs text-fg-secondary">
                          Alcance da visão (0 = sem limite)
                          <NumberInput
                            value={token.visionRadius}
                            min={0}
                            max={200}
                            onCommit={(value) => patchToken(token, { visionRadius: value ?? 0 })}
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-xs text-fg-secondary">
                          Visão no escuro (quadrados)
                          <NumberInput
                            value={token.darkvisionRadius}
                            min={0}
                            max={200}
                            onCommit={(value) =>
                              patchToken(token, { darkvisionRadius: value ?? 0 })
                            }
                          />
                        </label>
                      </div>
                    ) : null}
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1 text-xs text-fg-secondary">
                        Luz plena carregada
                        <NumberInput
                          value={token.lightBrightRadius}
                          min={0}
                          max={200}
                          onCommit={(value) => {
                            const bright = value ?? 0;
                            patchToken(token, {
                              lightBrightRadius: bright,
                              lightDimRadius: Math.max(bright, token.lightDimRadius),
                            });
                          }}
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs text-fg-secondary">
                        Penumbra carregada
                        <NumberInput
                          value={token.lightDimRadius}
                          min={token.lightBrightRadius}
                          max={200}
                          onCommit={(value) =>
                            patchToken(token, {
                              lightDimRadius: Math.max(token.lightBrightRadius, value ?? 0),
                            })
                          }
                        />
                      </label>
                    </div>
                    <CheckboxField
                      id={`${id}-oculto`}
                      label="Oculto dos jogadores"
                      checked={token.isHidden}
                      onChange={async (event) => {
                        const isHidden = event.target.checked;
                        if (
                          isHidden ||
                          !map.isActive ||
                          isPartyToken(token, party) ||
                          (await confirm({
                            title: `Mostrar “${token.label}” aos jogadores?`,
                            description: `Eles passam a ver no mapa o nome “${token.label}”, a foto e o lugar do token. A ficha e os números continuam só com você.`,
                            confirmLabel: 'Mostrar no mapa',
                            tone: 'primary',
                          }))
                        )
                          patchToken(token, { isHidden });
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                      onClick={() => void removeToken(token)}
                    >
                      Tirar do mapa
                    </Button>
                  </section>
                ) : (
                  <p className="text-xs text-fg-muted">
                    Clique num token para editar; arraste para mover.
                  </p>
                )}

                <section className="flex flex-col gap-2" aria-label="Adicionar tokens">
                  <p className="eyebrow">Adicionar ao mapa</p>
                  <CheckboxField
                    id={`${id}-entrar-oculto`}
                    label="Entrar oculto (só você vê)"
                    description="Bom para preparar posições: os personagens aparecem quando você mostrar o mapa."
                    checked={addHidden}
                    onChange={(event) => setAddHiddenChoice(event.target.checked)}
                  />
                  <p className="text-xs text-fg-muted">
                    Personagens dos jogadores, criaturas da biblioteca e marcadores. Cada um entra
                    no centro do mapa; arraste para o lugar.
                  </p>
                  {characters.length === 0 ? (
                    <p className="text-xs text-fg-muted">
                      Nenhum personagem de jogador na campanha ainda: eles aparecem aqui quando cada
                      jogador vincula o personagem.
                    </p>
                  ) : characters.every((character) => onMap.has(character.id)) ? (
                    <p className="text-xs text-fg-muted">Todos os personagens já estão no mapa.</p>
                  ) : null}
                  <div className="flex flex-wrap gap-1.5">
                    {characters
                      .filter((character) => !onMap.has(character.id))
                      .map((character) => (
                        <Button
                          key={character.id}
                          size="sm"
                          variant="secondary"
                          icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                          onClick={() =>
                            void addToken({
                              kind: 'character',
                              characterId: character.id,
                              label: character.name,
                              size: 'medium',
                            })
                          }
                        >
                          {character.name}
                        </Button>
                      ))}
                  </div>
                  <MobPicker
                    campaignId={campaignId}
                    sessionId={map.sessionId}
                    mobs={[
                      ...creatures.map((creature) => ({
                        kind: 'creature' as const,
                        id: creature.id,
                        name: creature.name,
                        size: creature.size,
                      })),
                      ...npcs
                        .filter((npc) => !onMap.has(npc.id))
                        .map((npc) => ({
                          kind: 'character' as const,
                          id: npc.id,
                          name: npc.name,
                          size: 'medium' as const,
                        })),
                    ]}
                    // NPCs e inimigos sempre entram ocultos: o mestre libera (nome e foto) quando quiser.
                    onAdd={(mob) =>
                      void addToken(
                        mob.kind === 'creature'
                          ? {
                              kind: 'creature',
                              creatureId: mob.id,
                              label: mob.name,
                              size: mob.size,
                              isHidden: true,
                            }
                          : {
                              kind: 'character',
                              characterId: mob.id,
                              label: mob.name,
                              size: mob.size,
                              isHidden: true,
                              copyImage: npcs.find((npc) => npc.id === mob.id)?.imagePath ?? null,
                            },
                      )
                    }
                  />
                  <div className="flex items-end gap-2">
                    <TextField
                      id={`${id}-marcador`}
                      label="Token rápido"
                      placeholder="Ex.: Baú, Guarda"
                      maxLength={80}
                      value={markerLabel}
                      onChange={(event) => setMarkerLabel(event.target.value)}
                    />
                    <input
                      ref={markerImageRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      aria-label="Imagem do token rápido"
                      onChange={(event) => setMarkerImage(event.target.files?.[0] ?? null)}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<ImageUp className="h-4 w-4" aria-hidden="true" />}
                      onClick={() => markerImageRef.current?.click()}
                    >
                      {markerImage ? 'Trocar imagem' : 'Imagem'}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!markerLabel.trim()}
                      onClick={() => {
                        void addToken({
                          kind: 'marker',
                          label: markerLabel.trim(),
                          size: 'medium',
                          imageFile: markerImage,
                        });
                        setMarkerLabel('');
                        setMarkerImage(null);
                        if (markerImageRef.current) markerImageRef.current.value = '';
                      }}
                    >
                      Pôr
                    </Button>
                  </div>
                  {markerImage ? (
                    <p className="text-xs text-fg-muted">Imagem: {markerImage.name}</p>
                  ) : null}
                </section>
                <CheckboxField
                  id={`${id}-segue-turno`}
                  label="No combate, o mapa segue o turno"
                  description="Na vez de cada personagem, os jogadores veem o mapa onde está o token dele. Desligado, você troca o mapa à mão."
                  checked={followsTurn}
                  onChange={(event) => {
                    const value = event.target.checked;
                    setFollowsTurn(value);
                    lastTurnCharacter.current = null;
                    setMapFollowsTurn(getSupabaseBrowserClient(), campaignId, value).catch(
                      (error: unknown) => fail('A opção não foi salva', error),
                    );
                  }}
                />
                <CheckboxField
                  id={`${id}-centraliza-turno`}
                  label="Centralizar a câmera na vez"
                  description="Ao trocar o turno, leva a câmera até o token do combatente atual."
                  checked={centerFollowsTurn}
                  onChange={(event) => {
                    setCenterFollowsTurn(event.target.checked);
                    centeredTurn.current = null;
                  }}
                />
                <p className={cx('flex items-center gap-1.5 text-xs text-fg-muted')}>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Tokens ocultos aparecem meio
                  transparentes só para você.
                </p>
              </aside>
            ) : null}
          </div>
        </div>
      ) : maps.length === 0 ? (
        <p className="mt-3 text-sm text-fg-muted">
          Nenhum mapa nesta sessão. Crie um, envie a imagem e ajuste a grade.
        </p>
      ) : null}
      {canManage && map ? (
        <details className="mt-4 rounded-lg border border-line p-3">
          <summary className="cursor-pointer font-medium text-fg">
            Configurações deste mapa
            <span className="ml-2 text-sm font-normal text-fg-muted">
              grid, tamanho, imagens, névoa, luz, clima e nome
            </span>
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            <div className="flex flex-wrap items-end gap-2">
              <form
                className="flex items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const name = mapName.trim();
                  if (name && name !== map.name) {
                    patchMap({ name });
                    setMaps((current) =>
                      current.map((entry) => (entry.id === map.id ? { ...entry, name } : entry)),
                    );
                  }
                }}
              >
                <TextField
                  id={`${id}-renomear`}
                  label="Nome do mapa"
                  maxLength={80}
                  value={mapName}
                  onChange={(event) => setNameDraft({ mapId: map.id, value: event.target.value })}
                />
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={!mapName.trim() || mapName.trim() === map.name}
                >
                  Renomear
                </Button>
              </form>
              <Button
                variant="ghost"
                icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                disabled={busy}
                onClick={() => void removeMap()}
              >
                Apagar mapa
              </Button>
            </div>
            <div className="max-w-2xl">
              <GridChoice
                id={`${id}-grid-atual`}
                legend="Este mapa tem quadradinhos (grid)?"
                value={map.showGrid ? 'grid' : 'livre'}
                onChange={(next) => {
                  if (next === 'grid') patchMap({ showGrid: true });
                  else if (map.images.length === 1) void fitToImage({ showGrid: false });
                  else patchMap({ showGrid: false });
                }}
              />
            </div>
            <fieldset className="grid grid-cols-1 gap-3 rounded-md border border-line p-3 sm:grid-cols-3 lg:grid-cols-6">
              <legend className="px-1 text-xs text-fg-muted">Ajuste da imagem e da grade</legend>
              <div className="flex flex-col gap-2 sm:col-span-3 lg:col-span-6">
                {map.images.length === 0 ? (
                  <p className="text-xs text-fg-muted">
                    Sem imagem: use “Adicionar imagem”. Dá para pôr várias e arrastar cada uma com a
                    ferramenta “Imagem”.
                  </p>
                ) : (
                  <div className="flex flex-wrap items-end gap-3">
                    <SelectField
                      id={`${id}-camada`}
                      label="Imagem selecionada"
                      value={selectedLayer === null ? '' : String(selectedLayer)}
                      onChange={(event) => {
                        setSelectedLayer(
                          event.target.value === '' ? null : Number(event.target.value),
                        );
                        setTool('image');
                      }}
                      className="min-w-40"
                    >
                      <option value="">Escolha…</option>
                      {map.images.map((_, index) => (
                        <option key={index} value={index}>
                          Imagem {index + 1}
                          {index === map.images.length - 1 && map.images.length > 1
                            ? ' (por cima)'
                            : ''}
                        </option>
                      ))}
                    </SelectField>
                    {selectedLayer !== null && map.images[selectedLayer] ? (
                      <>
                        <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs text-fg-secondary">
                          Largura:{' '}
                          {map.images[selectedLayer].width.toLocaleString('pt-BR', {
                            maximumFractionDigits: 1,
                          })}{' '}
                          quadrados
                          <input
                            type="range"
                            min={1}
                            max={Math.max(200, map.cols * 3)}
                            step={0.25}
                            value={map.images[selectedLayer].width}
                            onChange={(event) =>
                              patchMap(
                                {
                                  images: map.images.map((layer, index) =>
                                    index === selectedLayer
                                      ? { ...layer, width: Number(event.target.value) }
                                      : layer,
                                  ),
                                },
                                400,
                              )
                            }
                            className="accent-wine-500"
                          />
                        </label>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
                          onClick={() =>
                            patchMap({
                              images: map.images.map((layer, index) =>
                                index === selectedLayer
                                  ? {
                                      ...layer,
                                      rotation: (((layer.rotation ?? 0) + 90) %
                                        360) as MapImageRotation,
                                    }
                                  : layer,
                              ),
                            })
                          }
                        >
                          Girar 90°
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={selectedLayer === map.images.length - 1}
                          onClick={() => {
                            const layer = map.images[selectedLayer]!;
                            patchMap({
                              images: [
                                ...map.images.filter((_, index) => index !== selectedLayer),
                                layer,
                              ],
                            });
                            setSelectedLayer(map.images.length - 1);
                          }}
                        >
                          Trazer para a frente
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                          onClick={() => void removeLayer(selectedLayer)}
                        >
                          Tirar imagem
                        </Button>
                      </>
                    ) : null}
                  </div>
                )}
              </div>
              <label className="flex flex-col gap-1 text-xs text-fg-secondary">
                Colunas
                <NumberInput
                  value={map.cols}
                  min={4}
                  max={200}
                  onCommit={(value) => value && patchMap({ cols: value })}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-fg-secondary">
                Linhas
                <NumberInput
                  value={map.rows}
                  min={4}
                  max={200}
                  onCommit={(value) => value && patchMap({ rows: value })}
                />
              </label>
              <SelectField
                id={`${id}-iluminacao`}
                label="Iluminação"
                value={map.illumination}
                onChange={(event) =>
                  patchMap({ illumination: event.target.value as SessionMap['illumination'] })
                }
              >
                {MAP_ILLUMINATIONS.map((illumination) => (
                  <option key={illumination} value={illumination}>
                    {mapIlluminationLabels[illumination]}
                  </option>
                ))}
              </SelectField>
              <SelectField
                id={`${id}-clima`}
                label="Clima"
                value={map.weather}
                onChange={(event) =>
                  patchMap({ weather: event.target.value as SessionMap['weather'] })
                }
              >
                {MAP_WEATHERS.map((weather) => (
                  <option key={weather} value={weather}>
                    {mapWeatherLabels[weather]}
                  </option>
                ))}
              </SelectField>
              <div className="flex flex-wrap gap-4 sm:col-span-3 lg:col-span-6">
                <CheckboxField
                  id={`${id}-nevoa`}
                  label="Névoa de guerra"
                  checked={map.fogEnabled}
                  onChange={(event) => patchMap({ fogEnabled: event.target.checked })}
                />
                <CheckboxField
                  id={`${id}-visao`}
                  label="Linha de visão"
                  description="Cada jogador só vê o que o token dele enxerga (paredes bloqueiam)."
                  checked={map.lineOfSight}
                  onChange={(event) => patchMap({ lineOfSight: event.target.checked })}
                />
                {map.fogEnabled ? (
                  <CheckboxField
                    id={`${id}-nevoa-auto`}
                    label="Névoa se revela sozinha"
                    description="Abre o que os tokens dos jogadores enxergam ao se mover (precisa desta tela aberta)."
                    checked={map.fogAutoReveal}
                    onChange={(event) => patchMap({ fogAutoReveal: event.target.checked })}
                  />
                ) : null}
              </div>
            </fieldset>
          </div>
        </details>
      ) : null}
      {canManage ? (
        <details
          className="mt-4 rounded-lg border border-line p-3"
          open={loaded && sessionMaps.length === 0}
        >
          <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-wine-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-wine-500">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo mapa
            <span className="font-normal text-white/80">· em branco, importado ou sorteado</span>
          </summary>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <p className="w-full text-xs text-fg-muted">
              O mapa novo entra na sessão escolhida acima. Durante o jogo, use para improvisar.
            </p>
            <TextField
              id={`${id}-novo`}
              label="Nome do mapa"
              placeholder="Ex.: Taverna do Javali"
              maxLength={80}
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
            />
            <div className="w-full max-w-2xl">
              <GridChoice id={`${id}-grid-novo`} value={newGrid} onChange={setNewGrid} />
            </div>
            <div className="flex w-full flex-wrap items-center gap-3">
              <Button
                icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                disabled={!newName.trim() || newGrid === null}
                loading={busy && !map}
                onClick={() => void createMap()}
              >
                Criar mapa
              </Button>
              {!newName.trim() || newGrid === null ? (
                <span className="text-sm text-fg-accent" role="status">
                  Para criar, falta {!newName.trim() ? 'o nome' : ''}
                  {!newName.trim() && newGrid === null ? ' e ' : ''}
                  {newGrid === null ? 'escolher com ou sem grid' : ''}.
                </span>
              ) : null}
            </div>
            <p className="w-full border-t border-line pt-3 text-xs text-fg-muted">
              Ou uma {words.dungeon} pronta: salas, corredores, portas e paredes já desenhados. Vem
              sempre com quadradinhos (grid), porque as paredes seguem as linhas deles.
            </p>
            <input
              ref={dungeonInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importDungeon(file);
              }}
            />
            <Button
              variant="secondary"
              icon={<Castle className="h-4 w-4" aria-hidden="true" />}
              disabled={busy}
              onClick={() => dungeonInputRef.current?.click()}
            >
              Importar {words.dungeon}
            </Button>
            <span className="pb-3">
              <TermHint term={`Importar ${words.dungeon}`}>
                Lê o arquivo JSON (um arquivo de dados) que o gerador gratuito One Page Dungeon
                exporta. O passo a passo está em “Tutorial e geradores de mapa”, no fim desta tela.
              </TermHint>
            </span>
            <TextField
              id={`${id}-semente`}
              label="Palavra do sorteio"
              hint="Escreva qualquer palavra. A mesma palavra gera sempre o mesmo desenho; troque para sortear outro."
              maxLength={40}
              value={dungeonSeed}
              onChange={(event) => setDungeonSeed(event.target.value)}
            />
            <SelectField
              id={`${id}-tamanho-masmorra`}
              label="Tamanho"
              value={dungeonSize}
              onChange={(event) => setDungeonSize(event.target.value as DungeonSize)}
            >
              <option value="small">Pequena</option>
              <option value="medium">Média</option>
              <option value="large">Grande</option>
            </SelectField>
            <Button
              variant="secondary"
              icon={<Castle className="h-4 w-4" aria-hidden="true" />}
              disabled={busy}
              onClick={() => void createGeneratedDungeon()}
            >
              Gerar {words.dungeon}
            </Button>
          </div>
        </details>
      ) : null}
      {canManage && map && roomLegend(secrets).length ? (
        <details open className="mt-4 rounded-lg border border-line p-3 text-sm">
          <summary className="cursor-pointer font-medium text-fg">
            Legenda das salas (só você vê)
          </summary>
          <ol className="mt-2 flex flex-col gap-1 text-fg-secondary">
            {roomLegend(secrets).map((entry) => (
              <li key={`${entry.number}-${entry.text}`}>
                <strong className="text-fg">{entry.number}.</strong> {entry.text}
              </li>
            ))}
          </ol>
        </details>
      ) : null}

      {canManage ? (
        <details className="mt-4 rounded-lg border border-line p-3">
          <summary className="cursor-pointer font-medium text-fg">
            Tutorial e geradores de mapa
          </summary>
          <div className="mt-3 flex flex-col gap-3 rounded-lg border border-line bg-sunken/40 p-3 text-sm sm:flex-row sm:items-start">
            <Castle className="mt-0.5 h-5 w-5 shrink-0 text-fg-accent" aria-hidden="true" />
            <div className="min-w-0 flex-1 text-fg-secondary">
              <p className="font-medium text-fg">Mapas prontos com os geradores do watabou</p>
              <p className="mt-1">
                Nos geradores gratuitos do watabou há reino, cidade, vila, caverna, masmorra e casa.
                Gere a <strong>masmorra</strong> (One Page Dungeon), exporte em{' '}
                <strong>JSON</strong> e clique em <strong>Importar {words.dungeon}</strong>. O mapa
                nasce pronto:
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                <li>grade do tamanho certo e paredes de pedra em volta das salas e corredores;</li>
                <li>névoa e linha de visão já ligadas;</li>
                <li>números das salas visíveis para todos;</li>
                <li>legenda só para o mestre.</li>
              </ul>
              <p className="mt-1 text-xs text-fg-muted">
                Os outros geradores (reino, cidade, vila, caverna e casa) exportam imagem: baixe em
                PNG, crie o mapa e envie como imagem de fundo.
              </p>
            </div>
            <a
              href="https://watabou.github.io/"
              target="_blank"
              rel="noreferrer"
              className={buttonClasses('secondary', 'sm', 'shrink-0 gap-2')}
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Abrir geradores
            </a>
          </div>
          <MapTutorial area={words.area} dungeon={words.dungeon} />
        </details>
      ) : null}
      <Modal
        open={noteAt !== null}
        onClose={() => setNoteAt(null)}
        title={tool === 'room' ? `Sala ${nextRoomNumber()}` : 'Nova anotação'}
        description={
          tool === 'room'
            ? 'O número aparece para todos. A descrição (o que tem na sala) fica na legenda, só para você.'
            : drawSecret
              ? 'Só você vai ver esta anotação.'
              : 'Todos na mesa vão ver esta anotação.'
        }
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const text = noteText.trim();
            if (noteAt && tool === 'room') addRoom(noteAt, text);
            else if (noteAt && text)
              addDrawing({
                type: 'note',
                x: noteAt.x,
                y: noteAt.y,
                text: text.slice(0, 120),
                color: drawColor,
              });
            setNoteAt(null);
          }}
        >
          <TextField
            id={`${id}-nota`}
            label={tool === 'room' ? 'O que tem na sala (opcional)' : 'Texto da anotação'}
            maxLength={110}
            autoFocus
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            placeholder={
              tool === 'room' ? 'Ex.: Altar profanado, 2 esqueletos' : 'Ex.: Armadilha de fosso'
            }
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setNoteAt(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={tool !== 'room' && !noteText.trim()}>
              Pôr no mapa
            </Button>
          </div>
        </form>
      </Modal>
      {drawingMenu
        ? createPortal(
            <div
              className="fixed inset-0 z-50"
              onClick={() => setDrawingMenu(null)}
              onContextMenu={(event) => {
                event.preventDefault();
                setDrawingMenu(null);
              }}
            >
              <div
                role="menu"
                className="absolute flex min-w-36 flex-col rounded-md border border-line bg-surface p-1 shadow-lg"
                style={{ left: drawingMenu.x, top: drawingMenu.y }}
                onClick={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  role="menuitem"
                  className="flex items-center gap-2 rounded px-3 py-1.5 text-left text-sm hover:bg-sunken"
                  onClick={() => {
                    openEdit(drawingMenu.index, drawingMenu.secret);
                    setDrawingMenu(null);
                  }}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Editar
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="flex items-center gap-2 rounded px-3 py-1.5 text-left text-sm text-danger hover:bg-sunken"
                  onClick={() => {
                    removeNote(drawingMenu.index, drawingMenu.secret);
                    setDrawingMenu(null);
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Apagar
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={
          editing && roomNumberOf(editing.index, editing.secret)
            ? `Sala ${roomNumberOf(editing.index, editing.secret)}`
            : 'Editar anotação'
        }
        description={
          editing && roomNumberOf(editing.index, editing.secret)
            ? 'A descrição fica na legenda, só para você. Deixe em branco para tirar.'
            : undefined
        }
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            saveEdit();
          }}
        >
          <TextField
            id={`${id}-editar-nota`}
            label="Texto"
            maxLength={110}
            autoFocus
            value={editText}
            onChange={(event) => setEditText(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button type="submit">Salvar</Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

/** Linhas que o mapa precisa ter para a imagem, na largura dele, caber sem sobrar faixa vazia. */
async function imageRows(
  url: string,
  cols: number,
  rotation: MapImageRotation = 0,
): Promise<number | null> {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    return null;
  } finally {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url);
  }
  if (!image.naturalWidth || !image.naturalHeight) return null;
  const aspect = image.naturalHeight / image.naturalWidth;
  const sideways = rotation === 90 || rotation === 270;
  return Math.min(200, Math.max(4, Math.floor(cols * (sideways ? 1 / aspect : aspect))));
}

/** Legenda das salas numeradas (anotações secretas "N. descrição"), em ordem. */
export function roomLegend(secrets: readonly MapDrawing[]): { number: number; text: string }[] {
  return secrets
    .flatMap((drawing) => {
      if (drawing.type !== 'note') return [];
      const match = /^(\d+)\.\s+(.*)$/s.exec(drawing.text);
      return match ? [{ number: Number(match[1]), text: match[2]! }] : [];
    })
    .sort((a, b) => a.number - b.number);
}

/**
 * Tutorial do mapa para o mestre: o passo a passo das ferramentas e a importação de masmorras do
 * One Page Dungeon (watabou). Fica recolhido; aberto, ensina do zero.
 */
function MapTutorial({ area, dungeon }: { area: string; dungeon: string }) {
  return (
    <details className="mt-3 rounded-lg border border-line bg-sunken/40 p-3 text-sm">
      <summary className="cursor-pointer font-medium text-fg">
        Como usar o mapa (tutorial do mestre)
      </summary>
      <div className="mt-3 flex flex-col gap-4 text-fg-secondary">
        <section>
          <h3 className="font-display text-fg">1. Monte o cenário</h3>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>
              Escolha a sessão, dê um nome e clique em <strong>Criar mapa</strong>.
            </li>
            <li>
              Envie a imagem do mapa e, com a ferramenta <strong>Imagem</strong>, arraste e ajuste a
              largura até os quadrados combinarem (1 quadrado = 1,5 m).
            </li>
            <li>
              Com <strong>Parede</strong>, desenhe as paredes: elas bloqueiam a visão quando a linha
              de visão está ligada.
            </li>
            <li>
              Sem imagem de fundo, use <strong>Textura</strong> para pintar pedra, terra, madeira,
              grama ou água diretamente nos quadrados.
            </li>
            <li>
              Use <strong>Ícone</strong> para marcar baús, portas, armadilhas, escadas, fogueiras,
              altares e caveiras. Marque “Só eu vejo” para segredos; com <strong>Mover</strong> você
              reposiciona.
            </li>
            <li>
              Ligue a <strong>névoa</strong> e use <strong>Revelar névoa</strong>/
              <strong>Cobrir com névoa</strong> para mostrar só o que o grupo descobriu (ou a névoa
              automática, que abre o que os tokens enxergam).
            </li>
          </ol>
        </section>
        <section>
          <h3 className="font-display text-fg">2. Salas e corredores prontos em um minuto</h3>
          <p className="mt-1">
            Escreva qualquer <strong>palavra do sorteio</strong>, escolha pequena, média ou grande e
            clique em <strong>Gerar {dungeon}</strong>. O gerador do Codexveil cria salas,
            corredores, portas, números, paredes, névoa e linha de visão sem serviço externo.
          </p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>
              Abra os{' '}
              <a
                href="https://watabou.github.io/"
                target="_blank"
                rel="noreferrer"
                className="text-fg-brand underline-offset-2 hover:underline"
              >
                geradores do watabou
              </a>{' '}
              (gratuitos), escolha <strong>Dungeon</strong> (One Page Dungeon) e gere masmorras até
              gostar de uma.
            </li>
            <li>
              No menu de exportação do gerador, salve em <strong>JSON</strong>.
            </li>
            <li>
              Aqui, escolha a sessão e clique em <strong>Importar {dungeon}</strong> com esse
              arquivo.
            </li>
            <li>
              O Codexveil cria o mapa com a grade, as paredes, a névoa e a linha de visão já
              ligadas, os números das salas para todos e a legenda só para você.
            </li>
            <li>
              Para o visual, exporte também a imagem (PNG) no gerador e envie como imagem do mapa;
              ajuste a largura para os quadrados baterem com as paredes.
            </li>
          </ol>
          <p className="mt-1 text-xs text-fg-muted">
            Outros geradores do watabou (cidade, vila, caverna, casa) exportam só imagem: envie como
            imagem do mapa e desenhe as paredes que importam.
          </p>
        </section>
        <section>
          <h3 className="font-display text-fg">3. Salas numeradas e legenda</h3>
          <p className="mt-1">
            Com <strong>Sala numerada</strong>, clique numa sala: o próximo número aparece para
            todos, e o que tem nela (inimigos, armadilhas, tesouro) fica na legenda abaixo do mapa,
            só para você.
          </p>
        </section>
        <section>
          <h3 className="font-display text-fg">4. Durante o jogo</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>
              Clique em <strong>Mostrar aos jogadores</strong> para eles verem o mapa; cada um move
              só o próprio token.
            </li>
            <li>
              Ponha personagens e criaturas da biblioteca como tokens; tokens novos entram ocultos
              até você mostrar.
            </li>
            <li>
              Use a <strong>Régua</strong> para distâncias e <strong>{area}</strong> para cones,
              círculos e linhas (explosão, gás, disparo em área).
            </li>
          </ul>
        </section>
      </div>
    </details>
  );
}
