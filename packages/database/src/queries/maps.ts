/**
 * Grade da sessão (docs/GRID.md): mapas, tokens, névoa e paredes. O mestre monta tudo; os
 * jogadores recebem do banco só o mapa ativo e os tokens visíveis, e movem o próprio token por
 * `move_my_token`.
 */
import {
  AppError,
  isMapArea,
  isMapDrawing,
  isTokenSize,
  isWallStyle,
  parseMapLights,
  parseMapTokenConditions,
  type MapArea,
  type MapDrawing,
  type MapIllumination,
  type MapWeather,
  MAP_WEATHERS,
  type MapLight,
  type MapTokenCondition,
  type TokenSize,
  type WallStyle,
} from '@codexveil/domain';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import type { Json, Tables } from '../types.gen';

/** Retângulo revelado da névoa: [x, y, largura, altura] em quadrados. */
export type FogRect = [number, number, number, number];
/** Parede: [x1, y1, x2, y2] em quadrados e o estilo (pedra, tijolo, ruína…). */
export type Wall = [number, number, number, number, WallStyle];

/**
 * Uma imagem (camada) do mapa: posição (canto de cima à esquerda da área ocupada, já girada) e
 * largura da própria imagem em quadrados; a altura segue a proporção.
 */
export interface MapImage {
  path: string;
  x: number;
  y: number;
  width: number;
  /** Giro em graus, no sentido horário (0, 90, 180 ou 270). Ausente = 0. */
  rotation?: MapImageRotation;
}

export type MapImageRotation = 0 | 90 | 180 | 270;

export interface SessionMap {
  id: string;
  campaignId: string;
  sessionId: string;
  name: string;
  imagePath: string | null;
  imageScale: number;
  imageOffsetX: number;
  imageOffsetY: number;
  cols: number;
  rows: number;
  showGrid: boolean;
  fogEnabled: boolean;
  fogRevealed: FogRect[];
  lineOfSight: boolean;
  walls: Wall[];
  isActive: boolean;
  /** A névoa se abre sozinha onde os tokens dos jogadores enxergam (calculado na tela do mestre). */
  fogAutoReveal: boolean;
  /** Áreas de magia colocadas pelo mestre (todos veem). */
  areas: MapArea[];
  /** Desenhos e anotações visíveis a todos. */
  drawings: MapDrawing[];
  /** Imagens do mapa, da de baixo para a de cima. */
  images: MapImage[];
  illumination: MapIllumination;
  lights: MapLight[];
  /** Clima animado sobre o mapa. */
  weather: MapWeather;
}

export type MapTokenKind = 'character' | 'creature' | 'marker';

export interface MapToken {
  id: string;
  mapId: string;
  campaignId: string;
  kind: MapTokenKind;
  characterId: string | null;
  creatureId: string | null;
  label: string;
  x: number;
  y: number;
  size: TokenSize;
  isHidden: boolean;
  visionRadius: number;
  /** Imagem enviada pelo mestre para o token (tem prioridade sobre foto/imagem da criatura). */
  imagePath: string | null;
  conditions: MapTokenCondition[];
  darkvisionRadius: number;
  lightBrightRadius: number;
  lightDimRadius: number;
  /** Token rápido de um jogador: quem o colocou (ele move, troca a imagem e tira). */
  ownerId: string | null;
}

const MAP_COLUMNS =
  'id, campaign_id, session_id, name, image_path, image_scale, image_offset_x, image_offset_y, cols, rows, show_grid, fog_enabled, fog_revealed, line_of_sight, walls, is_active, fog_auto_reveal, areas, drawings, images, illumination, lights, weather' as const;
const TOKEN_COLUMNS =
  'id, map_id, campaign_id, kind, character_id, creature_id, label, x, y, size, is_hidden, vision_radius, image_path, conditions, darkvision_radius, light_bright_radius, light_dim_radius, owner_id' as const;

