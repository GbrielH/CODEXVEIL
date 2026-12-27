import { campaignFileName, isCampaignFilePath } from '@codexveil/database';
import { parseBranchButtons, type BranchButton, type SpeechColor } from '@codexveil/domain';

/** Blocos do quadro livre. O banco guarda a lista como JSON; aqui ela é conferida ao abrir. */

// As chaves ficam como estão (já gravadas nos quadros); as classes usam a paleta do Codexveil.
export const BOARD_COLORS = ['amber', 'violet', 'sky', 'emerald', 'rose', 'slate'] as const;
export type BoardColor = (typeof BOARD_COLORS)[number];

/** Fundo e borda de cada cor (notas e molduras). */
export const COLOR_STYLES: Record<BoardColor, { note: string; frame: string; swatch: string }> = {
  amber: {
    note: 'bg-amber-300 text-ink-900',
    frame: 'border-amber-400/70 bg-amber-400/5',
    swatch: 'bg-amber-300',
  },
  violet: {
    note: 'bg-arcane-300 text-ink-900',
    frame: 'border-arcane-400/70 bg-arcane-400/5',
    swatch: 'bg-arcane-300',
  },
  sky: {
    note: 'bg-silver-100 text-ink-900',
    frame: 'border-silver-400/70 bg-silver-400/5',
    swatch: 'bg-silver-200',
  },
  emerald: {
    note: 'bg-verdigris-300 text-ink-900',
    frame: 'border-verdigris-400/70 bg-verdigris-400/5',
    swatch: 'bg-verdigris-300',
  },
  rose: {
    note: 'bg-wine-200 text-ink-900',
    frame: 'border-wine-400/70 bg-wine-400/5',
    swatch: 'bg-wine-300',
  },
  slate: {
    note: 'bg-parchment-200 text-ink-900',
    frame: 'border-silver-500/70 bg-silver-500/5',
    swatch: 'bg-silver-400',
  },
};

interface BoxBase {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Revelação criada ao liberar este bloco aos jogadores (botão direito → Liberar). */
  handoutId?: string;
  /** Botões que levam o mestre a outro cartão ("aceitaram" → R3). Não liberam nada. */
  buttons?: BranchButton[];
  /** Preso no lugar: arrastar por cima move o quadro, não o bloco. */
  locked?: true;
}
/** NPC ou inimigo da Biblioteca: ficha básica (`creatureId`) ou completa (`characterId`). */
export interface PersonRef {
  creatureId?: string;
  characterId?: string;
}
export interface NoteItem extends BoxBase {
  type: 'note';
  color: BoardColor;
  text: string;
}
export interface TextItem extends BoxBase {
  type: 'text';
  text: string;
  size: 'sm' | 'md' | 'lg';
}
/** Fala de NPC, desenhada como balão: não se confunde com anotação do mestre. */
export interface SpeechItem extends BoxBase, PersonRef {
  type: 'speech';
  color: SpeechColor;
  speaker: string;
  text: string;
}
/** Card de um personagem: põe o NPC ou inimigo no elenco da sessão e libera dali. */
export interface CharacterItem extends BoxBase, PersonRef {
  type: 'character';
  /** Nome guardado para quando a ficha não puder ser lida (apagada, de outro mestre). */
  name: string;
}
export interface FrameItem extends BoxBase {
  type: 'frame';
  color: BoardColor;
  title: string;
}
export interface ImageItem extends BoxBase {
  type: 'image';
  /** Caminho no bucket `campaign-media` (`campaigns/<campanha>/boards/<arquivo>`). */
  path: string;
}
/**
 * Música da cena: nome ou link. Toca no Spotify de quem está na Call, ou copia o comando do bot do
 * Discord. O item nunca é liberado aos jogadores.
 */
export interface MusicItem extends BoxBase {
  type: 'music';
  /** Como o mestre reconhece ("Perseguição"). Sem link, é o que o bot procura. */
  name: string;
  link: string;
}
/** PDF do mestre (dossiê, contrato). Liberado, vira uma Revelação que os jogadores abrem. */
export interface PdfItem extends BoxBase {
  type: 'pdf';
  /** Caminho no bucket `campaign-files` (`campaigns/<campanha>/files/<uuid>.pdf`). */
  path: string;
  name: string;
  /** Tamanho em bytes, só para mostrar. */
  size: number;
}
/**
 * Vídeo da campanha (cutscene): o arquivo mora no armazenamento e o card só aponta para ele. Nunca
 * é liberado como Revelação; o jogador só o vê quando o mestre toca para a mesa.
 */
