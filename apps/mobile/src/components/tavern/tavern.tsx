import {
  CAMPAIGN_MEDIA_BUCKET,
  countTavernUnread,
  deleteTavernMessage,
  signedMediaUrls,
  tavernImagePath,
  listFriends,
  listCampaignMembers,
  listMyCampaigns,
  listTavernMessages,
  sendTavernMessage,
  subscribeToChanges,
  type TavernChannel,
  type TavernMessage,
} from '@codexveil/database';
import {
  ArrowLeft,
  Beer,
  ChevronRight,
  ImagePlus,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from 'lucide-react-native';
import Storage from 'expo-sqlite/kv-store';
import { useRouter, useSegments } from 'expo-router';
import { pickImage } from '@/lib/images';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase, siteUrl } from '@/lib/supabase';
import { colors, fonts, palette, radii, spacing } from '@/lib/theme';

interface ChannelOption {
  id: string;
  label: string;
  channel: TavernChannel;
  ownerId?: string;
  /** Capa da campanha (endereço assinado), quando há. */
  cover?: string | null;
}

const newImageName = () => `${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;

/** Última mensagem em uma linha, para a lista de conversas. */
function previewOf(message: TavernMessage | undefined, userId: string): string | undefined {
  if (!message) return undefined;
  const who = message.fromTomo ? 'Tomo' : message.senderId === userId ? 'Você' : message.senderName;
  return `${who}: ${message.body.trim() || 'enviou uma imagem'}`;
}

const time = (value: string) =>
  new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/**
 * Taverna no app: botão flutuante (por cima de tudo) que abre o chat com os grupos — campanhas em
 * que a pessoa participa e amigos. Mensagens somem depois de 24 horas.
 */
const readKey = (userId: string) => `codexveil:taverna-lidas:${userId}`;
async function readMarks(userId: string): Promise<Record<string, string>> {
  try {
    return JSON.parse((await Storage.getItem(readKey(userId))) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

/** Quem chama o Tomo de fora (ex.: botão do Painel): abre a Taverna com "@tomo " no rascunho. */
const tomoListeners = new Set<() => void>();
export function openTomo() {
  for (const listener of tomoListeners) listener();
}

/** Abre a Taverna de qualquer tela (ex.: o botão do topo das telas internas). */
const tavernListeners = new Set<() => void>();
export function openTavern() {
  for (const listener of tavernListeners) listener();
}

/** Total de não lidas, para o botão do topo mostrar o mesmo número do flutuante. */
let unreadTotal = 0;
const unreadListeners = new Set<(total: number) => void>();

/**
 * Botão da Taverna no topo das telas internas (ficha, campanha, sessão...). Ali o botão flutuante
 * cobria chips e botões do conteúdo (achado de 20/12: o chip "Corpo inteiro" do Cromo), então ele
 * só flutua nas abas principais.
 */
export function TavernHeaderButton() {
  const [total, setTotal] = useState(unreadTotal);
  useEffect(() => {
    unreadListeners.add(setTotal);
    return () => {
      unreadListeners.delete(setTotal);
    };
  }, []);
  return (
    <Pressable
      onPress={openTavern}
      accessibilityRole="button"
      accessibilityLabel={
        total ? `Abrir a Taverna (${total} mensagens não lidas)` : 'Abrir a Taverna'
      }
      hitSlop={8}
      style={{ paddingHorizontal: 6, paddingVertical: 4 }}
    >
      <Beer size={20} color={colors.fgAccent} />
      {total ? (
        <View style={[styles.badge, { top: -4, right: -4 }]}>
          <AppText style={styles.badgeText}>{total > 99 ? '99+' : total}</AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

export function TavernFloating({ userId }: { userId: string }) {
  const insets = useSafeAreaInsets();
  const segments = useSegments() as string[];
  // Flutua só nas abas principais; nas telas internas o botão fica no topo (TavernHeaderButton).
  const floating = segments[0] === '(app)' && segments[1] === '(tabs)';
  const [open, setOpen] = useState(false);
  const [initialDraft, setInitialDraft] = useState('');
  useEffect(() => {
    const listener = () => {
      setInitialDraft('@tomo ');
      setOpen(true);
    };
    const plain = () => setOpen(true);
    tomoListeners.add(listener);
    tavernListeners.add(plain);
    return () => {
      tomoListeners.delete(listener);
      tavernListeners.delete(plain);
    };
  }, []);
  const [unread, setUnread] = useState<Record<string, number>>({});
  // Não lidas: mensagens de outras pessoas depois da última leitura de cada grupo (até 24 h).
  const refresh = useCallback(async () => {
    try {
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      setUnread(await countTavernUnread(getSupabase(), userId, await readMarks(userId), dayAgo));
    } catch {
      // Tenta de novo na próxima mensagem.
    }
  }, [userId]);
  useEffect(
    () =>
      subscribeToChanges(getSupabase(), 'taverna-aviso', [{ table: 'tavern_messages' }], {
        onChange: () => void refresh(),
      }),
    [refresh],
  );
  const markRead = useCallback(
    (channelId: string, latest?: string) => {
      // Lida até a última mensagem vista (horário do servidor): o relógio do celular pode atrasar.
      const now = Date.now();
      const seen = latest && Date.parse(latest) > now ? latest : new Date(now).toISOString();
      void readMarks(userId).then((marks) =>
        Storage.setItem(readKey(userId), JSON.stringify({ ...marks, [channelId]: seen })),
      );
      setUnread((current) => ({ ...current, [channelId]: 0 }));
    },
    [userId],
  );
  const total = Object.values(unread).reduce((sum, value) => sum + value, 0);
  useEffect(() => {
    unreadTotal = total;
    for (const listener of unreadListeners) listener(total);
  }, [total]);

  return (
    <>
      {floating ? (
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={
            total ? `Abrir a Taverna (${total} mensagens não lidas)` : 'Abrir a Taverna'
          }
          style={[styles.fab, { bottom: insets.bottom + 76 }]}
        >
          <Beer size={22} color={colors.fgAccent} />
          {total ? (
            <View style={styles.badge}>
              <AppText style={styles.badgeText}>{total > 99 ? '99+' : total}</AppText>
            </View>
          ) : null}
        </Pressable>
      ) : null}
      {open ? (
        <TavernModal
          userId={userId}
          unread={unread}
          initialDraft={initialDraft}
          onRead={markRead}
          onClose={() => {
            setOpen(false);
            setInitialDraft('');
            void refresh();
          }}
        />
      ) : null}
    </>
  );
}

function TavernModal({
  userId,
  unread,
  initialDraft = '',
  onRead,
  onClose,
}: {
  userId: string;
  unread: Record<string, number>;
  initialDraft?: string;
  onRead: (channelId: string, latest?: string) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [channels, setChannels] = useState<ChannelOption[] | null>(null);
  const [current, setCurrent] = useState('');
  const [messages, setMessages] = useState<TavernMessage[]>([]);
  const [draft, setDraft] = useState(initialDraft);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [previews, setPreviews] = useState<Record<string, string | undefined>>({});
  const listRef = useRef<FlatList<TavernMessage>>(null);

  useEffect(() => {
    const client = getSupabase();
    Promise.all([listMyCampaigns(client, userId), listFriends(client, userId)])
      .then(async ([campaigns, friends]) => {
        const covers = await signedMediaUrls(
          client,
          campaigns.map((campaign) => campaign.coverPath),
        ).catch((): Record<string, string> => ({}));
        const options: ChannelOption[] = [
          ...campaigns
            .filter((campaign) => campaign.status === 'active')
            .map((campaign): ChannelOption => ({
              id: `c:${campaign.id}`,
              label: campaign.name,
              channel: { kind: 'campaign', campaignId: campaign.id },
              ownerId: campaign.ownerId,
              cover: campaign.coverPath ? (covers[campaign.coverPath] ?? null) : null,
            })),
          ...friends
            .filter((friend) => friend.status === 'accepted')
            .map((friend): ChannelOption => ({
              id: `f:${friend.userId}`,
              label: friend.displayName,
              channel: { kind: 'direct', friendId: friend.userId },
            })),
        ];
        setChannels(options);
        // A lista mostra a última mensagem de cada conversa.
        for (const option of options)
          void listTavernMessages(client, userId, option.channel, 1)
            .then((list) =>
              setPreviews((all) => ({ ...all, [option.id]: previewOf(list.at(-1), userId) })),
            )
            .catch(() => undefined);
      })
      .catch(() => setChannels([]));
  }, [userId]);

  /** Abre uma conversa (ou volta para a lista, com ''). O rascunho vindo de fora é mantido. */
  const openChannel = (id: string) => {
    if (current) {
      setDraft('');
      setImage(null);
    }
    setMembers([]);
    setMessages([]);
    setCurrent(id);
  };
  const selected = channels?.find((option) => option.id === current) ?? null;
  // "@" no fim do texto sugere o Tomo e as pessoas do grupo (no chat de amigo, o amigo).
  const [members, setMembers] = useState<string[]>([]);
  useEffect(() => {
    if (!selected) return;
    if (selected.channel.kind === 'direct') return;
    let alive = true;
    void listCampaignMembers(getSupabase(), selected.channel.campaignId, selected.ownerId ?? '')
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
  const load = useCallback(async () => {
    if (!selected) return;
    try {
      const list = await listTavernMessages(getSupabase(), userId, selected.channel);
      setMessages(list);
      setPreviews((all) => ({ ...all, [selected.id]: previewOf(list.at(-1), userId) }));
      onRead(
        selected.id,
        list.reduce<string | undefined>(
          (max, message) =>
            !max || Date.parse(message.createdAt) > Date.parse(max) ? message.createdAt : max,
          undefined,
        ),
      );
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (error) {
      toast({ tone: 'danger', title: failureMessage(error) });
    }
  }, [selected, userId, toast, onRead]);

  // A busca começa já, sem esperar o tempo real conectar.
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!selected) return;
    const filter =
      selected.channel.kind === 'campaign'
        ? `campaign_id=eq.${selected.channel.campaignId}`
        : undefined;
    return subscribeToChanges(
      getSupabase(),
      `taverna-${selected.id}`,
      [{ table: 'tavern_messages', ...(filter ? { filter } : {}) }],
      {
        onChange: () => void load(),
      },
    );
  }, [selected, load]);

  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    const paths = messages
      .map((message) => message.imagePath)
      .filter((path): path is string => Boolean(path) && !imageUrls[path!]);
    if (!paths.length) return;
    void signedMediaUrls(getSupabase(), paths).then((urls) =>
      setImageUrls((current) => ({ ...current, ...urls })),
    );
  }, [messages, imageUrls]);
  const [image, setImage] = useState<{ bytes: ArrayBuffer; uri: string } | null>(null);
  const [tomoThinking, setTomoThinking] = useState(false);

  const confirmDelete = (id: string) =>
    Alert.alert('Apagar esta mensagem?', 'Ela some para todos desta conversa.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: () =>
          void deleteTavernMessage(getSupabase(), id)
            .then(load)
            .catch((error: unknown) => toast({ tone: 'danger', title: failureMessage(error) })),
      },
    ]);

  const attach = async () => {
    const picked = await pickImage('scene');
    if (!picked) return;
    if (!picked.ok) return toast({ tone: 'danger', title: picked.message });
    setImage({ bytes: picked.bytes, uri: picked.uri });
  };

  const send = async () => {
    const body = draft.trim();
    if ((!body && !image) || !selected || busy) return;
    setBusy(true);
    try {
      const client = getSupabase();
      let imagePath: string | null = null;
      if (image) {
        imagePath = tavernImagePath(selected.channel, userId, newImageName());
        const { error } = await client.storage
          .from(CAMPAIGN_MEDIA_BUCKET)
          .upload(imagePath, image.bytes, { contentType: 'image/webp', upsert: false });
        if (error) throw error;
      }
      await sendTavernMessage(client, selected.channel, body, imagePath);
      setDraft('');
      setImage(null);
      await load();
      // "@tomo" chama o Tomo para responder na conversa (pelo site, com o login do app).
      if (/@tomo\b/i.test(body)) {
        setTomoThinking(true);
        const token = (await client.auth.getSession()).data.session?.access_token;
        void fetch(`${siteUrl}/api/taverna/tomo`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(token ? { authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ channel: selected.channel }),
        })
          .then(async (response) => {
            if (!response.ok) toast({ tone: 'warning', title: await response.text() });
            await load();
          })
          .catch(() => toast({ tone: 'warning', title: 'O Tomo não conseguiu responder agora.' }))
          .finally(() => setTomoThinking(false));
      }
    } catch (error) {
      toast({ tone: 'danger', title: failureMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const goTo = (href: TavernExit) => {
    onClose();
    router.push(href);
  };

  return (
    <Modal
      visible
      animationType="slide"
      // Voltar do Android: da conversa para a lista; da lista, fecha.
      onRequestClose={() => (current ? openChannel('') : onClose())}
    >
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: colors.canvas }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.header, { paddingTop: insets.top + spacing[2] }]}>
          {selected ? (
            <Pressable
              onPress={() => openChannel('')}
              accessibilityRole="button"
              accessibilityLabel="Voltar para a lista de conversas"
              hitSlop={12}
              style={styles.headerButton}
            >
              <ArrowLeft size={22} color={colors.fg} />
            </Pressable>
          ) : (
            <Beer size={20} color={colors.fgAccent} />
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText
              numberOfLines={1}
              style={{ fontFamily: fonts.display, fontSize: 18, color: colors.fg }}
            >
              {selected ? selected.label : 'Taverna'}
            </AppText>
            <AppText variant="small" numberOfLines={1}>
              {!selected
                ? 'Com quem você quer falar?'
                : selected.channel.kind === 'direct'
                  ? 'Só vocês dois leem. Some em 24 horas.'
                  : 'Toda a mesa lê. Some em 24 horas.'}
            </AppText>
          </View>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar a Taverna"
            hitSlop={12}
            style={styles.headerButton}
          >
            <X size={22} color={colors.fgMuted} />
          </Pressable>
        </View>
        {!selected ? (
          <TavernHome
            channels={channels}
            unread={unread}
            previews={previews}
            bottom={insets.bottom}
            onOpen={openChannel}
            goTo={goTo}
          />
        ) : (
          <View style={{ flex: 1, minWidth: 0 }}>
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(message) => message.id}
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: spacing[3], gap: spacing[2] }}
              ListEmptyComponent={
                <AppText variant="small">
                  Ninguém falou nada nas últimas 24 horas. Escreva a primeira mensagem na caixa aqui
                  embaixo.
                </AppText>
              }
              renderItem={({ item }) => {
                const mine = item.senderId === userId && !item.fromTomo;
                return (
                  <Pressable
                    onLongPress={mine ? () => confirmDelete(item.id) : undefined}
                    style={[
                      styles.bubble,
                      item.fromTomo ? styles.tomo : mine ? styles.mine : styles.theirs,
                    ]}
                  >
                    {item.fromTomo ? (
                      <AppText style={{ color: colors.fgAccent, fontSize: 12 }}>
                        Tomo · a pedido de {item.senderName}
                      </AppText>
                    ) : !mine ? (
                      <AppText style={{ color: colors.fgAccent, fontSize: 12 }}>
                        {item.senderName}
                      </AppText>
                    ) : null}
                    {item.imagePath && imageUrls[item.imagePath] ? (
                      <Image
                        source={{ uri: imageUrls[item.imagePath] }}
                        style={{ width: 220, height: 220, borderRadius: 8 }}
                        resizeMode="cover"
                        accessibilityLabel="Imagem enviada"
                      />
                    ) : null}
                    {item.body ? (
                      <AppText style={{ color: mine ? palette.parchment[50] : colors.fg }}>
                        {item.body}
                      </AppText>
                    ) : null}
                    <View style={styles.bubbleFoot}>
                      <AppText
                        style={{
                          fontSize: 11,
                          opacity: 0.8,
                          color: mine ? palette.parchment[50] : colors.fgMuted,
                        }}
                      >
                        {time(item.createdAt)}
                      </AppText>
                      {mine ? (
                        <Pressable
                          onPress={() => confirmDelete(item.id)}
                          accessibilityRole="button"
                          accessibilityLabel="Apagar mensagem"
                          hitSlop={10}
                        >
                          <Trash2 size={13} color={palette.parchment[50]} />
                        </Pressable>
                      ) : null}
                    </View>
                  </Pressable>
                );
              }}
            />
            {suggestions.length ? (
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: spacing[2],
                  paddingHorizontal: spacing[3],
                }}
              >
                {suggestions.map((name) => (
                  <Pressable
                    key={name}
                    onPress={() => completeMention(name)}
                    accessibilityRole="button"
                    accessibilityLabel={`Mencionar ${name}`}
                    style={{
                      paddingHorizontal: spacing[2],
                      paddingVertical: 4,
                      borderRadius: radii.md,
                      borderWidth: 1,
                      borderColor: colors.fgAccent,
                    }}
                  >
                    <AppText>
                      @{name}
                      {name === 'Tomo' ? ' · assistente' : ''}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {tomoThinking ? (
              <AppText variant="small" style={{ paddingHorizontal: spacing[3] }}>
                O Tomo está consultando o grimório…
              </AppText>
            ) : /@tomo\b/i.test(draft) ? (
              <AppText variant="small" style={{ paddingHorizontal: spacing[3] }}>
                Escreva sua pergunta depois de @tomo. Ele responde aqui, para todos desta conversa.
              </AppText>
            ) : (
              <Pressable
                onPress={() => setDraft((text) => `@tomo ${text}`)}
                accessibilityRole="button"
                accessibilityLabel="Chamar o Tomo nesta conversa"
                hitSlop={6}
                style={styles.callTomo}
              >
                <Sparkles size={14} color={colors.fgAccent} />
                <AppText style={{ color: colors.fgAccent, fontSize: 13 }}>
                  Chamar o Tomo nesta conversa
                </AppText>
              </Pressable>
            )}
            {image ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing[2],
                  paddingHorizontal: spacing[3],
                }}
              >
                <Image
                  source={{ uri: image.uri }}
                  style={{ width: 48, height: 48, borderRadius: 6 }}
                />
                <Pressable
                  onPress={() => setImage(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Tirar a imagem"
                >
                  <X size={18} color={colors.fgMuted} />
                </Pressable>
              </View>
            ) : null}
            <View style={[styles.composer, { paddingBottom: insets.bottom + spacing[2] }]}>
              <Pressable
                onPress={() => void attach()}
                accessibilityRole="button"
                accessibilityLabel="Anexar imagem"
                style={styles.attach}
              >
                <ImagePlus size={18} color={colors.fgMuted} />
              </Pressable>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                maxLength={1000}
                placeholder={`Escreva para ${selected.label}…`}
                placeholderTextColor={colors.fgMuted}
                accessibilityLabel="Mensagem"
                style={styles.input}
                onSubmitEditing={() => void send()}
                returnKeyType="send"
              />
              <Pressable
                onPress={() => void send()}
                disabled={busy || (!draft.trim() && !image)}
                accessibilityRole="button"
                accessibilityLabel="Enviar"
                style={styles.send}
              >
                <Send size={18} color={palette.parchment[50]} />
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

type TavernExit = '/(app)/(tabs)/tomo' | '/(app)/(tabs)/campanhas' | '/(app)/(tabs)/perfil';

/** Primeira tela: os três lugares da Taverna (Tomo, campanhas, amigos) e quem lê cada um. */
function TavernHome({
  channels,
  unread,
  previews,
  bottom,
  onOpen,
  goTo,
}: {
  channels: ChannelOption[] | null;
  unread: Record<string, number>;
  previews: Record<string, string | undefined>;
  bottom: number;
  onOpen: (id: string) => void;
  goTo: (href: TavernExit) => void;
}) {
  const place = (
    title: string,
    hint: string,
    kind: TavernChannel['kind'],
    empty: { text: string; action?: string; go?: () => void },
  ) => {
    const items = (channels ?? []).filter((option) => option.channel.kind === kind);
    return (
      <View style={{ gap: spacing[2] }}>
        <View>
          <AppText style={styles.placeTitle}>{title}</AppText>
          <AppText variant="small">{hint}</AppText>
        </View>
        {channels === null ? (
          <AppText variant="small">Abrindo a Taverna…</AppText>
        ) : items.length === 0 ? (
          <Pressable
            onPress={empty.go}
            disabled={!empty.go}
            accessibilityRole={empty.go ? 'button' : 'text'}
            style={styles.emptyPlace}
          >
            <AppText variant="small">{empty.text}</AppText>
            {empty.action ? (
              <AppText style={{ color: colors.fgAccent }}>{empty.action}</AppText>
            ) : null}
          </Pressable>
        ) : (
          items.map((item) => {
            const count = unread[item.id] ?? 0;
            return (
              <Pressable
                key={item.id}
                onPress={() => onOpen(item.id)}
                accessibilityRole="button"
                accessibilityLabel={`Abrir a conversa ${item.label}${count ? `, ${count} não lidas` : ''}`}
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
              >
                <ChannelIcon option={item} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText
                    numberOfLines={1}
                    style={{
                      color: colors.fg,
                      fontFamily: count ? fonts.sansSemiBold : undefined,
                    }}
                  >
                    {item.label}
                  </AppText>
                  <AppText variant="small" numberOfLines={1}>
                    {previews[item.id] ?? 'Nada nas últimas 24 h'}
                  </AppText>
                </View>
                {count ? (
                  <View style={styles.channelBadge}>
                    <AppText style={styles.badgeText}>{count > 99 ? '99+' : count}</AppText>
                  </View>
                ) : null}
                <ChevronRight size={18} color={colors.fgMuted} />
              </Pressable>
            );
          })
        )}
      </View>
    );
  };
  return (
    <ScrollView
      contentContainerStyle={{
        padding: spacing[4],
        paddingBottom: bottom + spacing[6],
        gap: spacing[5],
      }}
    >
      <Pressable
        onPress={() => goTo('/(app)/(tabs)/tomo')}
        accessibilityRole="button"
        accessibilityLabel="Falar com o Tomo, o assistente"
        style={({ pressed }) => [styles.tomoDoor, pressed && { opacity: 0.8 }]}
      >
        <Sparkles size={24} color={colors.fgAccent} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText style={{ color: colors.fg, fontFamily: fonts.sansSemiBold }}>
            Falar com o Tomo
          </AppText>
          <AppText variant="small">
            O assistente tira dúvidas de regra e da sua ficha. Só você vê.
          </AppText>
        </View>
        <ChevronRight size={18} color={colors.fgMuted} />
      </Pressable>
      {place('Campanhas', 'Todo mundo da mesa lê.', 'campaign', {
        text: 'Você ainda não está em nenhuma campanha.',
        action: 'Criar ou entrar numa campanha',
        go: () => goTo('/(app)/(tabs)/campanhas'),
      })}
      {place('Amigos', 'Conversa só entre vocês dois.', 'direct', {
        text: 'Você ainda não adicionou amigos.',
        action: 'Ver meu perfil e meus amigos',
        go: () => goTo('/(app)/(tabs)/perfil'),
      })}
      <AppText variant="small" style={{ textAlign: 'center' }}>
        As mensagens somem sozinhas depois de 24 horas.
      </AppText>
    </ScrollView>
  );
}

/** Capa da campanha, selo com a inicial ou o símbolo de pessoa. */
function ChannelIcon({ option }: { option: ChannelOption }) {
  if (option.cover) return <Image source={{ uri: option.cover }} style={styles.icon} />;
  return (
    <View style={[styles.icon, styles.seal]}>
      {option.channel.kind === 'direct' ? (
        <UserRound size={18} color={colors.fgAccent} />
      ) : (
        <AppText style={{ fontFamily: fonts.display, color: palette.parchment[50] }}>
          {option.label.trim().charAt(0).toUpperCase()}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headerButton: { minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  placeTitle: { fontFamily: fonts.display, fontSize: 16, color: colors.fgAccent },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 56,
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  emptyPlace: {
    gap: 4,
    padding: spacing[3],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
  },
  tomoDoor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.wine[400],
    backgroundColor: palette.wine[950],
  },
  icon: { width: 40, height: 40, borderRadius: radii.md },
  seal: { alignItems: 'center', justifyContent: 'center', backgroundColor: palette.wine[800] },
  bubbleFoot: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 8 },
  callTomo: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: spacing[3],
    paddingVertical: 6,
  },
  channelBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.ember[400],
  },
  fab: {
    position: 'absolute',
    left: 14,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    elevation: 8,
    zIndex: 1000,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.raised,
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontFamily: fonts.sansSemiBold },
  tomo: {
    alignSelf: 'flex-start',
    backgroundColor: palette.wine[950],
    borderWidth: 1,
    borderColor: palette.wine[400],
  },
  attach: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[3],
    paddingBottom: spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  bubble: {
    maxWidth: '80%',
    borderRadius: radii.lg,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    gap: 2,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: palette.wine[800] },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.raised },
  composer: {
    flexDirection: 'row',
    gap: spacing[2],
    paddingHorizontal: spacing[3],
    paddingTop: spacing[2],
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  input: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    paddingHorizontal: spacing[3],
    paddingVertical: 10,
    color: colors.fg,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: palette.wine[600],
    alignItems: 'center',
    justifyContent: 'center',
  },
});