type MapRow = Pick<
  Tables<'session_maps'>,
  | 'id'
  | 'campaign_id'
  | 'session_id'
  | 'name'
  | 'image_path'
  | 'image_scale'
  | 'image_offset_x'
  | 'image_offset_y'
  | 'cols'
  | 'rows'
  | 'show_grid'
  | 'fog_enabled'
  | 'fog_revealed'
  | 'line_of_sight'
  | 'walls'
  | 'is_active'
  | 'fog_auto_reveal'
  | 'areas'
  | 'drawings'
  | 'images'
  | 'illumination'
  | 'lights'
  | 'weather'
>;
type TokenRow = Pick<
  Tables<'map_tokens'>,
  | 'id'
  | 'map_id'
  | 'campaign_id'
  | 'kind'
  | 'character_id'
  | 'creature_id'
  | 'label'
  | 'x'
  | 'y'
  | 'size'
  | 'is_hidden'
  | 'vision_radius'
  | 'image_path'
  | 'conditions'
  | 'darkvision_radius'
  | 'light_bright_radius'
  | 'light_dim_radius'
  | 'owner_id'
>;

function quads(value: Json): [number, number, number, number][] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) =>
    Array.isArray(entry) && entry.length === 4 && entry.every((n) => typeof n === 'number')
      ? [entry as [number, number, number, number]]
      : [],
  );
}

/** Paredes antigas (sem estilo) viram pedra. */
function walls(value: Json): Wall[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry): Wall[] => {
    if (!Array.isArray(entry) || entry.length < 4) return [];
    const [x1, y1, x2, y2, style] = entry;
    if (
      typeof x1 !== 'number' ||
      typeof y1 !== 'number' ||
      typeof x2 !== 'number' ||
      typeof y2 !== 'number'
    )
      return [];
    return [[x1, y1, x2, y2, isWallStyle(style) ? style : 'stone']];
  });
}

function mapImages(value: Json): MapImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry): MapImage[] => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
    const { path, x, y, width, rotation } = entry as Record<string, unknown>;
    if (
      typeof path !== 'string' ||
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      typeof width !== 'number'
    )
      return [];
    return [
      rotation === 90 || rotation === 180 || rotation === 270
        ? { path, x, y, width, rotation }
        : { path, x, y, width },
    ];
  });
}

function toMap(row: MapRow): SessionMap {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    sessionId: row.session_id,
    name: row.name,
    imagePath: row.image_path,
    imageScale: row.image_scale,
    imageOffsetX: row.image_offset_x,
    imageOffsetY: row.image_offset_y,
    cols: row.cols,
    rows: row.rows,
    showGrid: row.show_grid,
    fogEnabled: row.fog_enabled,
    fogRevealed: quads(row.fog_revealed),
    lineOfSight: row.line_of_sight,
    walls: walls(row.walls),
    isActive: row.is_active,
    fogAutoReveal: row.fog_auto_reveal,
    areas: Array.isArray(row.areas) ? row.areas.filter(isMapArea) : [],
    drawings: Array.isArray(row.drawings) ? row.drawings.filter(isMapDrawing) : [],
    images: mapImages(row.images),
    illumination:
      row.illumination === 'dim' || row.illumination === 'dark' ? row.illumination : 'bright',
    lights: parseMapLights(row.lights),
    weather: (MAP_WEATHERS as readonly string[]).includes(row.weather)
      ? (row.weather as MapWeather)
      : 'none',
  };
}

function toToken(row: TokenRow): MapToken {
  return {
    id: row.id,
    mapId: row.map_id,
    campaignId: row.campaign_id,
    kind: row.kind === 'character' || row.kind === 'creature' ? row.kind : 'marker',
    characterId: row.character_id,
    creatureId: row.creature_id,
    label: row.label,
    x: row.x,
    y: row.y,
    size: isTokenSize(row.size) ? row.size : 'medium',
    isHidden: row.is_hidden,
    visionRadius: row.vision_radius,
    imagePath: row.image_path,
    conditions: parseMapTokenConditions(row.conditions),
    darkvisionRadius: row.darkvision_radius,
    lightBrightRadius: row.light_bright_radius,
    lightDimRadius: row.light_dim_radius,
    ownerId: row.owner_id,
  };
}

/** Caminho da imagem de um mapa no bucket `campaign-media`. */
export function campaignMapPath(campaignId: string, fileName: string): string {
  return `campaigns/${campaignId}/maps/${fileName}`;
}