export interface VideoItem extends BoxBase {
  type: 'video';
  /** Registro em `campaign_videos`. */
  videoId: string;
  name: string;
}
export interface ArrowItem {
  id: string;
  type: 'arrow';
  from: string;
  to: string;
}
export type BoxItem =
  | NoteItem
  | TextItem
  | SpeechItem
  | CharacterItem
  | FrameItem
  | ImageItem
  | MusicItem
  | PdfItem
  | VideoItem;
export type BoardItem = BoxItem | ArrowItem;

export const MIN_SIZE = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TEXT = 5000;

const num = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.max(-100_000, Math.min(100_000, value))
    : fallback;
const str = (value: unknown, max = MAX_TEXT) =>
  typeof value === 'string' ? value.slice(0, max) : '';
const byteCount = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
/** Uma linha só: o comando copiado não pode levar quebra de linha para o Discord. */
const oneLine = (value: unknown, max: number) => str(value, max).replace(/\s+/g, ' ').trim();
const color = (value: unknown): BoardColor =>
  (BOARD_COLORS as readonly unknown[]).includes(value) ? (value as BoardColor) : 'amber';

/** O que o botão copia, pronto para colar no Discord. Vazio enquanto não há nome nem link. */
export function musicCommand(item: Pick<MusicItem, 'name' | 'link'>): string {
  const target = oneLine(item.link, 500) || oneLine(item.name, 200);
  return target ? `m!p ${target}` : '';
}

/** Id do personagem ligado ao bloco (card ou fala), ou `null`. */
export const personIdOf = (item: BoardItem): string | null =>
  item.type === 'character' || item.type === 'speech'
    ? (item.creatureId ?? item.characterId ?? null)
    : null;

/** Só um dos dois vale; a ficha completa ganha. */
function personRef(value: Record<string, unknown>): PersonRef {
  if (typeof value.characterId === 'string' && UUID.test(value.characterId))
    return { characterId: value.characterId };
  if (typeof value.creatureId === 'string' && UUID.test(value.creatureId))
    return { creatureId: value.creatureId };
  return {};
}

/** Lê a lista gravada, descartando o que não for um bloco conhecido. */
export function parseBoardItems(raw: unknown): BoardItem[] {
  if (!Array.isArray(raw)) return [];
  const items: BoardItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const value = entry as Record<string, unknown>;
    const id = str(value.id, 64);
    if (!id) continue;
    const buttons = parseBranchButtons(value.buttons);
    const box = {
      id,
      x: num(value.x, 0),
      y: num(value.y, 0),
      w: Math.max(MIN_SIZE, num(value.w, 200)),
      h: Math.max(MIN_SIZE, num(value.h, 140)),
      ...(typeof value.handoutId === 'string' && UUID.test(value.handoutId)
        ? { handoutId: value.handoutId }
        : {}),
      ...(buttons.length ? { buttons } : {}),
      ...(value.locked === true ? { locked: true as const } : {}),
    };
    if (value.type === 'note')
      items.push({ ...box, type: 'note', color: color(value.color), text: str(value.text) });
    else if (value.type === 'speech')
      items.push({
        ...box,
        type: 'speech',
        color: color(value.color),
        speaker: str(value.speaker, 120),
        text: str(value.text),
        ...personRef(value),
      });
    else if (value.type === 'character') {
      const ref = personRef(value);
      if (ref.creatureId || ref.characterId)
        items.push({ ...box, type: 'character', name: str(value.name, 120), ...ref });
    } else if (value.type === 'text')
      items.push({
        ...box,
        type: 'text',
        text: str(value.text),
        size: value.size === 'sm' || value.size === 'lg' ? value.size : 'md',
      });
    else if (value.type === 'frame')
      items.push({
        ...box,
        type: 'frame',
        color: color(value.color),
        title: str(value.title, 120),
      });
    else if (
      value.type === 'image' &&
      typeof value.path === 'string' &&
      /^campaigns\/[0-9a-f-]{36}\/boards\/[\w.-]+$/.test(value.path)
    )
      items.push({ ...box, type: 'image', path: value.path });
    else if (value.type === 'pdf' && isCampaignFilePath(value.path))
      items.push({
        ...box,
        type: 'pdf',
        path: value.path,
        name: campaignFileName(str(value.name, 200)),
        size: byteCount(value.size),
      });
    else if (
      value.type === 'video' &&
      typeof value.videoId === 'string' &&
      UUID.test(value.videoId)
    )
      items.push({
        ...box,
        type: 'video',
        videoId: value.videoId,
        name: oneLine(value.name, 120) || 'Vídeo',
      });
    else if (value.type === 'music') {
      const music = { name: oneLine(value.name, 200), link: oneLine(value.link, 500) };
      // Vazia só na tela, recém-criada; pela API, `boardItemsFrom` pede nome ou link.
      items.push({ ...box, type: 'music', ...music });
    } else if (
      value.type === 'arrow' &&
      typeof value.from === 'string' &&
      typeof value.to === 'string'
    )
      items.push({ id, type: 'arrow', from: value.from, to: value.to });
  }
  // Setas só entre blocos que existem.
  const ids = new Set(items.filter((item) => item.type !== 'arrow').map((item) => item.id));
  return items.filter(
    (item) =>
      item.type !== 'arrow' || (ids.has(item.from) && ids.has(item.to) && item.from !== item.to),
  );
}

