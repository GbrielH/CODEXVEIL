'use client';

import {
  CAMPAIGN_MEDIA_BUCKET,
  countTavernUnread,
  deleteTavernMessage,
  tavernImagePath,
  listFriends,
  listCampaignMembers,
  listMyCampaigns,
  listTavernMessages,
  signedMediaUrls,
  sendTavernMessage,
  subscribeToChanges,
  type TavernChannel,
  type TavernMessage,
} from '@codexveil/database';
import { ArrowLeft, Beer, Paperclip, ScrollText, Send, Trash2, Users, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { TomoChat } from '@/components/layout/assistant-card';
import { IMAGE_EXTENSIONS } from '@codexveil/validation';
import { prepareImage } from '@/lib/images';
import type { AvatarIcon } from '@codexveil/validation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '@/components/ui/avatar';
import { cx } from '@/lib/cx';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

interface ChannelOption {
  id: string;
  label: string;
  group: 'Campanhas' | 'Amigos';
  channel: TavernChannel;
  /** Retrato do amigo (campanhas usam o selo com a inicial). */
  icon?: AvatarIcon | null;
  /** Capa da campanha (endereço assinado), quando há. */
  cover?: string | null;
  /** Dono da campanha (para listar as pessoas nas menções). */
  ownerId?: string;
}

/** Cores dos selos das campanhas (escolhida pelo nome, sempre a mesma para a mesma campanha). */
const SEAL_COLORS = [
  'from-wine-600 to-wine-800',
  'from-arcane-400 to-wine-700',
  'from-ember-400 to-wine-700',
  'from-verdigris-400 to-charcoal-800',
  'from-amber-400 to-ember-900',
];
const sealColor = (text: string) =>
  SEAL_COLORS[[...text].reduce((sum, char) => sum + char.charCodeAt(0), 0) % SEAL_COLORS.length]!;

const subscribeNothing = () => () => undefined;
const time = (value: string) =>
  new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/**
 * Taverna: chat livre e flutuante (arrastável, acima até do Tomo). Grupos = campanhas em que a
 * pessoa participa e amigos (conversa direta). Mensagens somem depois de 24 horas.
 */
/** Quando a pessoa leu cada grupo (neste navegador): `c:<campanha>` ou `f:<amigo>` → data ISO. */
const readKey = (userId: string) => `codexveil:taverna-lidas:${userId}`;
function readMarks(userId: string): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(readKey(userId)) ?? '{}') as Record<
      string,
      string
    >;
  } catch {
    return {};
  }
}
function saveMark(userId: string, channelId: string) {
  try {
    window.localStorage.setItem(
      readKey(userId),
      JSON.stringify({ ...readMarks(userId), [channelId]: new Date().toISOString() }),
    );
  } catch {
    // Sem armazenamento: o contador volta a contar ao recarregar.
  }
}

/** Estado compartilhado entre o card do menu e a janela: aberta? quantas não lidas? */
let shared = { open: false, total: 0 };
const listeners = new Set<() => void>();
function setShared(next: Partial<typeof shared>) {
  shared = { ...shared, ...next };
  listeners.forEach((listener) => listener());
}
function useShared() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => shared,
    () => shared,
  );
}
const TOMO_ID = 'tomo';
/** Última conversa aberta nesta aba do navegador: reabrir a Taverna volta para ela. */
let lastChannel = '';

/** Última mensagem em uma linha, para a lista de conversas. */
function previewOf(message: TavernMessage | undefined, userId: string): string | undefined {
  if (!message) return undefined;
  const who = message.fromTomo ? 'Tomo' : message.senderId === userId ? 'Você' : message.senderName;
  return `${who}: ${message.body.trim() || 'enviou uma imagem'}`;
}

