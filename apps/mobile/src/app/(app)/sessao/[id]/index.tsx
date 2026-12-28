import {
  getCampaign,
  getSession,
  inRevealOrder,
  listBlockBranches,
  listSessionBlocks,
  publishSession,
  setCreatureVisibility,
  updateSessionBlock,
  resolveBlockReferences,
  sessionStatusLabels,
  signedMediaUrls,
  type BlockReferences,
  type StoredSessionBlock,
} from '@codexveil/database';
import { parseBranchTarget, type BranchButton, sessionLabel } from '@codexveil/domain';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CornerDownRight, Eye, EyeOff, Lock } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Linking, Pressable, type ScrollView, View } from 'react-native';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { SpeechBalloon } from '@/components/campaign/speech-balloon';
import { AttendanceCard } from '@/components/sessions/attendance';
import { Button } from '@/components/ui/button';
import { AppText, Badge, Card, Divider } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { useAsyncData, useHiddenRows, useRealtimeRefresh } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase, siteUrl } from '@/lib/supabase';
import { colors, palette, radii } from '@/lib/theme';

function BlockView({
  block,
  references,
  imageUrls,
}: {
  block: StoredSessionBlock;
  references: BlockReferences;
  imageUrls: Record<string, string>;
}) {
  const content = block.content;
  if (!content) return <AppText variant="muted">Bloco em formato não reconhecido.</AppText>;
  switch (content.type) {
    case 'heading':
      return (
        <AppText variant="title" accessibilityRole="header">
          {content.data.text}
        </AppText>
      );
    case 'subheading':
      return <AppText variant="heading">{content.data.text}</AppText>;
    case 'paragraph':
      return <AppText variant="serif">{content.data.text}</AppText>;
    case 'speech':
      return (
        <SpeechBalloon speaker={content.data.speaker || 'Alguém fala'} color={content.data.color}>
          {content.data.text}
        </SpeechBalloon>
      );
    case 'gm_note':
      return (
        <View
          style={{
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: palette.wine[400],
            backgroundColor: palette.wine[950],
            borderRadius: radii.md,
            padding: 12,
            gap: 4,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Lock size={14} color={palette.wine[300]} />
            <AppText variant="small" style={{ color: palette.wine[300] }}>
              Nota privada do mestre
            </AppText>
          </View>
          <AppText variant="serif">{content.data.text}</AppText>
        </View>
      );
    case 'check': {
      // Achado de um teste, liberado pelo mestre.
      const test = [
        content.data.skill || 'Teste',
        content.data.dc !== null ? `DT ${content.data.dc}` : null,
      ]
        .filter(Boolean)
        .join(' · ');
      return (
        <View
          style={{
            backgroundColor: colors.raised,
            borderRadius: radii.md,
            padding: 14,
            gap: 4,
            borderWidth: 1,
            borderColor: colors.parchmentEdge,
          }}
        >
          <AppText variant="eyebrow">Achado · {test}</AppText>
          <AppText variant="serif">{content.data.result || 'Sem texto do achado.'}</AppText>
        </View>
      );
    }
    case 'callout':
      return (
        <View
          style={{
            backgroundColor: content.data.tone === 'lore' ? colors.parchment : colors.raised,
            borderRadius: radii.md,
            padding: 14,
            gap: 4,
            borderWidth: 1,
            borderColor: colors.line,
          }}
        >
          {content.data.title ? (
            <AppText
              style={{
                fontFamily: 'Cinzel_600SemiBold',
                color: content.data.tone === 'lore' ? colors.ink : colors.fgAccent,
              }}
            >
              {content.data.title}
            </AppText>
          ) : null}
          <AppText
            variant="serif"
            style={{ color: content.data.tone === 'lore' ? colors.ink : colors.fg }}
          >
            {content.data.text}
          </AppText>
        </View>
      );
    case 'image': {
      const url = content.data.path ? imageUrls[content.data.path] : undefined;
      return url ? (
        <View style={{ gap: 6 }}>
          <Image
            source={{ uri: url }}
            accessibilityLabel={content.data.alt}
            style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radii.md }}
            resizeMode="contain"
          />
          {content.data.caption ? (
            <AppText variant="small" style={{ textAlign: 'center', fontStyle: 'italic' }}>
              {content.data.caption}
            </AppText>
          ) : null}
        </View>
      ) : (
        <AppText variant="muted">Imagem indisponível.</AppText>
      );
    }
    case 'divider':
      return <Divider />;
    case 'list':
      return (
        <View style={{ gap: 4 }}>
          {content.data.items
            .filter((item) => item.trim())
            .map((item, index) => (
              <AppText key={index} variant="serif">
                {content.data.style === 'numbered' ? `${index + 1}. ` : '• '}
                {item}
              </AppText>
            ))}
        </View>
      );
    case 'checklist':
      return (
        <View style={{ gap: 4 }}>
          {content.data.items.map((item) => (
            <AppText
              key={item.id}
              style={
                item.checked
                  ? { color: colors.fgMuted, textDecorationLine: 'line-through' }
                  : undefined
              }
              accessibilityLabel={`${item.checked ? 'Concluído' : 'Pendente'}: ${item.text}`}
            >
              {item.checked ? '☑ ' : '☐ '}
              {item.text}
            </AppText>
          ))}
        </View>
      );
    case 'npc_ref':
    case 'monster_ref': {
      const target = content.data.creatureId
        ? references.creatures[content.data.creatureId]
        : undefined;
      return (
        <Card>
          <AppText style={{ fontFamily: 'Cinzel_600SemiBold', color: colors.fgAccent }}>
            {target?.name ?? 'Registro indisponível'}
          </AppText>
          {target?.subtitle ? <AppText variant="muted">{target.subtitle}</AppText> : null}
          {content.data.note ? <AppText variant="small">{content.data.note}</AppText> : null}
        </Card>
      );
    }
    case 'character_ref': {
      const target = content.data.characterId
        ? references.characters[content.data.characterId]
        : undefined;
      return (
        <Card>
          <AppText style={{ fontFamily: 'Cinzel_600SemiBold', color: colors.fgAccent }}>
            {target?.name ?? 'Personagem indisponível'}
          </AppText>
          {content.data.note ? <AppText variant="small">{content.data.note}</AppText> : null}
        </Card>
      );
    }
    case 'content_ref': {
      const session =
        content.data.kind === 'session' ? references.sessions[content.data.targetId] : undefined;
      const note =
        content.data.kind === 'note' ? references.notes[content.data.targetId] : undefined;
      return (
        <Card>
          <AppText style={{ fontFamily: 'Cinzel_600SemiBold', color: colors.fgAccent }}>
            {session
              ? `${sessionLabel(session)}: ${session.title}`
              : (note?.title ?? 'Conteúdo indisponível')}
          </AppText>
          {content.data.note ? <AppText variant="small">{content.data.note}</AppText> : null}
        </Card>
      );
    }
  }
}

