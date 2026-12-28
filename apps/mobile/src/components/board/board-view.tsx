import {
  createBoard,
  listBoards,
  playCutscene,
  signedFileUrls,
  type CampaignSummary,
  type SessionSummary,
} from '@codexveil/database';
import { sessionLabel } from '@codexveil/domain';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { LayoutGrid } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Linking, RefreshControl, SectionList, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { SectionHeader } from '@/components/ui/layout';
import { PickerField } from '@/components/ui/picker';
import { AppText } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState, ErrorState, LoadingState, Notice } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useAsyncData, useRealtimeRefresh } from '@/lib/hooks';
import { getSupabase } from '@/lib/supabase';
import { colors, palette, spacing } from '@/lib/theme';
import { AddCard } from './add-card';
import { BoardCard, type CardAction } from './board-card';
import { boardItemLabel, musicCommand, type BoxItem } from './items';
import { boardSections } from './order';
import { loadBoardPeople, setPersonReleased } from './people';
import {
  canRelease,
  hideCard,
  isReleased,
  personOf,
  releaseCard,
  releaseConfirm,
  type ReleaseContext,
} from './release';
import { CardChangedError, editBoard, patchCard } from './save';
import { siteRequest } from './site-api';
import { TextSheet } from './text-sheet';
import { boardImageUrls, useLiveBoard } from './use-board';

type Filter = 'tudo' | 'liberados' | 'ocultos';
type TextCard = Extract<BoxItem, { text: string }>;