/** Card do menu lateral (no lugar do antigo card do Tomo): abre a Taverna e mostra as não lidas. */
export function TavernCard({ compact = false }: { compact?: boolean }) {
  const { total } = useShared();
  const badge = total ? (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ember-400 px-1 text-[0.65rem] font-bold text-white">
      {total > 99 ? '99+' : total}
    </span>
  ) : null;
  return (
    <button
      type="button"
      onClick={() => setShared({ open: true })}
      aria-label={total ? `Abrir a Taverna (${total} não lidas)` : 'Abrir a Taverna'}
      title="Taverna: converse com a mesa, os amigos e o Tomo"
      className={
        compact
          ? 'relative flex h-11 w-11 items-center justify-center rounded-md text-fg-accent hover:bg-hover'
          : 'relative flex h-14 w-full items-center gap-3 overflow-hidden rounded-xl border border-line bg-card px-[3px] text-left hover:border-line-strong hover:bg-hover'
      }
    >
      <span
        className={cx(
          'flex shrink-0 items-center justify-center rounded-md bg-wine-900/60 text-fg-accent',
          compact ? 'h-8 w-8' : 'h-9 w-9',
        )}
      >
        <Beer className="h-5 w-5" aria-hidden="true" />
      </span>
      {compact ? (
        total ? (
          <span className="absolute -top-0.5 -right-0.5">{badge}</span>
        ) : null
      ) : (
        <>
          <span className="transition-opacity duration-150 group-data-[collapsed=true]/shell:opacity-0 min-w-0 flex-1">
            <span className="block text-sm font-medium text-fg">Taverna</span>
            <span className="block truncate text-xs text-fg-muted">
              Converse com a mesa e o Tomo
            </span>
          </span>
          {badge ? (
            <span className="absolute top-1 left-7 group-data-[collapsed=false]/shell:static group-data-[collapsed=false]/shell:pr-2">
              {badge}
            </span>
          ) : null}
        </>
      )}
    </button>
  );
}

export function TavernHost() {
  const { open } = useShared();
  const setOpen = (value: boolean) => setShared({ open: value });
  const [userId, setUserId] = useState<string | null>(null);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

  useEffect(() => {
    void getSupabaseBrowserClient()
      .auth.getUser()
      .then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  // Não lidas: mensagens de outras pessoas depois da última leitura de cada grupo (até 24 h atrás).
  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      setUnread(
        await countTavernUnread(getSupabaseBrowserClient(), userId, readMarks(userId), dayAgo),
      );
    } catch {
      // Sem contador agora; tenta de novo na próxima mensagem.
    }
  }, [userId]);
  useEffect(() => {
    if (!userId) return;
    return subscribeToChanges(
      getSupabaseBrowserClient(),
      'taverna-aviso',
      [{ table: 'tavern_messages' }],
      { onChange: () => void refresh() },
    );
  }, [userId, refresh]);

  const markRead = useCallback(
    (channelId: string) => {
      if (!userId) return;
      saveMark(userId, channelId);
      setUnread((current) => ({ ...current, [channelId]: 0 }));
    },
    [userId],
  );

  const total = Object.values(unread).reduce((sum, value) => sum + value, 0);
  useEffect(() => setShared({ total }), [total]);
  if (!mounted) return null;
  return createPortal(
    <>
      {open ? (
        <TavernPanel
          onClose={() => {
            setOpen(false);
            void refresh();
          }}
          unread={unread}
          onRead={markRead}
        />
      ) : null}
    </>,
    document.body,
  );
}