/** Pergunta antes de liberar um trecho que não estava marcado "Para liberar na mesa". */
function confirmUnmarked(): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(
      'Liberar um trecho não marcado?',
      'Este trecho não está marcado "Para liberar na mesa": era roteiro só seu. Os jogadores vão vê-lo assim que você liberar.',
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Liberar mesmo assim', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

/**
 * Leitura do roteiro. Jogadores recebem do banco somente blocos públicos de sessões publicadas e
 * veem a lista na ordem em que o mestre liberou. O mestre vê o roteiro inteiro e libera ou oculta
 * cada trecho pelo botão do bloco ou com um toque longo nele.
 */
export default function SessionScreen() {
  const { id, campanha } = useLocalSearchParams<{ id: string; campanha?: string }>();
  const router = useRouter();
  const userId = useUserId();
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const supabase = getSupabase();
    const session = await getSession(supabase, id);
    if (!session) return null;
    const [blocks, campaign] = await Promise.all([
      listSessionBlocks(supabase, session.id),
      getCampaign(supabase, session.campaignId, userId),
    ]);
    const isGm = campaign?.role === 'gm';
    const [references, imageUrls, branches] = await Promise.all([
      resolveBlockReferences(supabase, blocks),
      signedMediaUrls(
        supabase,
        blocks.map((block) => (block.content?.type === 'image' ? block.content.data.path : null)),
      ),
      // Botões de ramificação: só o mestre tem.
      isGm
        ? listBlockBranches(
            supabase,
            blocks.map((block) => block.id),
          ).catch((): Record<string, BranchButton[]> => ({}))
        : Promise.resolve<Record<string, BranchButton[]>>({}),
    ]);
    return {
      session,
      blocks,
      references,
      imageUrls,
      branches,
      campaignName: campaign?.name ?? null,
      isPlayer: campaign?.role === 'player',
      isGm,
      active: campaign?.status === 'active',
    };
  }, `${id}:${userId}`);
  const theme = useCampaignTheme(data?.session.campaignId ?? campanha);
  // Aberta por um aviso ou link: diz de que campanha é, para a barra dela aparecer.
  const campaignId = data?.session.campaignId;
  useEffect(() => {
    if (campaignId && !campanha) router.setParams({ campanha: campaignId });
  }, [campaignId, campanha, router]);
  const scroll = useRef<ScrollView>(null);
  /** Altura de cada bloco na tela, para a ramificação rolar até ele. */
  const positions = useRef<Record<string, number>>({});
  // Trechos liberados pelo mestre durante a sessão chegam na hora.
  useRealtimeRefresh(
    `sessao:${id}`,
    [{ table: 'session_blocks', filter: `session_id=eq.${id}` }],
    () => void reload(),
  );
  useHiddenRows(
    { table: 'session_blocks', column: 'session_id', value: id },
    () => void reload(),
    data?.isPlayer === true,
  );

  if (loading) return <LoadingState />;
  if (error && !data)
    return (
      <Screen theme={theme}>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  if (!data) {
    return (
      <Screen theme={theme}>
        <EmptyState
          title="Sessão indisponível"
          description="Ela não existe, não foi publicada ou você não participa da campanha."
        />
      </Screen>
    );
  }

  const { session, blocks, references, imageUrls, branches, campaignName, isPlayer, isGm, active } =
    data;
  const shown = isPlayer ? inRevealOrder(blocks) : blocks;
  return (
    <Screen
      theme={theme}
      title={session.title}
      refreshing={refreshing}
      onRefresh={reload}
      scrollRef={scroll}
    >
      <CampaignHeader
        title={sessionLabel(session)}
        campaign={campaignName ?? undefined}
        theme={theme}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Badge
          label={sessionStatusLabels[session.status]}
          tone={session.status === 'in_progress' ? 'brand' : 'neutral'}
        />
      </View>
      {isPlayer && session.status === 'planned' && session.scheduledAt ? (
        <AttendanceCard sessionId={session.id} campaignId={session.campaignId} />
      ) : null}
      {session.recap ? (
        <View
          style={{ backgroundColor: colors.parchment, borderRadius: radii.lg, padding: 16, gap: 6 }}
        >
          <AppText style={{ fontFamily: 'Cinzel_600SemiBold', color: colors.ink }}>Resumo</AppText>
          <AppText variant="serif" style={{ color: colors.ink }}>
            {session.recap}
          </AppText>
        </View>
      ) : null}
      {shown.length === 0 ? (
        <EmptyState
          title={isPlayer ? 'Nada liberado ainda' : 'Roteiro vazio'}
          description={
            isPlayer
              ? 'Cada coisa que o mestre liberar entra aqui, no fim da lista, na hora.'
              : 'Escreva o roteiro no site (Sessão → Editar roteiro).'
          }
        />
      ) : (
        <Divider />
      )}
      {isPlayer
        ? shown.map((block, index) => (
            <View key={block.id} style={{ flexDirection: 'row', gap: 10 }}>
              <AppText variant="small" style={{ width: 22, textAlign: 'right', marginTop: 2 }}>
                {index + 1}.
              </AppText>
              <View style={{ flex: 1 }}>
                <BlockView block={block} references={references} imageUrls={imageUrls} />
              </View>
            </View>
          ))
        : shown.map((block) => (
            <GmBlock
              key={block.id}
              block={block}
              sessionId={session.id}
              isPublished={session.isPublished}
              canRelease={isGm && active}
              references={references}
              imageUrls={imageUrls}
              branches={branches[block.id] ?? []}
              onPlaced={(y) => {
                positions.current[block.id] = y;
              }}
              onBranch={(target) => {
                const to = parseBranchTarget(target);
                const y = to?.kind === 'bloco' ? positions.current[to.blockId] : undefined;
                if (y !== undefined) {
                  scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
                  return;
                }
                // Cartão de um quadro: o quadro mora no site.
                if (to?.kind === 'quadro')
                  void Linking.openURL(
                    `${siteUrl}/campanhas/${session.campaignId}/sessoes/${session.id}/editar?aba=quadro&quadro=${to.boardId}&cartao=${encodeURIComponent(to.itemId)}`,
                  ).catch(() => undefined);
                else
                  Alert.alert(
                    'Esse cartão não existe mais',
                    'Ajuste o botão em Editar roteiro, no site.',
                  );
              }}
              onChanged={() => void reload()}
            />
          ))}
    </Screen>
  );
}