/** O Quadro do mestre em lista. O jogador nunca chega aqui: a tela o leva às Revelações. */
export function BoardView({
  campaign,
  sessions,
}: {
  campaign: CampaignSummary;
  sessions: SessionSummary[];
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const readOnly = campaign.status !== 'active';
  const [sessionId, setSessionId] = useState(
    () => (sessions.find((session) => session.status === 'in_progress') ?? sessions[0])?.id ?? '',
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('tudo');
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<TextCard | null>(null);

  const list = useAsyncData(
    () => (sessionId ? listBoards(getSupabase(), campaign.id, sessionId) : Promise.resolve([])),
    sessionId,
  );
  const boards = list.data ?? [];
  const boardId = boards.find((board) => board.id === chosen)?.id ?? boards[0]?.id ?? null;
  useRealtimeRefresh(
    `app-quadros:${campaign.id}`,
    [{ table: 'campaign_boards', filter: `campaign_id=eq.${campaign.id}` }],
    list.reload,
  );
  const people = useAsyncData(async () => {
    const map = await loadBoardPeople(getSupabase(), campaign);
    return {
      map,
      images: await boardImageUrls([...map.values()].map((person) => person.imagePath)),
    };
  }, campaign.id);
  const { live, handouts, error, status, refresh, adopt } = useLiveBoard(campaign.id, boardId);

  const context = useMemo<ReleaseContext>(
    () => ({ people: people.data?.map ?? new Map(), handouts }),
    [people.data, handouts],
  );
  const sections = useMemo(() => {
    const visible = (item: BoxItem) =>
      filter === 'tudo' || isReleased(item, context) === (filter === 'liberados');
    return boardSections(live?.items ?? [])
      .map((section) => ({ ...section, data: section.data.filter(visible) }))
      .filter((section) => filter === 'tudo' || section.data.length > 0);
  }, [live, filter, context]);
  const labels = useMemo(
    () =>
      new Map(
        (live?.items ?? []).flatMap((item) =>
          item.type === 'arrow' ? [] : [[item.id, boardItemLabel(item)] as const],
        ),
      ),
    [live],
  );

  const reloadAll = () => {
    list.reload();
    people.reload();
    void refresh(true);
  };

  const run = async (item: BoxItem, title: string, task: () => Promise<void>) => {
    setBusy(item.id);
    try {
      await task();
    } catch (cause) {
      toast({ tone: 'danger', title, description: failureMessage(cause) });
    } finally {
      setBusy(null);
    }
  };

  const setReleased = async (item: BoxItem, visible: boolean) => {
    if (!live) return;
    if (visible && !(await confirm(releaseConfirm(item, context, live.items)))) return;
    await run(item, visible ? 'Não foi possível liberar' : 'Não foi possível ocultar', async () => {
      const client = getSupabase();
      const person = personOf(item, context.people);
      if (person) {
        await setPersonReleased(client, campaign.id, person, visible);
        people.reload();
      } else if (visible) {
        const saved = await releaseCard(client, live.board, item, live.items);
        if (saved) await adopt(saved);
      } else if (item.handoutId) await hideCard(client, item.handoutId);
      await refresh();
      toast({
        tone: 'success',
        title: visible ? 'Liberado aos jogadores.' : 'Oculto de novo.',
      });
    });
  };

  const onAction = (item: BoxItem, action: CardAction) => {
    if (action === 'release') void setReleased(item, true);
    else if (action === 'hide') void setReleased(item, false);
    else if (action === 'edit' && 'text' in item) setEditing(item);
    else if (action === 'openPerson') {
      const person = personOf(item, context.people);
      if (person?.kind === 'character')
        router.push({
          pathname: '/personagem/[id]',
          params: { id: person.id, campanha: campaign.id },
        });
      else if (person)
        router.push({
          pathname: '/campanha/[id]/criatura/[creatureId]',
          params: { id: campaign.id, creatureId: person.id },
        });
    } else if (action === 'openPdf' && item.type === 'pdf')
      void run(item, 'Não foi possível abrir o PDF', async () => {
        const url = (await signedFileUrls(getSupabase(), [item.path]))[item.path];
        if (!url) throw new Error('PDF sem endereço');
        await Linking.openURL(url);
      });
    else if (action === 'playVideo' && item.type === 'video')
      void (async () => {
        const go = await confirm({
          title: 'Tocar o vídeo para a mesa?',
          message:
            'Ele abre em tela cheia agora para todos da campanha, no site e no app. Pausar e encerrar ficam no próprio vídeo.',
          confirmLabel: 'Tocar',
        });
        if (go)
          await run(item, 'O vídeo não tocou', async () => {
            await playCutscene(getSupabase(), item.videoId);
          });
      })();
    else if (action === 'playMusic' && item.type === 'music')
      void run(item, 'A música não tocou', async () => {
        const { musica } = await siteRequest<{ musica: { title: string; artist: string | null } }>(
          '/api/spotify/tocar',
          'POST',
          { campanha: campaign.id, sessao: sessionId, link: item.link, nome: item.name },
        );
        toast({
          tone: 'success',
          title: `Tocando: ${musica.title}${musica.artist ? ` · ${musica.artist}` : ''}`,
          description: 'Começa junto para quem está na Call com o Spotify conectado.',
        });
      });
    else if (action === 'copyMusic' && item.type === 'music')
      void Clipboard.setStringAsync(musicCommand(item)).then(() =>
        toast({ tone: 'success', title: 'Copiado para colar no Discord' }),
      );
  };

  const saveText = async (item: TextCard, text: string): Promise<boolean> => {
    if (!live) return false;
    try {
      const client = getSupabase();
      try {
        await adopt(
          await editBoard(client, live.board.id, patchCard(item.id, { text }, { text: item.text })),
        );
      } catch (cause) {
        if (!(cause instanceof CardChangedError)) throw cause;
        const other = cause.current.text;
        const mine = await confirm({
          title: 'Outra pessoa mudou este cartão',
          message: `Agora ele diz: “${typeof other === 'string' ? other.slice(0, 400) : ''}”. Gravar o seu texto por cima?`,
          confirmLabel: 'Gravar o meu',
          cancelLabel: 'Voltar',
        });
        if (!mine) return false;
        await adopt(await editBoard(client, live.board.id, patchCard(item.id, { text })));
      }
      return true;
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'O cartão não foi salvo',
        description: failureMessage(cause),
      });
      return false;
    }
  };

  const addBoard = async () => {
    try {
      setChosen(await createBoard(getSupabase(), campaign.id, sessionId, 'Quadro'));
      list.reload();
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'Não foi possível criar o quadro',
        description: failureMessage(cause),
      });
    }
  };

  if (!sessions.length)
    return (
      <EmptyState
        icon={<LayoutGrid size={28} color={colors.fgSecondary} />}
        title="Crie uma sessão primeiro"
        description="Cada quadro pertence a uma sessão. A sessão é criada no site, na aba Sessão."
      />
    );

  const header = (
    <View style={{ gap: spacing[4], paddingBottom: spacing[4] }}>
      <AppText variant="muted">
        Só você vê esta tela. Um cartão chega aos jogadores quando você toca em Liberar.
      </AppText>
      <PickerField
        label="Sessão"
        value={sessionId}
        options={sessions.map((session) => ({
          value: session.id,
          label: `${sessionLabel(session)}: ${session.title}`,
        }))}
        onChange={(value) => {
          setSessionId(value);
          setChosen(null);
        }}
      />
      {boards.length > 1 ? (
        <PickerField
          label="Quadro"
          value={boardId ?? ''}
          options={boards.map((board) => ({ value: board.id, label: board.title }))}
          onChange={setChosen}
        />
      ) : null}
      {status === 'offline' ? (
        <Notice
          tone="warning"
          message="Sem conexão ao vivo. As mudanças dos outros aparecem quando a internet voltar; puxe a tela para tentar agora."
        />
      ) : null}
      {error && live ? <Notice tone="danger" message={error} /> : null}
      {boardId && live ? (
        <>
          {readOnly ? null : (
            <AddCard
              campaignId={campaign.id}
              sessionId={sessionId}
              boardId={boardId}
              onAdded={adopt}
            />
          )}
          <Segmented
            value={filter}
            onChange={setFilter}
            accessibilityLabel="Filtrar cartões"
            options={[
              { value: 'tudo', label: 'Tudo' },
              { value: 'liberados', label: 'Liberados' },
              { value: 'ocultos', label: 'Só você vê' },
            ]}
          />
        </>
      ) : null}
    </View>
  );

  const empty =
    list.loading || (boardId && live === undefined && !error) ? (
      <LoadingState label="Abrindo o quadro…" />
    ) : (list.error && !list.data) || (error && !live) ? (
      <ErrorState message={list.error ?? error ?? ''} onRetry={reloadAll} />
    ) : !boardId ? (
      <EmptyState
        icon={<LayoutGrid size={28} color={colors.fgSecondary} />}
        title="Esta sessão ainda não tem quadro"
        description="O quadro guarda notas, falas, imagens, PDFs, vídeos e músicas da sessão. Só você vê até liberar."
        {...(readOnly
          ? {}
          : { action: <Button label="Criar quadro" onPress={() => void addBoard()} /> })}
      />
    ) : live === null ? (
      <EmptyState title="Este quadro foi apagado" description="Escolha outro quadro ou sessão." />
    ) : (
      <EmptyState
        title={filter === 'tudo' ? 'Quadro vazio' : 'Nada neste filtro'}
        description={
          filter === 'tudo'
            ? 'Adicione uma nota, imagem, PDF ou vídeo aqui, ou monte o quadro no site.'
            : 'Escolha “Tudo” para ver os outros cartões.'
        }
      />
    );

  return (
    <>
      <SectionList
        sections={live && live.items.length ? sections : []}
        keyExtractor={(item) => item.id}
        extraData={busy}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: spacing[12] }}
        refreshControl={
          <RefreshControl
            refreshing={list.refreshing}
            onRefresh={reloadAll}
            tintColor={colors.fgAccent}
            colors={[palette.wine[500]]}
            progressBackgroundColor={colors.raised}
          />
        }
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          live?.items.length ? (
            <AppText variant="small" style={{ paddingTop: spacing[4] }}>
              Mover, ligar com setas, criar molduras e apagar cartões ficam no site, onde o quadro
              aparece inteiro. O que você muda aqui aparece lá na hora.
            </AppText>
          ) : null
        }
        renderSectionHeader={({ section }) => (
          <View style={{ paddingTop: spacing[3], paddingBottom: spacing[2] }}>
            <SectionHeader title={section.title} />
            {section.data.length === 0 ? <AppText variant="small">Moldura vazia.</AppText> : null}
          </View>
        )}
        renderItem={({ item }) => {
          const person = personOf(item, context.people);
          return (
            <View style={{ paddingBottom: spacing[3] }}>
              <BoardCard
                item={item}
                person={person}
                imageUrl={item.type === 'image' ? live?.images[item.path] : undefined}
                personImageUrl={
                  person?.imagePath ? people.data?.images[person.imagePath] : undefined
                }
                video={item.type === 'video' ? live?.videos[item.videoId] : undefined}
                targets={(item.buttons ?? [])
                  .map(
                    (button) => `${button.label} → ${labels.get(button.target) ?? 'outro quadro'}`,
                  )
                  .join('; ')}
                released={isReleased(item, context)}
                releasable={canRelease(item, context)}
                busy={busy === item.id}
                readOnly={readOnly}
                onAction={onAction}
              />
            </View>
          );
        }}
      />
      {editing ? (
        <TextSheet
          title={
            editing.type === 'speech' ? `Fala de ${editing.speaker || 'NPC'}` : 'Editar cartão'
          }
          {...(isReleased(editing, context)
            ? {
                hint: 'Este cartão já foi liberado. Os jogadores continuam lendo o texto de quando você liberou; para mandar o texto novo, oculte e libere de novo.',
              }
            : {})}
          label="Texto"
          initial={editing.text}
          saveLabel="Salvar cartão"
          onSave={(text) => saveText(editing, text)}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}