/** Todos os mapas da campanha (mestre), por sessão e data de criação. */
export async function listCampaignMaps(
  client: CodexveilClient,
  campaignId: string,
): Promise<SessionMap[]> {
  const { data, error } = await client
    .from('session_maps')
    .select(MAP_COLUMNS)
    .eq('campaign_id', campaignId)
    .order('created_at');
  if (error) throw toAppError(error);
  return (data ?? []).map(toMap);
}

/** Mapas de uma sessão (mestre). */
export async function listSessionMaps(
  client: CodexveilClient,
  sessionId: string,
): Promise<SessionMap[]> {
  const { data, error } = await client
    .from('session_maps')
    .select(MAP_COLUMNS)
    .eq('session_id', sessionId)
    .order('created_at');
  if (error) throw toAppError(error);
  return (data ?? []).map(toMap);
}

/** Mapa ativo da campanha (o que os jogadores veem), ou null. */
export async function getActiveMap(
  client: CodexveilClient,
  campaignId: string,
): Promise<SessionMap | null> {
  const { data, error } = await client
    .from('session_maps')
    .select(MAP_COLUMNS)
    .eq('campaign_id', campaignId)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data ? toMap(data) : null;
}

export async function getSessionMap(
  client: CodexveilClient,
  mapId: string,
): Promise<SessionMap | null> {
  const { data, error } = await client
    .from('session_maps')
    .select(MAP_COLUMNS)
    .eq('id', mapId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data ? toMap(data) : null;
}

export async function createSessionMap(
  client: CodexveilClient,
  input: {
    campaignId: string;
    sessionId: string;
    name: string;
    cols?: number;
    rows?: number;
    /** Escolha de quem cria: com quadradinhos ou só a imagem. */
    showGrid: boolean;
  },
): Promise<string> {
  const { data, error } = await client
    .from('session_maps')
    .insert({
      campaign_id: input.campaignId,
      session_id: input.sessionId,
      name: input.name,
      cols: input.cols ?? 30,
      rows: input.rows ?? 20,
      show_grid: input.showGrid,
    })
    .select('id')
    .single();
  if (error) throw toAppError(error);
  return data.id;
}

export type SessionMapPatch = Partial<
  Pick<
    SessionMap,
    | 'name'
    | 'imagePath'
    | 'imageScale'
    | 'imageOffsetX'
    | 'imageOffsetY'
    | 'cols'
    | 'rows'
    | 'showGrid'
    | 'fogEnabled'
    | 'fogRevealed'
    | 'lineOfSight'
    | 'walls'
    | 'fogAutoReveal'
    | 'areas'
    | 'drawings'
    | 'images'
    | 'illumination'
    | 'lights'
    | 'weather'
  >
>;

export async function updateSessionMap(
  client: CodexveilClient,
  mapId: string,
  patch: SessionMapPatch,
): Promise<void> {
  const update: Partial<Tables<'session_maps'>> = {};
  if (patch.name !== undefined) update.name = patch.name;
  if (patch.imagePath !== undefined) update.image_path = patch.imagePath;
  if (patch.imageScale !== undefined) update.image_scale = patch.imageScale;
  if (patch.imageOffsetX !== undefined) update.image_offset_x = patch.imageOffsetX;
  if (patch.imageOffsetY !== undefined) update.image_offset_y = patch.imageOffsetY;
  if (patch.cols !== undefined) update.cols = patch.cols;
  if (patch.rows !== undefined) update.rows = patch.rows;
  if (patch.showGrid !== undefined) update.show_grid = patch.showGrid;
  if (patch.fogEnabled !== undefined) update.fog_enabled = patch.fogEnabled;
  if (patch.fogRevealed !== undefined) update.fog_revealed = patch.fogRevealed;
  if (patch.lineOfSight !== undefined) update.line_of_sight = patch.lineOfSight;
  if (patch.walls !== undefined) update.walls = patch.walls;
  if (patch.fogAutoReveal !== undefined) update.fog_auto_reveal = patch.fogAutoReveal;
  if (patch.areas !== undefined) update.areas = patch.areas;
  if (patch.images !== undefined) update.images = patch.images as unknown as Json;
  if (patch.drawings !== undefined) update.drawings = patch.drawings;
  if (patch.illumination !== undefined) update.illumination = patch.illumination;
  if (patch.lights !== undefined) update.lights = patch.lights as unknown as Json;
  if (patch.weather !== undefined) update.weather = patch.weather;
  const { data, error } = await client
    .from('session_maps')
    .update(update)
    .eq('id', mapId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/** Ativa um mapa (desativa o que estava ativo na campanha) ou desativa todos (`mapId` null). */
export async function setActiveMap(
  client: CodexveilClient,
  campaignId: string,
  mapId: string | null,
): Promise<void> {
  const off = await client
    .from('session_maps')
    .update({ is_active: false })
    .eq('campaign_id', campaignId)
    .eq('is_active', true);
  if (off.error) throw toAppError(off.error);
  if (!mapId) return;
  const { data, error } = await client
    .from('session_maps')
    .update({ is_active: true })
    .eq('id', mapId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/** Lado maior do mapa que nasce de uma imagem do Quadro, em quadrados. */
const IMAGE_MAP_SIDE = 30;

/** Colunas e linhas que cobrem a imagem inteira, com o lado maior em 30 quadrados. */
export function gridForImage(width: number, height: number): { cols: number; rows: number } {
  const ratio = width > 0 && height > 0 ? width / height : 1.5;
  const side = (value: number) => Math.min(200, Math.max(4, Math.ceil(value - 0.02)));
  return ratio >= 1
    ? { cols: IMAGE_MAP_SIDE, rows: side(IMAGE_MAP_SIDE / ratio) }
    : { cols: side(IMAGE_MAP_SIDE * ratio), rows: IMAGE_MAP_SIDE };
}

/**
 * Mapa novo com uma imagem que já está no Storage da campanha (a do Quadro, por exemplo), com
 * grade. `activate` já mostra aos jogadores. Se algo falhar no meio, o mapa pela metade é apagado.
 */
export async function createMapFromImage(
  client: CodexveilClient,
  input: {
    campaignId: string;
    sessionId: string;
    name: string;
    path: string;
    cols: number;
    rows: number;
    activate: boolean;
  },
): Promise<string> {
  const { path, activate, ...map } = input;
  const mapId = await createSessionMap(client, { ...map, showGrid: true });
  try {
    await updateSessionMap(client, mapId, { images: [{ path, x: 0, y: 0, width: input.cols }] });
    if (activate) await setActiveMap(client, input.campaignId, mapId);
  } catch (error) {
    await deleteSessionMap(client, mapId).catch(() => undefined);
    throw error;
  }
  return mapId;
}

export async function deleteSessionMap(client: CodexveilClient, mapId: string): Promise<void> {
  const { error } = await client.from('session_maps').delete().eq('id', mapId);
  if (error) throw toAppError(error);
}

export async function listMapTokens(client: CodexveilClient, mapId: string): Promise<MapToken[]> {
  const { data, error } = await client
    .from('map_tokens')
    .select(TOKEN_COLUMNS)
    .eq('map_id', mapId)
    .order('created_at');
  if (error) throw toAppError(error);
  return (data ?? []).map(toToken);
}

export async function addMapToken(
  client: CodexveilClient,
  input: {
    mapId: string;
    campaignId: string;
    kind: MapTokenKind;
    characterId?: string | null;
    creatureId?: string | null;
    label: string;
    x: number;
    y: number;
    size: TokenSize;
    isHidden?: boolean;
  },
): Promise<string> {
  const { data, error } = await client
    .from('map_tokens')
    .insert({
      map_id: input.mapId,
      campaign_id: input.campaignId,
      kind: input.kind,
      character_id: input.characterId ?? null,
      creature_id: input.creatureId ?? null,
      label: input.label,
      x: input.x,
      y: input.y,
      size: input.size,
      is_hidden: input.isHidden ?? false,
    })
    .select('id')
    .single();
  if (error) throw toAppError(error);
  return data.id;
}

export async function updateMapToken(
  client: CodexveilClient,
  tokenId: string,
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
): Promise<void> {
  const update: Partial<Tables<'map_tokens'>> = {};
  if (patch.label !== undefined) update.label = patch.label;
  if (patch.x !== undefined) update.x = patch.x;
  if (patch.y !== undefined) update.y = patch.y;
  if (patch.size !== undefined) update.size = patch.size;
  if (patch.isHidden !== undefined) update.is_hidden = patch.isHidden;
  if (patch.visionRadius !== undefined) update.vision_radius = patch.visionRadius;
  if (patch.imagePath !== undefined) update.image_path = patch.imagePath;
  if (patch.conditions !== undefined) update.conditions = patch.conditions as unknown as Json;
  if (patch.darkvisionRadius !== undefined) update.darkvision_radius = patch.darkvisionRadius;
  if (patch.lightBrightRadius !== undefined) update.light_bright_radius = patch.lightBrightRadius;
  if (patch.lightDimRadius !== undefined) update.light_dim_radius = patch.lightDimRadius;
  const { data, error } = await client
    .from('map_tokens')
    .update(update)
    .eq('id', tokenId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

export async function deleteMapToken(client: CodexveilClient, tokenId: string): Promise<void> {
  const { error } = await client.from('map_tokens').delete().eq('id', tokenId);
  if (error) throw toAppError(error);
}

/**
 * Caminho da imagem de cada token: a enviada pelo mestre, a foto do personagem ou a imagem da
 * criatura (para jogadores, só de criaturas reveladas: o RLS não entrega as outras).
 */
export async function tokenImagePaths(
  client: CodexveilClient,
  tokens: readonly MapToken[],
): Promise<Record<string, string>> {
  const characterIds = [
    ...new Set(
      tokens
        .filter((token) => !token.imagePath && token.characterId)
        .map((token) => token.characterId!),
    ),
  ];
  const creatureIds = [
    ...new Set(
      tokens
        .filter((token) => !token.imagePath && token.creatureId)
        .map((token) => token.creatureId!),
    ),
  ];
  const [characters, creatures] = await Promise.all([
    // Pela função do banco: com as fichas do grupo ocultas, o jogador não lê a linha dos outros
    // personagens, mas ainda vê a imagem do token (ou o retrato compartilhado).
    characterIds.length
      ? client.rpc('list_character_token_images', { p_character_ids: characterIds })
      : Promise.resolve({ data: [] as { id: string; image_path: string | null }[], error: null }),
    // Também pela função: criatura só do mestre não é lida pelo jogador, mas a imagem do token sim.
    creatureIds.length
      ? client.rpc('list_creature_token_images', { p_creature_ids: creatureIds })
      : Promise.resolve({ data: [] as { id: string; image_path: string | null }[], error: null }),
  ]);
  if (characters.error) throw toAppError(characters.error);
  if (creatures.error) throw toAppError(creatures.error);
  // Imagem de token do personagem; sem ela, o retrato (se o dono compartilhar).
  // O gerador de tipos não descreve funções RETURNS TABLE: a linha é conferida aqui.
  const characterRows = (characters.data ?? []) as { id: string; image_path: string | null }[];
  const portraits = new Map(characterRows.map((row) => [row.id, row.image_path]));
  const images = new Map(
    ((creatures.data ?? []) as { id: string; image_path: string | null }[]).map((row) => [
      row.id,
      row.image_path,
    ]),
  );
  const result: Record<string, string> = {};
  for (const token of tokens) {
    const path =
      token.imagePath ??
      (token.characterId ? portraits.get(token.characterId) : null) ??
      (token.creatureId ? images.get(token.creatureId) : null) ??
      null;
    if (path) result[token.id] = path;
  }
  return result;
}

/** Desenhos e anotações só do mestre (o banco não entrega aos jogadores). */
export async function getMapSecrets(client: CodexveilClient, mapId: string): Promise<MapDrawing[]> {
  const { data, error } = await client
    .from('session_map_secrets')
    .select('drawings')
    .eq('map_id', mapId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data && Array.isArray(data.drawings) ? data.drawings.filter(isMapDrawing) : [];
}

export async function saveMapSecrets(
  client: CodexveilClient,
  mapId: string,
  campaignId: string,
  drawings: MapDrawing[],
): Promise<void> {
  // Atualiza a linha do mapa e só cria quando ainda não existe. Não usar `upsert`: ele reescreve
  // `map_id` e `campaign_id`, e o mestre só tem permissão de atualizar `drawings` (o banco recusava
  // sempre, e as anotações secretas nunca eram salvas).
  const { data, error } = await client
    .from('session_map_secrets')
    .update({ drawings: drawings })
    .eq('map_id', mapId)
    .select('map_id');
  if (error) throw toAppError(error);
  if (data.length > 0) return;
  const { error: insertError } = await client
    .from('session_map_secrets')
    .insert({ map_id: mapId, campaign_id: campaignId, drawings: drawings as unknown as Json });
  if (insertError) throw toAppError(insertError);
}

/** Jogador move o token do próprio personagem (validado no banco). */
export async function moveMyToken(
  client: CodexveilClient,
  tokenId: string,
  x: number,
  y: number,
): Promise<void> {
  const { error } = await client.rpc('move_my_token', { p_token_id: tokenId, p_x: x, p_y: y });
  if (error) throw toAppError(error);
}

/** Token rápido do jogador: cria no centro do mapa ativo e devolve o id. */
export async function addMyQuickToken(
  client: CodexveilClient,
  mapId: string,
  label: string,
  size: TokenSize = 'medium',
): Promise<string> {
  const { data, error } = await client.rpc('add_my_quick_token', {
    p_map_id: mapId,
    p_label: label,
    p_size: size,
  });
  if (error) throw toAppError(error);
  return data;
}

/** Caminho da imagem do token rápido do jogador (a política do Storage só aceita este formato). */
export function quickTokenImagePath(campaignId: string, userId: string, extension: string): string {
  return `campaigns/${campaignId}/maps/quick-${userId}-${crypto.randomUUID()}.${extension}`;
}

export async function setMyQuickTokenImage(
  client: CodexveilClient,
  tokenId: string,
  path: string | null,
): Promise<void> {
  const { error } = await client.rpc('set_my_quick_token_image', {
    p_token_id: tokenId,
    // O banco aceita nulo (tira a imagem); o gerador de tipos não marca parâmetros como opcionais.
    p_path: path as string,
  });
  if (error) throw toAppError(error);
}

/** Tira o token rápido do jogador; devolve o caminho da imagem (para apagar o arquivo). */
export async function removeMyQuickToken(
  client: CodexveilClient,
  tokenId: string,
): Promise<string | null> {
  const { data, error } = await client.rpc('remove_my_quick_token', { p_token_id: tokenId });
  if (error) throw toAppError(error);
  return data ?? null;
}

/** Jogador: coloca uma área de magia no mapa ativo, vista por todos (marcada com o autor). */
export async function addMyMapArea(
  client: CodexveilClient,
  mapId: string,
  area: MapArea,
): Promise<void> {
  const { error } = await client.rpc('add_my_map_area', {
    p_map_id: mapId,
    p_area: area as unknown as Json,
  });
  if (error) throw toAppError(error);
}

/** Jogador: tira do mapa todas as áreas que ele colocou. */
export async function clearMyMapAreas(client: CodexveilClient, mapId: string): Promise<void> {
  const { error } = await client.rpc('clear_my_map_areas', { p_map_id: mapId });
  if (error) throw toAppError(error);
}

/** Em combate, o mapa mostrado acompanha de quem é a vez? (opção da campanha) */
export async function getMapFollowsTurn(
  client: CodexveilClient,
  campaignId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from('campaigns')
    .select('map_follows_turn')
    .eq('id', campaignId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data?.map_follows_turn ?? true;
}

export async function setMapFollowsTurn(
  client: CodexveilClient,
  campaignId: string,
  value: boolean,
): Promise<void> {
  const { data, error } = await client
    .from('campaigns')
    .update({ map_follows_turn: value })
    .eq('id', campaignId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/** Mapas (da campanha) em que o personagem tem token: para seguir o turno no combate. */
export async function mapsWithCharacter(
  client: CodexveilClient,
  campaignId: string,
  characterId: string,
): Promise<string[]> {
  const { data, error } = await client
    .from('map_tokens')
    .select('map_id')
    .eq('campaign_id', campaignId)
    .eq('character_id', characterId);
  if (error) throw toAppError(error);
  return [...new Set((data ?? []).map((row) => row.map_id))];
}

/**
 * Fichas dos personagens e blocos das criaturas dos tokens, para calcular o deslocamento de
 * cada um (o banco só entrega o que a pessoa pode ver: jogadores não leem blocos de criaturas).
 */
export async function tokenSpeedSources(
  client: CodexveilClient,
  tokens: readonly MapToken[],
  sessionId: string | null = null,
): Promise<{
  characters: Record<
    string,
    { systemId: string; sheet: Json; health: { hp: number; maxHp: number | null } | null }
  >;
  creatures: Record<string, Json>;
  /** Instâncias na cena da sessão, com os PV delas (o token casa pelo nome). */
  scene: { creatureId: string; name: string; hp: number; maxHp: number | null }[];
}> {
  const characterIds = [
    ...new Set(tokens.map((token) => token.characterId).filter((id): id is string => Boolean(id))),
  ];
  const creatureIds = [
    ...new Set(tokens.map((token) => token.creatureId).filter((id): id is string => Boolean(id))),
  ];
  const [characters, creatures, scene] = await Promise.all([
    characterIds.length
      ? client
          .from('characters')
          .select('id, system_id, sheet, resources:character_resources(display, current, max)')
          .in('id', characterIds)
      : Promise.resolve({ data: [], error: null }),
    creatureIds.length
      ? client.from('creature_gm_data').select('creature_id, stats').in('creature_id', creatureIds)
      : Promise.resolve({ data: [], error: null }),
    creatureIds.length && sessionId
      ? client
          .from('session_entities')
          .select('creature_id, name, hp_current, hp_max')
          .eq('session_id', sessionId)
          .in('creature_id', creatureIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  return {
    characters: Object.fromEntries(
      (characters.data ?? []).map((row) => {
        const track = row.resources.find((resource) => resource.display === 'health');
        return [
          row.id,
          {
            systemId: row.system_id,
            sheet: row.sheet,
            health: track ? { hp: track.current, maxHp: track.max } : null,
          },
        ];
      }),
    ),
    creatures: Object.fromEntries(
      (creatures.data ?? []).map((row) => [row.creature_id, row.stats]),
    ),
    scene: (scene.data ?? []).flatMap((row) =>
      row.creature_id && row.hp_current !== null
        ? [{ creatureId: row.creature_id, name: row.name, hp: row.hp_current, maxHp: row.hp_max }]
        : [],
    ),
  };
}

/** NPCs/monstros que o mestre separou para a sessão (o resto da biblioteca fica em "Todos"). */
export interface SessionCast {
  creatureIds: string[];
  characterIds: string[];
}

export async function getSessionCast(
  client: CodexveilClient,
  sessionId: string,
): Promise<SessionCast> {
  const { data, error } = await client
    .from('session_cast')
    .select('creature_id, character_id')
    .eq('session_id', sessionId);
  if (error) throw toAppError(error);
  return {
    creatureIds: data.flatMap((row) => (row.creature_id ? [row.creature_id] : [])),
    characterIds: data.flatMap((row) => (row.character_id ? [row.character_id] : [])),
  };
}

/** Põe ou tira um NPC/monstro (ou ficha de NPC) do elenco da sessão. */
export async function setSessionCastMember(
  client: CodexveilClient,
  input: {
    sessionId: string;
    campaignId: string;
    creatureId?: string;
    characterId?: string;
    included: boolean;
  },
): Promise<void> {
  if (input.included) {
    const { error } = await client.from('session_cast').insert({
      session_id: input.sessionId,
      campaign_id: input.campaignId,
      creature_id: input.creatureId ?? null,
      character_id: input.characterId ?? null,
    });
    if (error && error.code !== '23505') throw toAppError(error);
    return;
  }
  let query = client.from('session_cast').delete().eq('session_id', input.sessionId);
  query = input.creatureId
    ? query.eq('creature_id', input.creatureId)
    : query.eq('character_id', input.characterId ?? '');
  const { error } = await query;
  if (error) throw toAppError(error);
}