/** Ponto onde a reta do centro de `box` até `toward` cruza a borda de `box`. */
export function edgePoint(box: BoxBase, toward: { x: number; y: number }) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const dx = toward.x - cx;
  const dy = toward.y - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const scale = Math.min(Math.abs(box.w / 2 / (dx || 1e-9)), Math.abs(box.h / 2 / (dy || 1e-9)));
  return { x: cx + dx * scale, y: cy + dy * scale };
}

/** Como o mestre reconhece o cartão numa lista (destino dos botões de ramificação). */
export function boardItemLabel(item: BoxItem): string {
  if (item.type === 'frame') return `Moldura: ${item.title || 'sem título'}`;
  if (item.type === 'image') return 'Imagem';
  if (item.type === 'pdf') return `PDF: ${item.name}`;
  if (item.type === 'video') return `Vídeo: ${item.name}`;
  if (item.type === 'character') return `Personagem: ${item.name || 'sem nome'}`;
  if (item.type === 'speech')
    return `Fala de ${item.speaker || 'NPC'}: ${item.text || 'sem texto'}`;
  if (item.type === 'music') return `Música: ${item.name || item.link || 'sem nome'}`;
  const line = item.text.split('\n').find((entry) => entry.trim());
  return line ?? (item.type === 'note' ? 'Nota vazia' : 'Texto vazio');
}

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;

/**
 * Revelação que este bloco pode reaproveitar ao ser liberado. Um card copiado antigamente divide a
 * mesma Revelação com o original: reaproveitá-la trocaria o texto do outro, então cria uma nova.
 */
export const ownHandoutId = (item: BoxItem, items: readonly BoardItem[]): string | undefined =>
  items.some(
    (other) =>
      other.type !== 'arrow' && other.id !== item.id && other.handoutId === item.handoutId,
  )
    ? undefined
    : item.handoutId;

/**
 * Título e texto da Revelação criada ao liberar um bloco do quadro: nota e texto viram o próprio
 * texto (a primeira linha é o título); imagem leva o título da moldura em que está, se houver.
 */
export function boardReleaseFields(
  item: BoxItem,
  items: readonly BoardItem[],
): { title: string; body: string; speechColor?: SpeechColor } {
  const clip = (value: string) => {
    const line =
      value
        .split('\n')
        .find((entry) => entry.trim())
        ?.trim() ?? '';
    return line.length > 120 ? `${line.slice(0, 117)}…` : line;
  };
  if (item.type === 'note' || item.type === 'text') {
    const title = clip(item.text) || 'Anotação do mestre';
    return { title, body: item.text.trim() };
  }
  if (item.type === 'speech')
    return {
      title: item.speaker.trim() || 'Alguém fala',
      body: item.text.trim(),
      speechColor: item.color,
    };
  if (item.type === 'frame') return { title: clip(item.title) || 'Moldura', body: '' };
  if (item.type === 'character') return { title: item.name || 'Personagem', body: '' };
  if (item.type === 'music') return { title: item.name || 'Música', body: '' };
  if (item.type === 'pdf') return { title: clip(item.name) || 'Documento', body: '' };
  if (item.type === 'video') return { title: clip(item.name) || 'Vídeo', body: '' };
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;
  const frame = items.find(
    (entry) =>
      entry.type === 'frame' &&
      cx >= entry.x &&
      cx <= entry.x + entry.w &&
      cy >= entry.y &&
      cy <= entry.y + entry.h,
  );
  return { title: (frame?.type === 'frame' && clip(frame.title)) || 'Imagem', body: '' };
}