function TavernPanel({
  onClose,
  unread,
  onRead,
}: {
  onClose: () => void;
  unread: Record<string, number>;
  onRead: (channelId: string) => void;
}) {
  const [userId, setUserId] = useState<string | null>(null);
  const [channels, setChannels] = useState<ChannelOption[] | null>(null);
  const [current, setCurrent] = useState<string>(lastChannel);
  const [messages, setMessages] = useState<TavernMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    void (async () => {
      const { data } = await client.auth.getUser();
      const id = data.user?.id;
      if (!id) return;
      setUserId(id);
      const [campaigns, friends] = await Promise.all([
        listMyCampaigns(client, id),
        listFriends(client, id),
      ]);
      const covers = await signedMediaUrls(
        client,
        campaigns.map((campaign) => campaign.coverPath),
      );
      const options: ChannelOption[] = [
        ...campaigns
          .filter((campaign) => campaign.status === 'active')
          .map((campaign): ChannelOption => ({
            id: `c:${campaign.id}`,
            label: campaign.name,
            group: 'Campanhas',
            channel: { kind: 'campaign', campaignId: campaign.id },
            ownerId: campaign.ownerId,
            cover: campaign.coverPath ? (covers[campaign.coverPath] ?? null) : null,
          })),
        ...friends
          .filter((friend) => friend.status === 'accepted')
          .map((friend): ChannelOption => ({
            id: `f:${friend.userId}`,
            label: friend.displayName,
            group: 'Amigos',
            channel: { kind: 'direct', friendId: friend.userId },
            icon: friend.avatarIcon,
          })),
      ];
      setChannels(options);
      // Sem conversa escolhida, fica na tela inicial; a guardada pode ter deixado de existir.
      setCurrent((existing) =>
        existing === TOMO_ID || options.some((option) => option.id === existing) ? existing : '',
      );
    })().catch(() => setChannels([]));
  }, []);

  const open = (id: string) => {
    if (id === current) return;
    setCurrent(id);
    setDraft('');
    setImage(null);
    setError(null);
    setMembers([]);
  };
  useEffect(() => {
    lastChannel = current;
  }, [current]);
  const [previews, setPreviews] = useState<Record<string, string | undefined>>({});

  const selected = channels?.find((option) => option.id === current) ?? null;
  // Conversas já carregadas: trocar de grupo mostra na hora e atualiza por trás.
  const cache = useRef(new Map<string, TavernMessage[]>());
  const currentRef = useRef(current);
  useEffect(() => {
    currentRef.current = current;
  }, [current]);
  const load = useCallback(async () => {
    if (!selected || !userId) return;
    try {
      const list = await listTavernMessages(getSupabaseBrowserClient(), userId, selected.channel);
      cache.current.set(selected.id, list);
      setPreviews((all) => ({ ...all, [selected.id]: previewOf(list.at(-1), userId) }));
      // Resposta atrasada de outro grupo não sobrescreve a conversa aberta.
      if (currentRef.current !== selected.id) return;
      setMessages(list);
      onRead(selected.id);
      requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
    } catch (cause) {
      setError(failureMessage(cause, 'Não foi possível carregar as mensagens.'));
    }
  }, [selected, userId, onRead]);

  useEffect(() => {
    if (!selected) return;
    const filter =
      selected.channel.kind === 'campaign'
        ? `campaign_id=eq.${selected.channel.campaignId}`
        : undefined;
    return subscribeToChanges(
      getSupabaseBrowserClient(),
      `taverna-${selected.id}`,
      [{ table: 'tavern_messages', ...(filter ? { filter } : {}) }],
      {
        onChange: () => void load(),
      },
    );
  }, [selected, load]);

  // Ao trocar de grupo: o que está guardado aparece já, e a busca começa sem esperar o tempo real.
  useEffect(() => {
    if (!selected) return;
    setMessages(cache.current.get(selected.id) ?? []);
    void load();
  }, [selected, load]);

  // Pré-carrega todas as conversas assim que a lista de grupos chega.
  useEffect(() => {
    if (!channels || !userId) return;
    const client = getSupabaseBrowserClient();
    for (const option of channels) {
      if (cache.current.has(option.id)) continue;
      void listTavernMessages(client, userId, option.channel)
        .then((list) => {
          if (cache.current.has(option.id)) return;
          cache.current.set(option.id, list);
          setPreviews((all) => ({ ...all, [option.id]: previewOf(list.at(-1), userId) }));
        })
        .catch(() => undefined);
    }
  }, [channels, userId]);

  // Imagens das mensagens: endereços assinados, renovados a cada recarga da conversa.
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    const paths = messages
      .map((message) => message.imagePath)
      .filter((path): path is string => Boolean(path) && !imageUrls[path!]);
    if (!paths.length) return;
    void signedMediaUrls(getSupabaseBrowserClient(), paths).then((urls) =>
      setImageUrls((current) => ({ ...current, ...urls })),
    );
  }, [messages, imageUrls]);

  const [image, setImage] = useState<File | null>(null);
  const [tomoThinking, setTomoThinking] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // "@" no fim do texto sugere o Tomo e as pessoas do grupo (no chat de amigo, o amigo).
  const [members, setMembers] = useState<string[]>([]);
  useEffect(() => {
    if (!selected) return;
    if (selected.channel.kind === 'direct') return;
    let alive = true;
    void listCampaignMembers(
      getSupabaseBrowserClient(),
      selected.channel.campaignId,
      selected.ownerId ?? '',
    )
      .then((members) => {
        if (alive)
          setMembers(
            members
              .filter((member) => member.userId !== userId)
              .map((member) => member.displayName),
          );
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [selected, userId]);
  const people = selected?.channel.kind === 'direct' ? [selected.label] : members;
  const mention = /(^|\s)@(\w*)$/.exec(draft);
  const partial = mention?.[2]?.toLowerCase() ?? null;
  const suggestions =
    partial === null
      ? []
      : ['Tomo', ...people]
          .filter(
            (name) => name.toLowerCase().startsWith(partial) && name.toLowerCase() !== partial,
          )
          .slice(0, 6);
  const completeMention = (name: string) =>
    setDraft(
      `${draft.slice(0, draft.length - (partial?.length ?? 0) - 1)}@${name === 'Tomo' ? 'tomo' : name} `,
    );

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    const body = draft.trim();
    if ((!body && !image) || !selected || busy || !userId) return;
    setBusy(true);
    setError(null);
    try {
      const client = getSupabaseBrowserClient();
      let imagePath: string | null = null;
      if (image) {
        const prepared = await prepareImage(image, 'scene');
        if (!prepared.ok) throw new Error(prepared.message);
        imagePath = tavernImagePath(
          selected.channel,
          userId,
          `${crypto.randomUUID()}.${IMAGE_EXTENSIONS[prepared.mimeType]}`,
        );
        const { error: uploadError } = await client.storage
          .from(CAMPAIGN_MEDIA_BUCKET)
          .upload(imagePath, prepared.file, { contentType: prepared.mimeType, upsert: false });
        if (uploadError) throw uploadError;
      }
      await sendTavernMessage(client, selected.channel, body, imagePath);
      setDraft('');
      setImage(null);
      await load();
      // "@tomo" chama o Tomo para responder na conversa.
      if (/@tomo\b/i.test(body)) {
        setTomoThinking(true);
        void fetch('/api/taverna/tomo', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ channel: selected.channel }),
        })
          .then(async (response) => {
            if (!response.ok) setError(await response.text());
            await load();
          })
          .catch(() => setError('O Tomo não conseguiu responder agora.'))
          .finally(() => setTomoThinking(false));
      }
    } catch (cause) {
      setError(
        cause instanceof Error && !('code' in cause)
          ? cause.message
          : failureMessage(cause, 'A mensagem não foi enviada.'),
      );
    } finally {
      setBusy(false);
    }
  };

  const startDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('button, select') || !panelRef.current) return;
    const rect = panelRef.current.getBoundingClientRect();
    const offsetX = event.clientX - rect.left;
    const offsetY = event.clientY - rect.top;
    const move = (moveEvent: PointerEvent) =>
      setPosition({
        x: Math.min(
          Math.max(0, moveEvent.clientX - offsetX),
          Math.max(0, window.innerWidth - rect.width),
        ),
        y: Math.min(
          Math.max(0, moveEvent.clientY - offsetY),
          Math.max(0, window.innerHeight - rect.height),
        ),
      });
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    event.preventDefault();
  };

  // Esc fecha a Taverna (a conversa fica guardada para a próxima abertura).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const callTomo = () => {
    setDraft((text) => (/@tomo\b/i.test(text) ? text : `@tomo ${text}`));
    document.getElementById('taverna-texto')?.focus();
  };
  const group = (name: ChannelOption['group']) =>
    (channels ?? []).filter((option) => option.group === name);
  const campaigns = group('Campanhas');
  const friends = group('Amigos');
  const row = (option: ChannelOption) => (
    <ChannelRow
      key={option.id}
      option={option}
      active={option.id === current}
      unread={option.id === current ? 0 : (unread[option.id] ?? 0)}
      preview={previews[option.id]}
      onOpen={() => open(option.id)}
    />
  );

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Taverna"
      style={
        position ? { left: position.x, top: position.y, right: 'auto', bottom: 'auto' } : undefined
      }
      className="fixed inset-x-2 top-2 bottom-20 z-[110] flex flex-col overflow-hidden rounded-xl border border-line-strong bg-raised shadow-2xl sm:inset-x-auto sm:top-auto sm:left-3 sm:h-[min(640px,calc(100dvh-7rem))] sm:w-[min(780px,calc(100vw-1.5rem))] lg:bottom-4 lg:left-[calc(var(--sidebar-width,16rem)+1rem)]"
    >
      <header
        onPointerDown={startDrag}
        className="flex items-center gap-2 border-b border-line px-3 py-2 select-none sm:cursor-move"
      >
        <Beer className="h-5 w-5 text-fg-accent" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base leading-tight">Taverna</h2>
          <p className="truncate text-xs text-fg-muted">
            Conversas da mesa, dos amigos e do Tomo. Tudo some depois de 24 horas.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar a Taverna"
          title="Fechar (Esc)"
          className="flex h-9 w-9 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>
      <div className="flex min-h-0 flex-1">
        {/* No celular, a lista ocupa a janela toda e some quando uma conversa abre. */}
        <nav
          aria-label="Conversas"
          className={cx(
            'w-full shrink-0 overflow-y-auto border-line bg-sunken/40 p-3 sm:block sm:w-64 sm:border-r sm:p-2',
            current && 'hidden',
          )}
        >
          <Section title="Seu assistente" hint="Tira dúvidas de regra e de tela. Só você vê.">
            <button
              type="button"
              onClick={() => open(TOMO_ID)}
              aria-current={current === TOMO_ID ? 'true' : undefined}
              className={cx(
                'flex w-full items-center gap-2.5 rounded-lg border px-2 py-2 text-left transition-colors',
                current === TOMO_ID
                  ? 'border-wine-400/60 bg-wine-900/60 text-fg'
                  : 'border-line bg-card/60 text-fg-secondary hover:bg-hover hover:text-fg',
              )}
            >
              <Image
                src="/mestre/icone.webp"
                alt=""
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 rounded-md"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">Falar com o Tomo</span>
                <span className="block truncate text-xs text-fg-muted">
                  Pergunte qualquer coisa
                </span>
              </span>
            </button>
          </Section>
          <Section title="Campanhas" hint="Todo mundo da mesa lê.">
            {channels === null ? (
              <p className="px-2 text-sm text-fg-muted">Procurando suas mesas…</p>
            ) : campaigns.length ? (
              <ul className="flex flex-col gap-0.5">{campaigns.map(row)}</ul>
            ) : (
              <EmptyPlace
                text="Você ainda não está em nenhuma campanha."
                href="/campanhas"
                action="Criar ou entrar numa campanha"
                onGo={onClose}
              />
            )}
          </Section>
          <Section title="Amigos" hint="Conversa só entre vocês dois.">
            {channels === null ? null : friends.length ? (
              <ul className="flex flex-col gap-0.5">{friends.map(row)}</ul>
            ) : (
              <EmptyPlace
                text="Você ainda não adicionou amigos."
                href="/amigos"
                action="Adicionar um amigo"
                onGo={onClose}
              />
            )}
          </Section>
        </nav>
        <div className={cx('min-w-0 flex-1 flex-col sm:flex', current ? 'flex' : 'hidden')}>
          {current === '' ? (
            <TavernWelcome
              campaigns={campaigns}
              friends={friends}
              unread={unread}
              onOpen={open}
              loading={channels === null}
            />
          ) : (
            <div className="flex items-center gap-2 border-b border-line bg-card/40 px-2 py-2 sm:px-3">
              <button
                type="button"
                onClick={() => open('')}
                aria-label="Voltar para a lista de conversas"
                className="flex h-9 shrink-0 items-center gap-1 rounded-md px-2 text-sm text-fg-secondary hover:bg-hover hover:text-fg sm:hidden"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Conversas
              </button>
              {selected ? <ChannelIcon option={selected} /> : null}
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-semibold text-fg">
                  {current === TOMO_ID ? 'Tomo, seu assistente' : (selected?.label ?? 'Conversa')}
                </h3>
                <p className="truncate text-xs text-fg-muted">
                  {current === TOMO_ID
                    ? 'Só você vê. Ele conhece a tela que está aberta agora.'
                    : selected?.group === 'Amigos'
                      ? `Só você e ${selected.label} leem.`
                      : members.length
                        ? `Leem: você, ${members.join(', ')}.`
                        : 'Todo mundo desta campanha lê.'}
                </p>
              </div>
              {selected ? (
                <button
                  type="button"
                  onClick={callTomo}
                  title="Põe @tomo na sua mensagem. Ele responde aqui, para todos desta conversa."
                  className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-wine-400/50 bg-wine-950/50 px-2 text-xs text-fg hover:bg-wine-900"
                >
                  <Image
                    src="/mestre/icone.webp"
                    alt=""
                    width={20}
                    height={20}
                    className="h-5 w-5 rounded"
                  />
                  Chamar o Tomo
                </button>
              ) : null}
            </div>
          )}
          {current === TOMO_ID ? <TomoChat /> : null}
          {selected ? (
            <>
              <div
                ref={listRef}
                className="relative flex-1 space-y-2 overflow-y-auto px-3 py-2"
                aria-live="polite"
              >
                {messages.length === 0 ? (
                  // Chat vazio: a cena da taverna (campanhas e amigos têm a sua) com o convite por cima.
                  <div className="absolute inset-0 flex flex-col items-center justify-end overflow-hidden px-6 pb-8 text-center">
                    <Image
                      src={
                        selected.group === 'Amigos'
                          ? '/taverna/amigos.webp'
                          : '/taverna/campanhas.webp'
                      }
                      alt=""
                      fill
                      sizes="520px"
                      className="object-cover"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-raised via-raised/40 to-transparent"
                    />
                    <p className="relative font-display text-lg text-parchment-100 drop-shadow">
                      {selected.group === 'Amigos'
                        ? 'Uma mesa só para vocês…'
                        : 'A taverna está quieta…'}
                    </p>
                    <p className="relative max-w-xs text-sm text-fg-secondary">
                      Ninguém falou nada nas últimas 24 horas. Escreva a primeira mensagem na caixa
                      aqui embaixo.
                    </p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const mine = message.senderId === userId && !message.fromTomo;
                    return (
                      <div
                        key={message.id}
                        className={cx('group flex gap-2', mine && 'flex-row-reverse')}
                      >
                        {message.fromTomo ? (
                          <Image
                            src="/mestre/icone.webp"
                            alt=""
                            width={32}
                            height={32}
                            className="h-8 w-8 shrink-0 rounded-full bg-sunken"
                          />
                        ) : (
                          <Avatar name={message.senderName} icon={message.senderIcon} size="sm" />
                        )}
                        <div
                          className={cx(
                            'max-w-[75%] rounded-lg px-3 py-1.5 text-sm',
                            message.fromTomo
                              ? 'border border-wine-400/50 bg-wine-950/60 text-fg'
                              : mine
                                ? 'bg-wine-800 text-parchment-50'
                                : 'bg-sunken text-fg',
                          )}
                        >
                          {message.fromTomo ? (
                            <p className="text-xs font-semibold text-fg-accent">
                              Tomo · a pedido de {message.senderName}
                            </p>
                          ) : !mine ? (
                            <p className="text-xs font-semibold text-fg-accent">
                              {message.senderName}
                            </p>
                          ) : null}
                          {message.imagePath && imageUrls[message.imagePath] ? (
                            <a href={imageUrls[message.imagePath]} target="_blank" rel="noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element -- endereço assinado do Storage */}
                              <img
                                src={imageUrls[message.imagePath]}
                                alt="Imagem enviada"
                                className="my-1 max-h-60 rounded-md object-contain"
                              />
                            </a>
                          ) : null}
                          {message.body ? (
                            <p className="whitespace-pre-wrap break-words">{message.body}</p>
                          ) : null}
                          <p className="mt-0.5 flex items-center justify-end gap-2 text-[0.65rem] opacity-80">
                            {time(message.createdAt)}
                            {mine ? (
                              <button
                                type="button"
                                aria-label="Apagar mensagem"
                                title="Apagar para todos"
                                className="rounded p-0.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                                onClick={() =>
                                  void deleteTavernMessage(getSupabaseBrowserClient(), message.id)
                                    .then(load)
                                    .catch((cause: unknown) =>
                                      setError(
                                        failureMessage(cause, 'A mensagem não foi apagada.'),
                                      ),
                                    )
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : null}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              {suggestions.length ? (
                <div className="flex flex-wrap gap-1.5 px-3 pt-1">
                  {suggestions.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        completeMention(name);
                        document.getElementById('taverna-texto')?.focus();
                      }}
                      className="flex items-center gap-1.5 rounded-lg border border-wine-400/50 bg-wine-950/80 px-2 py-1 text-sm text-fg shadow-lg hover:bg-wine-900"
                    >
                      {name === 'Tomo' ? (
                        <Image
                          src="/mestre/icone.webp"
                          alt=""
                          width={20}
                          height={20}
                          className="h-5 w-5 rounded"
                        />
                      ) : (
                        <span className="text-fg-accent">@</span>
                      )}
                      {name}
                      {name === 'Tomo' ? (
                        <span className="text-xs text-fg-muted">assistente</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              ) : null}
              {tomoThinking ? (
                <p className="px-3 py-1 text-xs text-fg-muted">
                  O Tomo está consultando o grimório…
                </p>
              ) : /@tomo\b/i.test(draft) ? (
                <p className="px-3 py-1 text-xs text-fg-muted">
                  Escreva sua pergunta depois de @tomo. Ele lê as últimas mensagens daqui e responde
                  para todos desta conversa.
                </p>
              ) : null}
              {image ? (
                <div className="flex items-center gap-2 px-3 py-1 text-xs text-fg-secondary">
                  Imagem: {image.name}
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    aria-label="Tirar a imagem"
                    className="p-1 text-fg-muted hover:text-fg"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : null}
              {error ? (
                <p role="alert" className="px-3 py-1 text-xs text-danger">
                  {error}
                </p>
              ) : null}
              <form
                onSubmit={(event) => void send(event)}
                className="flex gap-2 border-t border-line p-2"
              >
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={(event) => {
                    setImage(event.target.files?.[0] ?? null);
                    event.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  aria-label="Anexar imagem"
                  title="Anexar imagem (ou cole com Ctrl+V)"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line text-fg-muted hover:bg-hover hover:text-fg"
                >
                  <Paperclip className="h-4 w-4" aria-hidden="true" />
                </button>
                <input
                  onPaste={(event) => {
                    const file = [...event.clipboardData.files].find((entry) =>
                      entry.type.startsWith('image/'),
                    );
                    if (file) {
                      event.preventDefault();
                      setImage(file);
                    }
                  }}
                  id="taverna-texto"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={1000}
                  autoComplete="off"
                  placeholder={`Escreva para ${selected.label}…`}
                  aria-label={`Mensagem para ${selected.label}`}
                  className="h-10 min-w-0 flex-1 rounded-md border border-line bg-sunken px-3 text-sm text-fg"
                />
                <button
                  type="submit"
                  disabled={busy || (!draft.trim() && !image)}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-md bg-wine-600 px-3 text-sm text-parchment-50 hover:bg-wine-500 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span className="max-sm:sr-only">Enviar</span>
                </button>
              </form>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Um lugar da lista (assistente, campanhas, amigos) com uma linha dizendo quem lê. */
function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="mb-4">
      <h3 className="px-1 font-display text-sm text-fg-accent">{title}</h3>
      <p className="mb-1.5 px-1 text-xs text-fg-muted">{hint}</p>
      {children}
    </section>
  );
}

function EmptyPlace({
  text,
  href,
  action,
  onGo,
}: {
  text: string;
  href: '/campanhas' | '/amigos';
  action: string;
  onGo: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-line px-2.5 py-2 text-sm text-fg-muted">
      <p>{text}</p>
      <Link href={href} onClick={onGo} className="mt-1 inline-block text-fg-accent underline">
        {action}
      </Link>
    </div>
  );
}

/** Capa da campanha, selo com a inicial ou retrato do amigo. */
function ChannelIcon({ option }: { option: ChannelOption }) {
  if (option.group === 'Amigos')
    return (
      <Avatar name={option.label} icon={option.icon ?? null} size="sm" className="!h-9 !w-9" />
    );
  if (option.cover)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- capa da campanha (endereço assinado do Storage)
      <img
        src={option.cover}
        alt=""
        className="h-9 w-9 shrink-0 rounded-md object-cover ring-1 ring-white/10"
      />
    );
  return (
    <span
      aria-hidden="true"
      className={cx(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-gradient-to-br font-display text-sm text-parchment-50 ring-1 ring-white/10',
        sealColor(option.label),
      )}
    >
      {option.label.trim().charAt(0).toUpperCase()}
    </span>
  );
}

function UnreadBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-ember-400 px-1 text-[0.65rem] font-bold text-white">
      {count > 99 ? '99+' : count}
      <span className="sr-only"> não lidas</span>
    </span>
  );
}

function ChannelRow({
  option,
  active,
  unread,
  preview,
  onOpen,
}: {
  option: ChannelOption;
  active: boolean;
  unread: number;
  preview: string | undefined;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        title={option.label}
        onClick={onOpen}
        aria-current={active ? 'true' : undefined}
        className={cx(
          'relative flex w-full items-center gap-2.5 rounded-md py-2 pr-2 pl-2.5 text-left transition-colors',
          active
            ? 'bg-gradient-to-r from-wine-800/70 to-transparent text-fg before:absolute before:top-1 before:bottom-1 before:left-0 before:w-0.5 before:rounded-full before:bg-wine-400'
            : 'text-fg-secondary hover:bg-hover hover:text-fg',
        )}
      >
        <ChannelIcon option={option} />
        <span className="min-w-0 flex-1">
          <span className={cx('block truncate text-sm', unread > 0 && 'font-semibold text-fg')}>
            {option.label}
          </span>
          <span className="block truncate text-xs text-fg-muted">
            {preview ?? 'Nada nas últimas 24 h'}
          </span>
        </span>
        <UnreadBadge count={unread} />
      </button>
    </li>
  );
}

/** Primeira tela (computador): os três lugares da Taverna, cada um com a sua porta. */
function TavernWelcome({
  campaigns,
  friends,
  unread,
  loading,
  onOpen,
}: {
  campaigns: ChannelOption[];
  friends: ChannelOption[];
  unread: Record<string, number>;
  loading: boolean;
  onOpen: (id: string) => void;
}) {
  const doors = (options: ChannelOption[]) => (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {options.slice(0, 4).map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onOpen(option.id)}
          className="flex max-w-full items-center gap-1.5 rounded-md border border-line bg-raised px-2 py-1.5 text-sm text-fg hover:border-line-strong hover:bg-hover"
        >
          <span className="truncate">{option.label}</span>
          <UnreadBadge count={unread[option.id] ?? 0} />
        </button>
      ))}
      {options.length > 4 ? (
        <span className="self-center text-xs text-fg-muted">e mais na lista ao lado</span>
      ) : null}
    </div>
  );
  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-5">
      <div>
        <h3 className="font-display text-xl text-fg">Com quem você quer falar?</h3>
        <p className="text-sm text-fg-muted">Escolha aqui ou na lista ao lado.</p>
      </div>
      <div className="rounded-lg border border-wine-400/40 bg-wine-950/40 p-3">
        <div className="flex items-center gap-3">
          <Image
            src="/mestre/icone.webp"
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-md"
          />
          <div className="min-w-0 flex-1">
            <h4 className="font-semibold text-fg">Tomo, o assistente</h4>
            <p className="text-sm text-fg-secondary">
              Não entendeu uma regra, um botão ou a sua ficha? Pergunte a ele. Só você vê.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpen(TOMO_ID)}
          className="mt-2 rounded-md bg-wine-600 px-3 py-1.5 text-sm text-parchment-50 hover:bg-wine-500"
        >
          Falar com o Tomo
        </button>
      </div>
      <div className="rounded-lg border border-line bg-card/60 p-3">
        <h4 className="flex items-center gap-2 font-semibold text-fg">
          <ScrollText className="h-4 w-4 text-fg-accent" aria-hidden="true" />O pessoal da sua
          campanha
        </h4>
        <p className="text-sm text-fg-secondary">
          Para combinar horário, mandar foto e falar da história. Mestre e jogadores leem.
        </p>
        {loading ? null : campaigns.length ? (
          doors(campaigns)
        ) : (
          <p className="mt-1 text-sm text-fg-muted">
            Aparece aqui quando você criar uma campanha ou entrar em uma.
          </p>
        )}
      </div>
      <div className="rounded-lg border border-line bg-card/60 p-3">
        <h4 className="flex items-center gap-2 font-semibold text-fg">
          <Users className="h-4 w-4 text-fg-accent" aria-hidden="true" />
          Um amigo
        </h4>
        <p className="text-sm text-fg-secondary">Conversa particular, só entre vocês dois.</p>
        {loading ? null : friends.length ? (
          doors(friends)
        ) : (
          <p className="mt-1 text-sm text-fg-muted">
            Aparece aqui quando um amigo aceitar o seu convite.
          </p>
        )}
      </div>
    </div>
  );
}