/** Bloco do roteiro na vista do mestre: estado visível e Liberar/Ocultar (botão ou toque longo). */
function GmBlock({
  block,
  sessionId,
  isPublished,
  canRelease,
  references,
  imageUrls,
  branches,
  onPlaced,
  onBranch,
  onChanged,
}: {
  block: StoredSessionBlock;
  sessionId: string;
  isPublished: boolean;
  canRelease: boolean;
  references: BlockReferences;
  imageUrls: Record<string, string>;
  /** Ramificações: levam o mestre ao cartão da escolha, sem liberar nada. */
  branches: readonly BranchButton[];
  onPlaced: (y: number) => void;
  onBranch: (target: string) => void;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const privateOnly = block.type === 'gm_note' || block.type === 'divider';
  const open = block.visibility === 'members';

  const toggle = async () => {
    if (privateOnly || busy) return;
    if (!open && !block.revealable && !(await confirmUnmarked())) return;
    setBusy(true);
    try {
      const supabase = getSupabase();
      await updateSessionBlock(supabase, block.id, { visibility: open ? 'gm' : 'members' });
      if (!open && !isPublished) await publishSession(supabase, sessionId);
      const creatureId =
        block.content?.type === 'npc_ref' || block.content?.type === 'monster_ref'
          ? block.content.data.creatureId
          : '';
      if (!open && creatureId) {
        await setCreatureVisibility(supabase, creatureId, 'members').catch(() => undefined);
      }
      onChanged();
    } catch {
      Alert.alert('Não foi possível mudar o trecho', 'Confira a conexão e tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable
      onLayout={(event) => onPlaced(event.nativeEvent.layout.y)}
      onLongPress={canRelease && !privateOnly ? () => void toggle() : undefined}
      delayLongPress={450}
      accessibilityHint={
        privateOnly
          ? undefined
          : open
            ? 'Toque longo oculta dos jogadores'
            : 'Toque longo libera para os jogadores'
      }
      style={{
        gap: 8,
        borderLeftWidth: 2,
        borderLeftColor: privateOnly
          ? colors.line
          : open
            ? palette.verdigris[400]
            : palette.wine[400],
        paddingLeft: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <Badge
          label={privateOnly ? 'Só você' : open ? 'Liberado' : 'Oculto'}
          tone={privateOnly ? 'neutral' : open ? 'success' : 'neutral'}
        />
        {!privateOnly && block.revealable ? (
          <Badge label="Marcado para a mesa" tone="parchment" />
        ) : null}
        {!privateOnly && canRelease ? (
          <Button
            compact
            variant={open ? 'ghost' : 'secondary'}
            label={open ? 'Ocultar' : 'Liberar'}
            loading={busy}
            icon={
              open ? (
                <EyeOff size={16} color={colors.fgSecondary} />
              ) : (
                <Eye size={16} color={colors.fgAccent} />
              )
            }
            onPress={() => void toggle()}
            style={{ marginLeft: 'auto' }}
          />
        ) : null}
      </View>
      <BlockView block={block} references={references} imageUrls={imageUrls} />
      {branches.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {branches.map((button) => (
            <Button
              key={button.id}
              compact
              variant="secondary"
              label={button.label}
              icon={<CornerDownRight size={16} color={colors.fgAccent} />}
              onPress={() => onBranch(button.target)}
            />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}
