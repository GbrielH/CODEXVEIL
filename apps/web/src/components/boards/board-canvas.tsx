'use client';

import {
  CAMPAIGN_FILES_BUCKET,
  CAMPAIGN_MEDIA_BUCKET,
  campaignFileName,
  campaignFilePath,
  campaignFileProblem,
  deleteCampaignFile,
  isCampaignFilePath,
  releaseBoardItem,
  releaseNpcSheet,
  saveBoardItems,
  setCampaignHandoutRevealed,
  setCreatureVisibility,
  signedFileUrls,
  signedMediaUrls,
} from '@codexveil/database';
import { IMAGE_EXTENSIONS, validateImageFile } from '@codexveil/validation';
import {
  ArrowUpRight,
  Copy,
  Eye,
  ExternalLink,
  EyeOff,
  FileText,
  FileUp,
  Frame,
  GitBranch,
  ImagePlus,
  Lock,
  LockOpen,
  Maximize,
  MessageCircle,
  Minus,
  Music,
  Plus,
  Redo2,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  UserPlus,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BranchButtons, BranchEditor } from '@/components/sessions/branch-buttons';
import { SpeechBalloon, speechColorLabels } from '@/components/ui/speech-balloon';
import { boardOptions, type BranchOption } from '@/lib/branches';
import { failureMessage } from '@/lib/client-errors';
import { prepareImageForUpload } from '@/lib/images';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { Select } from '@/components/ui/select';
import { useContextMenu } from '@/components/ui/context-menu';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/use-confirm';
import type { CampaignPerson } from '@/lib/campaign-people';
import { campaignPath } from '@/lib/routes';
import { PeoplePicker, PersonFace } from './people-picker';
import {
  BOARD_COLORS,
  COLOR_STYLES,
  MIN_SIZE,
  boardReleaseFields,
  edgePoint,
  musicCommand,
  newId,
  personIdOf,
  type BoardColor,
  type BoardItem,
  type BoxItem,
  type MusicItem,
  type PdfItem,
  type PersonRef,
} from './board-items';

interface View {
  x: number;
  y: number;
  zoom: number;
}

type Gesture =
  | { kind: 'pan'; startX: number; startY: number; origin: View }
  | { kind: 'move'; startX: number; startY: number; origins: Map<string, { x: number; y: number }> }
  | { kind: 'resize'; id: string; startX: number; startY: number; w: number; h: number };

/** Cópia de blocos entre quadros (localStorage, com a memória da página como reserva). */
const BOARD_CLIPBOARD_KEY = 'codexveil:quadro-copia';
let memoryClipboard: BoardItem[] = [];

const TEXT_SIZES = { sm: 'text-sm', md: 'text-lg', lg: 'text-3xl font-display' } as const;
const clampZoom = (zoom: number) => Math.min(2.5, Math.max(0.2, zoom));

/** Personagens com card no quadro, para saber quando o elenco mudou. */
const castOf = (items: readonly BoardItem[]) =>
  items
    .flatMap((item) => (item.type === 'character' ? [personIdOf(item)] : []))
    .sort()
    .join();

/** Caixinha de música: nome, link e o botão que copia o comando do bot do Discord. */
function MusicBox({
  item,
  editing,
  ring,
  onChange,
  onDone,
  onCopy,
}: {
  item: MusicItem;
  editing: boolean;
  ring: string;
  onChange: (values: Partial<MusicItem>) => void;
  onDone: () => void;
  onCopy: () => void;
}) {
  const command = musicCommand(item);
  const fields = [
    { key: 'name', label: 'Nome da música', max: 200 },
    { key: 'link', label: 'Link (opcional)', max: 500 },
  ] as const;
  return (
    <div
      className={`flex h-full w-full items-center gap-2 overflow-hidden rounded-lg border border-line-strong bg-raised p-2 shadow-lg ${ring}`}
      onBlur={(event) => {
        if (editing && !event.currentTarget.contains(event.relatedTarget)) onDone();
      }}
    >
      <Music className="h-7 w-7 shrink-0 text-fg-brand" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {editing ? (
          fields.map((field, index) => (
            <input
              key={field.key}
              autoFocus={index === 0}
              value={item[field.key]}
              maxLength={field.max}
              aria-label={field.label}
              placeholder={field.label}
              onChange={(event) => onChange({ [field.key]: event.target.value })}
              onPointerDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.key === 'Enter' && onDone()}
              className="w-full rounded border border-line bg-canvas px-2 py-0.5 text-sm text-fg"
            />
          ))
        ) : (
          <>
            <strong className="line-clamp-2 text-sm break-words text-fg select-none">
              {item.name || item.link || 'Clique duas vezes para pôr a música'}
            </strong>
            {item.name && item.link ? (
              <span className="truncate text-xs text-fg-muted select-none">{item.link}</span>
            ) : null}
          </>
        )}
      </div>
      {command && !editing ? (
        <button
          type="button"
          title={`Copia “${command}” para colar no Discord`}
          aria-label={`Copiar ${item.name || item.link} para o Discord`}
          onPointerDown={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
          onClick={onCopy}
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-line px-2 text-xs text-fg hover:bg-hover"
        >
          <Copy className="h-4 w-4" aria-hidden="true" /> Copiar
        </button>
      ) : null}
    </div>
  );
}

/** Cartão do PDF: nome, tamanho e o botão que abre o arquivo noutra aba. */
function PdfCard({ item, ring, onOpen }: { item: PdfItem; ring: string; onOpen: () => void }) {
  return (
    <div
      className={`flex h-full w-full items-center gap-3 overflow-hidden rounded-lg border border-line-strong bg-raised p-3 shadow-lg ${ring}`}
    >
      <FileText className="h-9 w-9 shrink-0 text-fg-brand" aria-hidden="true" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <strong className="line-clamp-2 text-sm break-words text-fg select-none">
          {item.name}
        </strong>
        <span className="text-xs text-fg-muted select-none">
          PDF{item.size ? ` · ${formatFileSize(item.size)}` : ''}
        </span>
      </span>
      <button
        type="button"
        aria-label={`Abrir o PDF ${item.name}`}
        onPointerDown={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onClick={onOpen}
        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-line px-2 text-xs text-fg hover:bg-hover"
      >
        <ExternalLink className="h-4 w-4" aria-hidden="true" /> Abrir
      </button>
    </div>
  );
}

const formatFileSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;

/** Largura e altura naturais da imagem (para o bloco nascer com a proporção certa). */
function imageSize(file: File): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve({ w: image.naturalWidth || 400, h: image.naturalHeight || 300 });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      resolve({ w: 400, h: 300 });
      URL.revokeObjectURL(url);
    };
    image.src = url;
  });
}

/**
 * Quadro livre (estilo Miro): notas, textos, falas (balão), molduras e setas que o mestre arrasta à vontade.
 * Arrastar o fundo move a visão; a roda do mouse aproxima. Salva sozinho, um instante depois de
 * cada mudança. Ctrl+Z desfaz e Ctrl+Shift+Z (ou Ctrl+Y) refaz. Imagens entram pelo botão ou
 * colando (Ctrl+V). Shift ou Ctrl + clique seleciona vários; Ctrl+A seleciona tudo; Ctrl+C copia,
 * Ctrl+V cola (inclusive em outro quadro) e Ctrl+D duplica. `readOnly` (campanha arquivada) só deixa mover a visão e aproximar.
 * Botão direito numa imagem, nota ou texto (ou "Liberar" na barra, com o bloco selecionado) entrega
 * o bloco aos jogadores como uma Revelação, sem sair do quadro; o mesmo menu oculta de volta e
 * bloqueia o bloco no lugar. O card de personagem entra no elenco da sessão e, liberado, aparece na
 * Biblioteca dos jogadores; a fala pode ser ligada a um personagem, para o mestre ver a foto.
 */
export function BoardCanvas({
  campaignId,
  sessionId,
  boardId,
  boardTitle,
  branchOptions,
  focusItem = null,
  initialItems,
  initialImageUrls,
  initialVersion,
  readOnly,
  handouts = {},
  people,
}: {
  campaignId: string;
  sessionId: string;
  boardId: string;
  boardTitle: string;
  /** Destinos fora deste quadro para os botões de ramificação. */
  branchOptions: BranchOption[];
  /** Cartão a centralizar e destacar ao abrir (chegou por um botão de ramificação). */
  focusItem?: string | null;
  initialItems: BoardItem[];
  /** Endereços assinados das imagens já no quadro, por caminho. */
  initialImageUrls: Record<string, string>;
  initialVersion: number;
  readOnly: boolean;
  /** Revelações já criadas a partir deste quadro: id → está liberada agora. */
  handouts?: Record<string, boolean>;
  /** NPCs e inimigos da campanha, para os cards e as falas. */
  people: CampaignPerson[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirm, confirmDialog] = useConfirm();
  const [openMenu, menuElement] = useContextMenu();
  const [released, setReleased] = useState<Record<string, boolean>>(handouts);
  const [releasing, setReleasing] = useState<string | null>(null);
  const [items, setItems] = useState<BoardItem[]>(initialItems);
  const [selected, setSelected] = useState<string | null>(null);
  // Seleção múltipla: blocos somados com Shift ou Ctrl + clique (o principal fica em `selected`).
  const [multi, setMulti] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [connectFrom, setConnectFrom] = useState<string | null | undefined>(undefined);
  const [view, setView] = useState<View>({ x: 40, y: 40, zoom: 1 });
  const [status, setStatus] = useState<'saved' | 'pending' | 'saving' | 'error'>('saved');
  const [error, setError] = useState<string | null>(null);
  // Personagem liberado ou ocultado aqui: vale na hora, antes de a página recarregar.
  const [personState, setPersonState] = useState<
    Record<string, Pick<CampaignPerson, 'released' | 'publicCardId'>>
  >({});
  // Escolha aberta: um card novo ou quem fala no balão indicado.
  const [picking, setPicking] = useState<{ speech: string | null } | null>(null);
  const surface = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const version = useRef(initialVersion);
  const dirty = useRef(false);
  const blocked = useRef(false);
  const [imageUrls, setImageUrls] = useState(initialImageUrls);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  // Desfazer/refazer: fotos da lista antes de cada mudança (até 100).
  const past = useRef<BoardItem[][]>([]);
  const future = useRef<BoardItem[][]>([]);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Uma gravação por vez: a seguinte espera a anterior devolver a versão nova.
  const saving = useRef<Promise<void>>(Promise.resolve());
  const savedCast = useRef(castOf(initialItems));
  const persist = useCallback(
    (list: BoardItem[]) => {
      saving.current = saving.current.then(async () => {
        if (blocked.current) return;
        try {
          const cast = castOf(list);
          version.current = await saveBoardItems(
            getSupabaseBrowserClient(),
            boardId,
            list,
            version.current,
          );
          // Entrou ou saiu um personagem: o painel do elenco, ao lado, se atualiza.
          if (cast !== savedCast.current) {
            savedCast.current = cast;
            router.refresh();
          }
          // Mudou durante a gravação: continua pendente até a próxima.
          if (itemsRef.current !== list) return;
          dirty.current = false;
          setStatus('saved');
          setError(null);
        } catch (cause) {
          blocked.current = true;
          setStatus('error');
          setError(failureMessage(cause, 'Não foi possível salvar o quadro.'));
        }
      });
    },
    [boardId, router],
  );

  // Salvamento automático (espera parar de mexer).
  useEffect(() => {
    if (readOnly || !dirty.current || blocked.current) return;
    setStatus('pending');
    const timer = setTimeout(() => {
      setStatus('saving');
      persist(items);
    }, 800);
    return () => clearTimeout(timer);
  }, [items, persist, readOnly]);

  // Trocar de quadro ou de tela logo depois de mexer: grava o que ainda não tinha ido.
  useEffect(
    () => () => {
      if (dirty.current && !blocked.current) persist(itemsRef.current);
    },
    [persist],
  );

  // Aviso ao sair com mudanças não salvas.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  /** Guarda a lista atual no histórico (antes de uma mudança ou do início de um gesto). */
  const snapshot = useCallback(() => {
    past.current = [...past.current.slice(-99), itemsRef.current];
    future.current = [];
  }, []);

  /** `record: false` nas mudanças contínuas de um gesto (a foto foi tirada no início dele). */
  const change = useCallback(
    (update: (current: BoardItem[]) => BoardItem[], record = true) => {
      if (record) snapshot();
      dirty.current = true;
      setItems(update);
    },
    [snapshot],
  );

  const undo = useCallback(() => {
    const previous = past.current.pop();
    if (!previous) return;
    future.current.push(itemsRef.current);
    dirty.current = true;
    setItems(previous);
    setSelected(null);
  }, []);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(itemsRef.current);
    dirty.current = true;
    setItems(next);
    setSelected(null);
  }, []);

  const toWorld = (clientX: number, clientY: number) => {
    const rect = surface.current?.getBoundingClientRect();
    return {
      x: (clientX - (rect?.left ?? 0) - view.x) / view.zoom,
      y: (clientY - (rect?.top ?? 0) - view.y) / view.zoom,
    };
  };

  const removeSelected = useCallback(() => {
    const ids = new Set(selected ? [selected, ...multi] : multi);
    // Bloqueado não some por engano com a tecla Delete.
    const held = itemsRef.current.filter(
      (item) => item.type !== 'arrow' && item.locked && ids.has(item.id),
    );
    for (const item of held) ids.delete(item.id);
    if (held.length)
      toast({
        tone: 'info',
        title: held.length === 1 ? 'Este bloco está bloqueado.' : 'Há blocos bloqueados.',
        description: 'Para apagar, desbloqueie antes com o botão direito.',
      });
    if (ids.size === 0) return;
    const kept = (list: BoardItem[]) =>
      list.filter(
        (item) =>
          !ids.has(item.id) && !(item.type === 'arrow' && (ids.has(item.from) || ids.has(item.to))),
      );
    const drop = () => {
      change(kept);
      setSelected(null);
      setMulti([]);
    };
    // PDF: apagar o último cartão dele apaga também o arquivo, então pergunta antes.
    const left = new Set(kept(itemsRef.current).flatMap((i) => (i.type === 'pdf' ? [i.path] : [])));
    const pdfs = itemsRef.current.filter(
      (item): item is PdfItem => item.type === 'pdf' && ids.has(item.id) && !left.has(item.path),
    );
    if (!pdfs.length) return drop();
    void (async () => {
      if (
        !(await confirm({
          title: pdfs.length === 1 ? `Apagar “${pdfs[0]!.name}”?` : `Apagar ${pdfs.length} PDFs?`,
          description:
            'O arquivo sai do quadro e some para os jogadores que já o receberam. Não dá para desfazer. Se outro quadro usa o mesmo PDF, ele continua lá.',
          confirmLabel: 'Apagar o PDF',
        }))
      )
        return;
      const paths = new Set(pdfs.map((item) => item.path));
      drop();
      // Fora do desfazer: o arquivo não volta mais.
      const without = (list: BoardItem[]) =>
        list.filter((item) => !(item.type === 'pdf' && paths.has(item.path)));
      past.current = past.current.map(without);
      future.current = future.current.map(without);
      // O banco só solta o arquivo depois que o quadro salvo não o usa mais.
      persist(kept(itemsRef.current));
      await saving.current;
      if (blocked.current) return;
      try {
        for (const path of paths)
          await deleteCampaignFile(getSupabaseBrowserClient(), campaignId, path);
        toast({ tone: 'success', title: pdfs.length === 1 ? 'PDF apagado.' : 'PDFs apagados.' });
      } catch (cause) {
        toast({
          tone: 'danger',
          title: 'O PDF saiu do quadro, mas não foi possível apagar o arquivo',
          description: failureMessage(cause, 'Confira em Sessão, nas Revelações.'),
        });
      }
    })();
  }, [selected, multi, change, toast, confirm, persist, campaignId]);

  /** Copia os blocos selecionados (e as setas entre eles) para colar neste ou em outro quadro. */
  const copySelection = useCallback(() => {
    const ids = new Set(selected ? [selected, ...multi] : multi);
    if (ids.size === 0) return false;
    const copied = itemsRef.current.filter(
      (item) =>
        (item.type !== 'arrow' && ids.has(item.id)) ||
        (item.type === 'arrow' && ids.has(item.from) && ids.has(item.to)),
    );
    try {
      window.localStorage.setItem(BOARD_CLIPBOARD_KEY, JSON.stringify(copied));
    } catch {
      // Sem armazenamento: a cópia fica só na memória desta página.
    }
    memoryClipboard = copied;
    return true;
  }, [selected, multi]);

  /** Cola a cópia com ids novos, deslocada para não ficar em cima da original. */
  const paste = useCallback(() => {
    let copied: BoardItem[] = memoryClipboard;
    try {
      const raw = window.localStorage.getItem(BOARD_CLIPBOARD_KEY);
      if (raw) copied = JSON.parse(raw) as BoardItem[];
    } catch {
      // Usa a cópia da memória.
    }
    // PDF copiado de outra campanha: o arquivo é só dela.
    copied = copied.filter(
      (item) => item.type !== 'pdf' || isCampaignFilePath(item.path, campaignId),
    );
    if (!copied.length) return;
    const ids = new Map(copied.map((item) => [item.id, newId()]));
    const pasted = copied.map((item) =>
      item.type === 'arrow'
        ? { ...item, id: ids.get(item.id)!, from: ids.get(item.from)!, to: ids.get(item.to)! }
        : // A cópia nasce solta, mesmo que o original esteja bloqueado.
          { ...item, id: ids.get(item.id)!, x: item.x + 32, y: item.y + 32, locked: undefined },
    );
    change((list) => [...list, ...pasted]);
    const boxes = pasted.filter((item) => item.type !== 'arrow').map((item) => item.id);
    setSelected(boxes[0] ?? null);
    setMulti(boxes.slice(1));
  }, [change, campaignId]);

  useEffect(() => {
    if (readOnly) return;
    const onKey = (event: KeyboardEvent) => {
      if (editing || picking || (event.target as HTMLElement | null)?.closest('input, textarea'))
        return;
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
        return;
      }
      if (mod && event.key.toLowerCase() === 'c') {
        if (copySelection()) event.preventDefault();
        return;
      }
      if (mod && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        if (copySelection()) paste();
        return;
      }
      if (mod && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        const boxes = itemsRef.current
          .filter((item) => item.type !== 'arrow')
          .map((item) => item.id);
        setSelected(boxes[0] ?? null);
        setMulti(boxes.slice(1));
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') removeSelected();
      if (event.key === 'Escape') {
        setMulti([]);
        setSelected(null);
        setConnectFrom(undefined);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, editing, picking, removeSelected, undo, redo, copySelection, paste]);

  // ---- Gestos ----
  const onPointerMove = (event: ReactPointerEvent) => {
    const current = gesture.current;
    if (!current) return;
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;
    if (current.kind === 'pan') {
      setView({ ...current.origin, x: current.origin.x + dx, y: current.origin.y + dy });
    } else if (current.kind === 'move') {
      change(
        (list) =>
          list.map((item) => {
            const origin = current.origins.get(item.id);
            return origin && item.type !== 'arrow'
              ? {
                  ...item,
                  x: Math.round(origin.x + dx / view.zoom),
                  y: Math.round(origin.y + dy / view.zoom),
                }
              : item;
          }),
        false,
      );
    } else {
      change(
        (list) =>
          list.map((item) =>
            item.id === current.id && item.type !== 'arrow'
              ? {
                  ...item,
                  w: Math.max(MIN_SIZE, Math.round(current.w + dx / view.zoom)),
                  h: Math.max(MIN_SIZE, Math.round(current.h + dy / view.zoom)),
                }
              : item,
          ),
        false,
      );
    }
  };
  const endGesture = () => {
    gesture.current = null;
  };

  const startPan = (event: ReactPointerEvent) => {
    if (event.button !== 0 && event.button !== 1) return;
    setSelected(null);
    setMulti([]);
    setEditing(null);
    gesture.current = { kind: 'pan', startX: event.clientX, startY: event.clientY, origin: view };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };

  const startMove = (event: ReactPointerEvent, item: BoxItem) => {
    event.stopPropagation();
    // Botão direito abre o menu do bloco (onContextMenu), sem começar a arrastar.
    if (event.button === 2) return;
    if (readOnly) return startPan(event);
    // Modo seta: o primeiro clique escolhe a origem; o segundo, o destino.
    if (connectFrom !== undefined) {
      if (connectFrom === null) setConnectFrom(item.id);
      else if (connectFrom !== item.id) {
        const from = connectFrom;
        change((list) => [...list, { id: newId(), type: 'arrow', from, to: item.id }]);
        setConnectFrom(undefined);
      }
      return;
    }
    const additive = event.shiftKey || event.ctrlKey || event.metaKey;
    const inGroup = selected === item.id || multi.includes(item.id);
    if (additive) {
      if (inGroup && selected !== item.id) {
        setMulti((list) => list.filter((id) => id !== item.id));
        return;
      }
      if (!inGroup) {
        if (selected) setMulti((list) => [...list, item.id]);
        else setSelected(item.id);
      }
    } else if (!inGroup) {
      setSelected(item.id);
      setMulti([]);
    }
    if (editing === item.id) return;
    // Bloqueado: o clique seleciona, mas arrastar por cima move o quadro.
    if (item.locked) {
      gesture.current = { kind: 'pan', startX: event.clientX, startY: event.clientY, origin: view };
      surface.current?.setPointerCapture(event.pointerId);
      return;
    }
    const origins = new Map<string, { x: number; y: number }>([
      [item.id, { x: item.x, y: item.y }],
    ]);
    // Grupo selecionado: todos se movem juntos.
    if (inGroup || additive)
      for (const other of items)
        if (
          other.type !== 'arrow' &&
          !other.locked &&
          (other.id === selected || multi.includes(other.id)) &&
          !origins.has(other.id)
        )
          origins.set(other.id, { x: other.x, y: other.y });
    // Moldura leva junto o que está dentro dela.
    if (item.type === 'frame') {
      for (const other of items) {
        if (other.type === 'arrow' || other.locked || other.id === item.id) continue;
        if (
          other.x >= item.x &&
          other.y >= item.y &&
          other.x + other.w <= item.x + item.w &&
          other.y + other.h <= item.y + item.h
        ) {
          origins.set(other.id, { x: other.x, y: other.y });
        }
      }
    }
    snapshot();
    gesture.current = { kind: 'move', startX: event.clientX, startY: event.clientY, origins };
    surface.current?.setPointerCapture(event.pointerId);
  };

  const startResize = (event: ReactPointerEvent, item: BoxItem) => {
    event.stopPropagation();
    snapshot();
    gesture.current = {
      kind: 'resize',
      id: item.id,
      startX: event.clientX,
      startY: event.clientY,
      w: item.w,
      h: item.h,
    };
    surface.current?.setPointerCapture(event.pointerId);
  };

  // Roda do mouse: só aproxima/afasta o quadro. O listener é nativo e não passivo porque o
  // `onWheel` do React é passivo e não consegue impedir que a página role junto.
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      // Trackpad (pinça) manda passos pequenos; mouse, passos de ~100.
      const factor =
        Math.abs(event.deltaY) < 50
          ? Math.exp(-event.deltaY * 0.01)
          : event.deltaY < 0
            ? 1.1
            : 1 / 1.1;
      setView((current) => {
        const zoom = clampZoom(current.zoom * factor);
        return {
          zoom,
          x: px - ((px - current.x) / current.zoom) * zoom,
          y: py - ((py - current.y) / current.zoom) * zoom,
        };
      });
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  const zoomBy = (factor: number) => {
    const rect = surface.current?.getBoundingClientRect();
    const px = (rect?.width ?? 800) / 2;
    const py = (rect?.height ?? 600) / 2;
    const zoom = clampZoom(view.zoom * factor);
    setView({
      zoom,
      x: px - ((px - view.x) / view.zoom) * zoom,
      y: py - ((py - view.y) / view.zoom) * zoom,
    });
  };

  /** Centraliza o cartão na tela e o faz brilhar. `false` se ele não está neste quadro. */
  const [flash, setFlash] = useState<string | null>(null);
  const focusOn = useCallback((id: string) => {
    const item = itemsRef.current.find((entry) => entry.id === id);
    const rect = surface.current?.getBoundingClientRect();
    if (!item || item.type === 'arrow' || !rect) return false;
    const zoom = clampZoom(Math.min(1, (rect.width - 80) / item.w, (rect.height - 80) / item.h));
    setView({
      zoom,
      x: rect.width / 2 - (item.x + item.w / 2) * zoom,
      y: rect.height / 2 - (item.y + item.h / 2) * zoom,
    });
    surface.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFlash(id);
    window.setTimeout(() => setFlash((current) => (current === id ? null : current)), 3000);
    return true;
  }, []);
  useEffect(() => {
    if (!focusItem) return;
    const timer = window.setTimeout(() => focusOn(focusItem), 100);
    return () => window.clearTimeout(timer);
  }, [focusItem, focusOn]);

  const fit = () => {
    const boxes = items.filter((item): item is BoxItem => item.type !== 'arrow');
    const rect = surface.current?.getBoundingClientRect();
    if (!boxes.length || !rect) return setView({ x: 40, y: 40, zoom: 1 });
    const minX = Math.min(...boxes.map((b) => b.x));
    const minY = Math.min(...boxes.map((b) => b.y));
    const maxX = Math.max(...boxes.map((b) => b.x + b.w));
    const maxY = Math.max(...boxes.map((b) => b.y + b.h));
    const zoom = clampZoom(
      Math.min((rect.width - 80) / (maxX - minX), (rect.height - 80) / (maxY - minY)),
    );
    setView({
      zoom,
      x: 40 - minX * zoom + (rect.width - 80 - (maxX - minX) * zoom) / 2,
      y: 40 - minY * zoom,
    });
  };

  // ---- Criação ----
  const [branching, setBranching] = useState(false);
  const [paint, setPaint] = useState<BoardColor>('amber');
  const add = (type: 'note' | 'text' | 'speech' | 'frame' | 'music') => {
    const rect = surface.current?.getBoundingClientRect();
    const center = toWorld(
      (rect?.left ?? 0) + (rect?.width ?? 800) / 2,
      (rect?.top ?? 0) + (rect?.height ?? 600) / 2,
    );
    const id = newId();
    const item: BoxItem =
      type === 'note'
        ? { id, type, x: center.x - 100, y: center.y - 70, w: 200, h: 140, color: paint, text: '' }
        : type === 'text'
          ? { id, type, x: center.x - 120, y: center.y - 30, w: 240, h: 60, text: '', size: 'md' }
          : type === 'speech'
            ? {
                id,
                type,
                x: center.x - 150,
                y: center.y - 70,
                w: 300,
                h: 140,
                color: paint,
                speaker: '',
                text: '',
              }
            : type === 'music'
              ? { id, type, x: center.x - 140, y: center.y - 45, w: 280, h: 90, name: '', link: '' }
              : {
                  id,
                  type,
                  x: center.x - 250,
                  y: center.y - 175,
                  w: 500,
                  h: 350,
                  color: paint,
                  title: 'Moldura',
                };
    change((list) => (type === 'frame' ? [item, ...list] : [...list, item]));
    setSelected(id);
    if (type !== 'frame') setEditing(id);
  };

  // ---- Personagens ----
  const personById = new Map(
    people.map((person) => [person.id, { ...person, ...personState[person.id] }]),
  );
  const personOf = (item: BoardItem) => personById.get(personIdOf(item) ?? '') ?? null;
  const refOf = (person: CampaignPerson): PersonRef =>
    person.kind === 'character'
      ? { characterId: person.id, creatureId: undefined }
      : { creatureId: person.id, characterId: undefined };

  const pickPerson = (person: CampaignPerson) => {
    const speechId = picking?.speech ?? null;
    setPicking(null);
    if (speechId) {
      const speech = itemsRef.current.find((item) => item.id === speechId);
      if (speech?.type !== 'speech') return;
      // O nome escrito à mão ("Voz no rádio") fica; o do personagem anterior é trocado.
      const written = speech.speaker.trim();
      const keep = written && written !== personOf(speech)?.name;
      patch(speechId, { ...refOf(person), ...(keep ? {} : { speaker: person.name }) });
      return;
    }
    const rect = surface.current?.getBoundingClientRect();
    const center = toWorld(
      (rect?.left ?? 0) + (rect?.width ?? 800) / 2,
      (rect?.top ?? 0) + (rect?.height ?? 600) / 2,
    );
    const id = newId();
    change((list) => [
      ...list,
      {
        id,
        type: 'character',
        x: center.x - 130,
        y: center.y - 48,
        w: 260,
        h: 96,
        name: person.name,
        ...refOf(person),
      },
    ]);
    setSelected(id);
    setMulti([]);
  };

  const patch = (id: string, values: Partial<BoxItem>, record = true) =>
    change(
      (list) =>
        list.map((item) =>
          item.id === id && item.type !== 'arrow' ? ({ ...item, ...values } as BoxItem) : item,
        ),
      record,
    );

  /** Abre a edição do texto (uma foto no histórico para a edição inteira). */
  const startEditing = (id: string) => {
    snapshot();
    setEditing(id);
  };

  // ---- Imagens ----
  const addImages = async (files: Iterable<File>) => {
    const list = [...files].filter((file) => file.type.startsWith('image/')).slice(0, 5);
    if (!list.length || readOnly) return;
    setUploading(true);
    setError(null);
    try {
      const client = getSupabaseBrowserClient();
      const rect = surface.current?.getBoundingClientRect();
      const center = toWorld(
        (rect?.left ?? 0) + (rect?.width ?? 800) / 2,
        (rect?.top ?? 0) + (rect?.height ?? 600) / 2,
      );
      const added: BoxItem[] = [];
      const urls: Record<string, string> = {};
      for (const [index, original] of list.entries()) {
        const { file } = await prepareImageForUpload(original, 'scene');
        const check = validateImageFile(file, 'media');
        if (!check.ok) throw new Error(check.message);
        const path = `campaigns/${campaignId}/boards/${newId()}.${IMAGE_EXTENSIONS[check.mimeType]}`;
        const { error: uploadError } = await client.storage
          .from(CAMPAIGN_MEDIA_BUCKET)
          .upload(path, file, { contentType: check.mimeType, upsert: false });
        if (uploadError) throw uploadError;
        Object.assign(urls, await signedMediaUrls(client, [path]));
        const size = await imageSize(file);
        const scale = Math.min(1, 400 / Math.max(size.w, size.h));
        const w = Math.max(MIN_SIZE, Math.round(size.w * scale));
        const h = Math.max(MIN_SIZE, Math.round(size.h * scale));
        added.push({
          id: newId(),
          type: 'image',
          path,
          x: center.x - w / 2 + index * 24,
          y: center.y - h / 2 + index * 24,
          w,
          h,
        });
      }
      setImageUrls((current) => ({ ...current, ...urls }));
      change((current) => [...current, ...added]);
      setSelected(added.at(-1)?.id ?? null);
    } catch (cause) {
      setError(failureMessage(cause, 'Não foi possível enviar a imagem.'));
    } finally {
      setUploading(false);
    }
  };

  // ---- PDFs ----
  const addPdf = async (file: File) => {
    if (readOnly) return;
    setError(null);
    const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
    const problem = campaignFileProblem(file.size, head);
    if (problem) return setError(problem);
    setUploadingPdf(true);
    try {
      const path = campaignFilePath(campaignId, crypto.randomUUID());
      const { error: uploadError } = await getSupabaseBrowserClient()
        .storage.from(CAMPAIGN_FILES_BUCKET)
        .upload(path, file, { contentType: 'application/pdf', upsert: false });
      if (uploadError) throw uploadError;
      const rect = surface.current?.getBoundingClientRect();
      const center = toWorld(
        (rect?.left ?? 0) + (rect?.width ?? 800) / 2,
        (rect?.top ?? 0) + (rect?.height ?? 600) / 2,
      );
      const id = newId();
      change((list) => [
        ...list,
        {
          id,
          type: 'pdf',
          path,
          name: campaignFileName(file.name),
          size: file.size,
          x: center.x - 150,
          y: center.y - 45,
          w: 300,
          h: 90,
        },
      ]);
      setSelected(id);
      setMulti([]);
    } catch (cause) {
      setError(failureMessage(cause, 'Não foi possível enviar o PDF. Tente de novo.'));
    } finally {
      setUploadingPdf(false);
    }
  };

  const openPdf = async (item: PdfItem) => {
    // A aba abre já no clique: depois da espera, o navegador a bloquearia.
    const tab = window.open('', '_blank');
    const url = (await signedFileUrls(getSupabaseBrowserClient(), [item.path]))[item.path];
    if (url && tab) {
      tab.opener = null;
      tab.location.href = url;
      return;
    }
    tab?.close();
    toast({
      tone: 'danger',
      title: 'Não foi possível abrir o PDF',
      description: url
        ? 'O navegador bloqueou a nova aba. Libere pop-ups para o Codexveil.'
        : 'O arquivo não foi encontrado.',
    });
  };

  // Colar imagem (Ctrl+V) em qualquer lugar da página, fora de campos de texto.
  const pasteHandler = useRef<(event: ClipboardEvent) => void>(() => undefined);
  useEffect(() => {
    pasteHandler.current = (event: ClipboardEvent) => {
      if (readOnly || (event.target as HTMLElement | null)?.closest('input, textarea')) return;
      const files = [...(event.clipboardData?.files ?? [])].filter((file) =>
        file.type.startsWith('image/'),
      );
      if (files.length) {
        event.preventDefault();
        void addImages(files);
        return;
      }
      // Sem imagem na área de transferência: cola os blocos copiados do quadro (Ctrl+C).
      event.preventDefault();
      paste();
    };
  });
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => pasteHandler.current(event);
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const selectedItem = items.find((item) => item.id === selected);
  const boxes = new Map(
    items.filter((item): item is BoxItem => item.type !== 'arrow').map((item) => [item.id, item]),
  );
  const frames = items.filter((item) => item.type === 'frame');
  const others = items.filter(
    (item): item is BoxItem =>
      item.type === 'note' ||
      item.type === 'text' ||
      item.type === 'speech' ||
      item.type === 'character' ||
      item.type === 'music' ||
      item.type === 'pdf' ||
      item.type === 'image',
  );
  const arrows = items.filter((item) => item.type === 'arrow');

  const copyMusic = async (item: MusicItem) => {
    const command = musicCommand(item);
    if (!command) return;
    try {
      await navigator.clipboard.writeText(command);
      toast({ tone: 'success', title: 'Copiado para colar no Discord', description: command });
    } catch {
      toast({
        tone: 'danger',
        title: 'O navegador não deixou copiar',
        description: `Copie à mão: ${command}`,
      });
    }
  };

  // ---- Liberar aos jogadores ----
  const isReleased = (item: BoxItem) =>
    item.type === 'character'
      ? Boolean(personOf(item)?.released)
      : Boolean(item.handoutId && released[item.handoutId]);
  const releasable = (item: BoardItem | undefined): item is BoxItem =>
    !!item &&
    ((item.type === 'character' && personOf(item) !== null) ||
      item.type === 'image' ||
      item.type === 'pdf' ||
      item.type === 'note' ||
      item.type === 'text' ||
      item.type === 'speech');

  /** Card de personagem: mostra ou esconde o registro na Biblioteca dos jogadores. */
  const showPerson = async (item: BoxItem, visible: boolean) => {
    const person = personOf(item);
    if (!person) return;
    if (
      visible &&
      !(await confirm({
        title: `Liberar ${person.name} para os jogadores?`,
        description:
          person.kind === 'character'
            ? 'Aparece na hora na Biblioteca deles, só com nome e linha curta. A ficha, os números e os segredos continuam só seus.'
            : 'Aparece na hora na Biblioteca deles, com nome, foto e descrição. Os números e os segredos continuam só seus.',
        confirmLabel: 'Liberar',
        tone: 'primary',
      }))
    )
      return;
    setReleasing(item.id);
    try {
      const client = getSupabaseBrowserClient();
      let publicCardId = person.publicCardId;
      if (publicCardId)
        await setCreatureVisibility(client, publicCardId, visible ? 'members' : 'gm');
      else if (visible)
        publicCardId = await releaseNpcSheet(client, campaignId, {
          characterId: person.id,
          name: person.name,
          subtitle: person.subtitle,
          kind: person.npcKind,
        });
      setPersonState((current) => ({
        ...current,
        [person.id]: { released: visible, publicCardId },
      }));
      toast({
        tone: 'success',
        title: visible
          ? `${person.name} já está na Biblioteca dos jogadores.`
          : `${person.name} saiu da Biblioteca dos jogadores.`,
      });
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'A visibilidade não mudou',
        description: failureMessage(cause, 'Tente novamente.'),
      });
    } finally {
      setReleasing(null);
    }
  };

  const release = async (item: BoxItem) => {
    if (item.type === 'character') return showPerson(item, true);
    if (
      !(await confirm({
        title: 'Liberar este bloco para os jogadores?',
        description:
          'O quadro é só seu: nada nele está marcado para os jogadores. O bloco vira uma Revelação e aparece na hora para eles, na aba Sessão (Revelações e anexos).' +
          (item.type === 'speech' && item.speaker.trim()
            ? ` Eles leem a fala com o nome “${item.speaker.trim()}”, sem a foto.`
            : item.type === 'pdf'
              ? ' Eles abrem o arquivo inteiro: confira se não há segredo nele.'
              : ''),
        confirmLabel: 'Liberar',
        tone: 'primary',
      }))
    )
      return;
    setReleasing(item.id);
    try {
      const fields = boardReleaseFields(item, itemsRef.current);
      const handoutId = await releaseBoardItem(getSupabaseBrowserClient(), campaignId, {
        handoutId: item.handoutId,
        ...fields,
        imagePath: item.type === 'image' ? item.path : null,
        file: item.type === 'pdf' ? { path: item.path, name: item.name } : null,
      });
      setReleased((current) => ({ ...current, [handoutId]: true }));
      if (handoutId !== item.handoutId) patch(item.id, { handoutId });
      toast({ tone: 'success', title: 'Liberado para os jogadores.' });
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'Não foi possível liberar',
        description: failureMessage(cause, 'Tente novamente.'),
      });
    } finally {
      setReleasing(null);
    }
  };

  const hide = async (item: BoxItem) => {
    if (item.type === 'character') return showPerson(item, false);
    if (!item.handoutId) return;
    setReleasing(item.id);
    try {
      await setCampaignHandoutRevealed(getSupabaseBrowserClient(), item.handoutId, false);
      setReleased((current) => ({ ...current, [item.handoutId!]: false }));
      toast({ tone: 'success', title: 'Ocultado dos jogadores.' });
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'Não foi possível ocultar',
        description: failureMessage(cause, 'Tente novamente.'),
      });
    } finally {
      setReleasing(null);
    }
  };

  const menuFor = (event: ReactMouseEvent, item: BoxItem) => {
    if (readOnly) return;
    // Dentro de uma seleção, bloquear vale para todos os selecionados.
    const group = selected === item.id || multi.includes(item.id);
    const ids = new Set(group ? [...(selected ? [selected] : []), ...multi] : [item.id]);
    if (!group) {
      setSelected(item.id);
      setMulti([]);
    }
    const person = personOf(item);
    const shown = isReleased(item);
    const many = ids.size > 1 ? ` (${ids.size} blocos)` : '';
    openMenu(
      event,
      [
        ...(releasable(item)
          ? [
              shown
                ? {
                    label: 'Ocultar dos jogadores',
                    icon: <EyeOff className="h-4 w-4" aria-hidden="true" />,
                    onSelect: () => void hide(item),
                  }
                : {
                    label: 'Liberar para os jogadores',
                    icon: <Eye className="h-4 w-4" aria-hidden="true" />,
                    onSelect: () => void release(item),
                  },
            ]
          : []),
        ...(item.type === 'music' && musicCommand(item)
          ? [
              {
                label: 'Copiar para o Discord',
                icon: <Copy className="h-4 w-4" aria-hidden="true" />,
                onSelect: () => void copyMusic(item),
              },
            ]
          : []),
        ...(item.type === 'pdf'
          ? [
              {
                label: 'Abrir o PDF',
                icon: <ExternalLink className="h-4 w-4" aria-hidden="true" />,
                onSelect: () => void openPdf(item),
              },
            ]
          : []),
        ...(item.type === 'speech'
          ? [
              {
                label: person ? 'Trocar quem fala' : 'Anexar a um personagem',
                icon: <UserPlus className="h-4 w-4" aria-hidden="true" />,
                onSelect: () => setPicking({ speech: item.id }),
              },
            ]
          : []),
        ...(item.type === 'speech' && personIdOf(item)
          ? [
              {
                label: 'Soltar do personagem',
                onSelect: () => patch(item.id, { creatureId: undefined, characterId: undefined }),
              },
            ]
          : []),
        ...(person
          ? [
              {
                label: `Abrir a ficha de ${person.name}`,
                icon: <ExternalLink className="h-4 w-4" aria-hidden="true" />,
                onSelect: () => window.open(person.href, '_blank', 'noopener'),
              },
            ]
          : []),
        {
          label: `${item.locked ? 'Desbloquear' : 'Bloquear'}${many}`,
          icon: item.locked ? (
            <LockOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Lock className="h-4 w-4" aria-hidden="true" />
          ),
          onSelect: () =>
            change((list) =>
              list.map((entry) =>
                entry.type !== 'arrow' && ids.has(entry.id)
                  ? { ...entry, locked: item.locked ? undefined : (true as const) }
                  : entry,
              ),
            ),
        },
      ],
      item.type === 'frame' || item.type === 'music'
        ? `${item.type === 'frame' ? 'Moldura' : 'Música'} (só você vê)`
        : shown
          ? 'Liberado para os jogadores'
          : 'Só você vê este bloco',
    );
  };

  const toolButton =
    'inline-flex h-9 items-center gap-1.5 rounded-md border border-line px-2.5 text-sm text-fg hover:bg-hover disabled:opacity-50 aria-pressed:border-fg-brand aria-pressed:bg-hover';

  const renderBox = (item: BoxItem) => {
    const isSelected = selected === item.id || multi.includes(item.id);
    const isEditing = editing === item.id;
    const source = connectFrom === item.id;
    const person = personOf(item);
    const ring = isSelected || source ? 'ring-2 ring-fg-brand' : '';
    return (
      <div
        key={item.id}
        style={{ left: item.x, top: item.y, width: item.w, height: item.h }}
        className={`absolute touch-none ${flash === item.id ? 'branch-target rounded-lg' : ''} ${item.type === 'frame' ? '' : 'z-10'} ${readOnly || item.locked ? '' : 'cursor-grab active:cursor-grabbing'}`}
        onPointerDown={(event) => startMove(event, item)}
        onContextMenu={(event) => menuFor(event, item)}
        onDoubleClick={(event) => {
          event.stopPropagation();
          if (item.type === 'character') {
            if (person) window.open(person.href, '_blank', 'noopener');
          } else if (item.type === 'pdf') void openPdf(item);
          else if (!readOnly && item.type !== 'image') startEditing(item.id);
        }}
      >
        {item.type === 'frame' ? (
          <div
            className={`h-full w-full rounded-lg border-2 border-dashed ${COLOR_STYLES[item.color].frame} ${ring}`}
          >
            {isEditing ? (
              <input
                autoFocus
                value={item.title}
                maxLength={120}
                onChange={(event) => patch(item.id, { title: event.target.value }, false)}
                onBlur={() => setEditing(null)}
                onKeyDown={(event) => event.key === 'Enter' && setEditing(null)}
                onPointerDown={(event) => event.stopPropagation()}
                className="m-2 rounded bg-canvas px-2 py-1 text-sm text-fg"
              />
            ) : (
              <p className="px-3 py-2 font-display text-sm text-fg-secondary">{item.title}</p>
            )}
          </div>
        ) : item.type === 'image' ? (
          <div className={`h-full w-full overflow-hidden rounded-md bg-raised shadow-lg ${ring}`}>
            {imageUrls[item.path] ? (
              // eslint-disable-next-line @next/next/no-img-element -- endereço assinado do Storage, temporário
              <img
                src={imageUrls[item.path]}
                alt=""
                draggable={false}
                className="pointer-events-none h-full w-full object-contain"
              />
            ) : (
              <p className="p-3 text-xs text-fg-muted">Imagem indisponível</p>
            )}
          </div>
        ) : item.type === 'music' ? (
          <MusicBox
            item={item}
            editing={isEditing}
            ring={ring}
            onChange={(values) => patch(item.id, values, false)}
            onDone={() => setEditing(null)}
            onCopy={() => void copyMusic(item)}
          />
        ) : item.type === 'pdf' ? (
          <PdfCard item={item} ring={ring} onOpen={() => void openPdf(item)} />
        ) : item.type === 'character' ? (
          <div
            className={`flex h-full w-full items-center gap-3 overflow-hidden rounded-lg border border-line-strong bg-raised p-2 shadow-lg ${ring}`}
          >
            <PersonFace person={person} className="aspect-square h-full max-w-[45%] rounded-md" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <strong className="line-clamp-2 font-display text-base leading-tight break-words text-fg">
                {person?.name ?? item.name}
              </strong>
              <span className="truncate text-xs text-fg-muted">
                {person
                  ? `${person.npcKind === 'monster' ? 'Inimigo' : 'NPC'}${person.archived ? ' · arquivado' : ''}`
                  : 'Ficha não encontrada na Biblioteca'}
              </span>
              {person ? (
                <a
                  href={person.href}
                  target="_blank"
                  rel="noopener"
                  draggable={false}
                  onPointerDown={(event) => event.stopPropagation()}
                  className="w-fit text-xs text-fg-brand underline underline-offset-2"
                >
                  Abrir ficha
                </a>
              ) : null}
            </span>
          </div>
        ) : item.type === 'speech' ? (
          <SpeechBalloon
            portrait={
              person ? (
                <PersonFace person={person} className="h-9 w-9 rounded-full border-ink-900" />
              ) : undefined
            }
            fill
            color={item.color}
            className={ring && `rounded-[1.75rem] ${ring}`}
            speaker={
              isEditing ? (
                <input
                  value={item.speaker}
                  maxLength={120}
                  aria-label="Quem fala"
                  placeholder="Quem fala"
                  onChange={(event) => patch(item.id, { speaker: event.target.value }, false)}
                  onPointerDown={(event) => event.stopPropagation()}
                  onBlur={(event) => {
                    if (!event.currentTarget.closest('figure')?.contains(event.relatedTarget))
                      setEditing(null);
                  }}
                  className="min-w-0 flex-1 border-b border-ink-900/40 bg-transparent font-bold outline-none placeholder:text-ink-900/50"
                />
              ) : (
                <span className="truncate">
                  {item.speaker || person?.name || 'Quem fala?'}
                  {person && item.speaker && item.speaker !== person.name ? (
                    <span className="font-normal normal-case"> ({person.name})</span>
                  ) : null}
                </span>
              )
            }
          >
            {isEditing ? (
              <textarea
                autoFocus
                value={item.text}
                maxLength={5000}
                aria-label="Fala"
                placeholder="O que ele diz…"
                onChange={(event) => patch(item.id, { text: event.target.value }, false)}
                onPointerDown={(event) => event.stopPropagation()}
                onBlur={(event) => {
                  if (!event.currentTarget.closest('figure')?.contains(event.relatedTarget))
                    setEditing(null);
                }}
                className="min-h-0 w-full flex-1 resize-none bg-transparent font-serif text-base outline-none placeholder:text-ink-900/50"
              />
            ) : (
              <p className="min-h-0 flex-1 overflow-hidden font-serif text-base leading-snug break-words whitespace-pre-wrap select-none">
                {item.text ||
                  (readOnly ? (
                    ''
                  ) : (
                    <span className="opacity-60">Clique duas vezes para escrever a fala</span>
                  ))}
              </p>
            )}
          </SpeechBalloon>
        ) : (
          <div
            className={`h-full w-full overflow-hidden rounded-md ${
              item.type === 'note'
                ? `${COLOR_STYLES[item.color].note} p-3 shadow-lg`
                : 'p-1 text-fg'
            } ${ring}`}
          >
            {isEditing ? (
              <textarea
                autoFocus
                value={item.text}
                maxLength={5000}
                onChange={(event) => patch(item.id, { text: event.target.value }, false)}
                onBlur={() => setEditing(null)}
                onPointerDown={(event) => event.stopPropagation()}
                placeholder="Escreva…"
                className={`h-full w-full resize-none bg-transparent outline-none ${item.type === 'text' ? TEXT_SIZES[item.size] : 'text-sm'}`}
              />
            ) : (
              <p
                className={`h-full whitespace-pre-wrap break-words select-none ${item.type === 'text' ? TEXT_SIZES[item.size] : 'text-sm'}`}
              >
                {item.text ||
                  (readOnly ? (
                    ''
                  ) : (
                    <span className="opacity-50">Clique duas vezes para escrever</span>
                  ))}
              </p>
            )}
          </div>
        )}
        {item.buttons?.length ? (
          <BranchButtons
            campaignId={campaignId}
            sessionId={sessionId}
            buttons={item.buttons.filter((button) => button.label.trim() && button.target)}
            onCard={(board, id) => board === boardId && focusOn(id)}
            className={`absolute top-full left-0 z-20 w-max max-w-md ${item.type === 'speech' ? 'mt-7' : 'mt-2'}`}
          />
        ) : null}
        {isReleased(item) ? (
          <span className="pointer-events-none absolute -top-2.5 left-2 z-20 inline-flex items-center gap-1 rounded-full border border-verdigris-400/60 bg-canvas px-2 py-0.5 text-[11px] font-semibold text-verdigris-300 shadow">
            <Eye className="h-3 w-3" aria-hidden="true" /> Liberado
          </span>
        ) : null}
        {item.locked ? (
          <span
            title="Bloqueado: botão direito para desbloquear"
            className="pointer-events-none absolute -top-2.5 right-2 z-20 rounded-full border border-line bg-canvas p-1 text-fg-muted shadow"
          >
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span className="sr-only">Bloqueado</span>
          </span>
        ) : null}
        {releasing === item.id ? (
          <span className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-md bg-black/40 text-xs text-white">
            Um instante…
          </span>
        ) : null}
        {isSelected && !readOnly && !isEditing && !item.locked ? (
          <span
            role="presentation"
            onPointerDown={(event) => startResize(event, item)}
            className="absolute -right-1.5 -bottom-1.5 z-20 h-4 w-4 cursor-nwse-resize rounded-sm border-2 border-fg-brand bg-raised"
          />
        ) : null}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-2">
      {confirmDialog}
      {menuElement}
      {picking ? (
        <PeoplePicker
          title={picking.speech ? 'Quem está falando?' : 'Adicionar personagem'}
          description={
            picking.speech
              ? 'O balão passa a mostrar a foto e o nome dele, só para você reconhecer de relance.'
              : 'O card entra no quadro e no elenco desta sessão. Os jogadores só veem quando você liberar.'
          }
          people={people}
          libraryHref={campaignPath(campaignId, '/biblioteca')}
          onPick={pickPerson}
          onClose={() => setPicking(null)}
        />
      ) : null}
      {readOnly ? null : (
        <div
          className="flex flex-wrap items-center gap-2"
          role="toolbar"
          aria-label="Ferramentas do quadro"
        >
          <button type="button" className={toolButton} onClick={() => add('note')}>
            <StickyNote className="h-4 w-4" aria-hidden="true" /> Nota
          </button>
          <button type="button" className={toolButton} onClick={() => add('text')}>
            <Type className="h-4 w-4" aria-hidden="true" /> Texto
          </button>
          <button
            type="button"
            className={toolButton}
            onClick={() => add('speech')}
            title="Balão de fala de um NPC"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" /> Fala
          </button>
          <button
            type="button"
            className={toolButton}
            onClick={() => setPicking({ speech: null })}
            title="Card de um NPC ou inimigo da Biblioteca"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" /> Personagem
          </button>
          <button
            type="button"
            className={toolButton}
            onClick={() => add('music')}
            title="Guarda uma música e copia o comando para o bot do Discord. Não toca aqui."
          >
            <Music className="h-4 w-4" aria-hidden="true" /> Música
          </button>
          <button type="button" className={toolButton} onClick={() => add('frame')}>
            <Frame className="h-4 w-4" aria-hidden="true" /> Moldura
          </button>
          <button
            type="button"
            className={toolButton}
            disabled={uploading}
            onClick={() => fileInput.current?.click()}
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />{' '}
            {uploading ? 'Enviando…' : 'Imagem'}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            hidden
            onChange={(event) => {
              if (event.target.files) void addImages(event.target.files);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            className={toolButton}
            disabled={uploadingPdf}
            title="Um PDF de até 20 MB. Só você vê até liberar."
            onClick={() => pdfInput.current?.click()}
          >
            <FileUp className="h-4 w-4" aria-hidden="true" /> {uploadingPdf ? 'Enviando…' : 'PDF'}
          </button>
          <input
            ref={pdfInput}
            type="file"
            accept="application/pdf,.pdf"
            aria-label="Escolher um PDF"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void addPdf(file);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            className={toolButton}
            aria-pressed={connectFrom !== undefined}
            onClick={() => setConnectFrom((current) => (current === undefined ? null : undefined))}
          >
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" /> Seta
          </button>
          <span className="flex items-center gap-1" aria-label="Cor">
            {BOARD_COLORS.map((name) => (
              <button
                key={name}
                type="button"
                aria-label={`Cor: ${speechColorLabels[name]}`}
                title={speechColorLabels[name]}
                aria-pressed={paint === name}
                onClick={() => {
                  setPaint(name);
                  if (
                    selectedItem &&
                    (selectedItem.type === 'note' ||
                      selectedItem.type === 'speech' ||
                      selectedItem.type === 'frame')
                  )
                    patch(selectedItem.id, { color: name });
                }}
                className={`h-6 w-6 rounded-full border-2 ${COLOR_STYLES[name].swatch} ${paint === name ? 'border-fg' : 'border-transparent'}`}
              />
            ))}
          </span>
          {selectedItem?.type === 'speech' ? (
            <button
              type="button"
              className={toolButton}
              onClick={() => setPicking({ speech: selectedItem.id })}
              title="Liga o balão a um NPC ou inimigo: mostra a foto e o nome de quem fala"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {personOf(selectedItem) ? 'Trocar quem fala' : 'Anexar a personagem'}
            </button>
          ) : null}
          {selectedItem?.type === 'text' ? (
            <Select
              size="sm"
              aria-label="Tamanho do texto"
              value={selectedItem.size}
              onChange={(event) =>
                patch(selectedItem.id, { size: event.target.value as 'sm' | 'md' | 'lg' })
              }
              className="min-w-40"
            >
              <option value="sm">Pequeno</option>
              <option value="md">Médio</option>
              <option value="lg">Título</option>
            </Select>
          ) : null}
          <button
            type="button"
            className={toolButton}
            onClick={undo}
            aria-label="Desfazer"
            title="Desfazer (Ctrl+Z)"
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={toolButton}
            onClick={redo}
            aria-label="Refazer"
            title="Refazer (Ctrl+Shift+Z)"
          >
            <Redo2 className="h-4 w-4" aria-hidden="true" />
          </button>
          {selectedItem && selectedItem.type !== 'arrow' ? (
            <button
              type="button"
              className={toolButton}
              aria-pressed={branching}
              onClick={() => setBranching((current) => !current)}
              title="Botões que levam você a outro cartão, conforme a escolha dos jogadores"
            >
              <GitBranch className="h-4 w-4" aria-hidden="true" /> Ramificações
            </button>
          ) : null}
          {releasable(selectedItem) ? (
            isReleased(selectedItem) ? (
              <button
                type="button"
                className={toolButton}
                disabled={releasing !== null}
                onClick={() => void hide(selectedItem)}
              >
                <EyeOff className="h-4 w-4" aria-hidden="true" /> Ocultar dos jogadores
              </button>
            ) : (
              <button
                type="button"
                className={toolButton}
                disabled={releasing !== null}
                onClick={() => void release(selectedItem)}
              >
                <Eye className="h-4 w-4" aria-hidden="true" /> Liberar para os jogadores
              </button>
            )
          ) : null}
          <button
            type="button"
            className={toolButton}
            disabled={!selected}
            onClick={removeSelected}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Apagar
          </button>
          <span className="ml-auto text-xs text-fg-muted" role="status">
            {status === 'saved' ? 'Salvo' : status === 'error' ? 'Não salvo' : 'Salvando…'}
          </span>
        </div>
      )}
      {!readOnly && branching && selectedItem && selectedItem.type !== 'arrow' ? (
        <BranchEditor
          buttons={selectedItem.buttons ?? []}
          options={[
            ...boardOptions({ id: boardId, title: boardTitle }, items).filter(
              (option) => option.target !== `quadro:${boardId}:${selectedItem.id}`,
            ),
            ...branchOptions,
          ]}
          onChange={(buttons) => patch(selectedItem.id, { buttons })}
        />
      ) : null}
      {!readOnly && connectFrom === undefined ? (
        <p className="text-xs text-fg-muted">
          {multi.length
            ? `${multi.length + (selected ? 1 : 0)} blocos selecionados: arraste para mover juntos, Delete apaga, Ctrl+C copia e Ctrl+D duplica.`
            : 'Dica: o botão direito num bloco libera para os jogadores e também bloqueia no lugar. Shift ou Ctrl + clique seleciona vários; Ctrl+C e Ctrl+V copiam e colam (até entre quadros).'}
        </p>
      ) : null}
      {connectFrom !== undefined ? (
        <p className="text-xs text-fg-muted">
          {connectFrom === null
            ? 'Clique no bloco de origem da seta.'
            : 'Agora clique no bloco de destino. Esc cancela.'}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      <div
        ref={surface}
        onPointerDown={startPan}
        onPointerMove={onPointerMove}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        className="relative h-[70vh] min-h-96 touch-none overflow-hidden rounded-lg border border-line bg-canvas select-none"
        style={{
          backgroundImage: 'radial-gradient(circle, rgb(148 130 190 / 0.25) 1px, transparent 1px)',
          backgroundSize: `${24 * view.zoom}px ${24 * view.zoom}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
        >
          {frames.map((item) => renderBox(item as BoxItem))}
          <svg
            className="pointer-events-none absolute top-0 left-0 z-[5] overflow-visible"
            width="1"
            height="1"
            aria-hidden="true"
          >
            <defs>
              <marker
                id={`seta-${boardId}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M0,0 L10,5 L0,10 z" fill="currentColor" className="text-fg-secondary" />
              </marker>
            </defs>
            {arrows.map((arrow) => {
              const from = boxes.get(arrow.from);
              const to = boxes.get(arrow.to);
              if (!from || !to) return null;
              const start = edgePoint(from, { x: to.x + to.w / 2, y: to.y + to.h / 2 });
              const end = edgePoint(to, { x: from.x + from.w / 2, y: from.y + from.h / 2 });
              const isSelected = selected === arrow.id;
              return (
                <g key={arrow.id} className="text-fg-secondary">
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="transparent"
                    strokeWidth={14}
                    className={readOnly ? '' : 'pointer-events-auto cursor-pointer'}
                    onPointerDown={(event) => {
                      if (readOnly) return;
                      event.stopPropagation();
                      setSelected(arrow.id);
                    }}
                  />
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="currentColor"
                    strokeWidth={isSelected ? 3 : 2}
                    className={isSelected ? 'text-fg-brand' : ''}
                    markerEnd={`url(#seta-${boardId})`}
                  />
                </g>
              );
            })}
          </svg>
          {others.map(renderBox)}
        </div>

        <div
          className="absolute right-3 bottom-3 flex items-center gap-1 rounded-md border border-line bg-raised p-1 shadow"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            aria-label="Afastar"
            className="rounded p-1.5 hover:bg-hover"
            onClick={() => zoomBy(1 / 1.2)}
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="w-12 text-center text-xs text-fg-muted tabular-nums">
            {Math.round(view.zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Aproximar"
            className="rounded p-1.5 hover:bg-hover"
            onClick={() => zoomBy(1.2)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Ver tudo"
            title="Ver tudo"
            className="rounded p-1.5 hover:bg-hover"
            onClick={fit}
          >
            <Maximize className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {items.length === 0 ? (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-fg-muted">
            {readOnly
              ? 'O quadro está vazio.'
              : 'Quadro vazio. Use Nota, Texto, Fala, Personagem, Moldura, Imagem ou PDF acima (ou cole uma imagem); arraste o fundo para mover a visão.'}
          </p>
        ) : null}
      </div>
    </div>
  );
}
