import {
  getCharacter,
  getMyPendingInvites,
  getProfile,
  listCampaignHandouts,
  listFriends,
  listInProgressSessions,
  listMyCampaigns,
  listMyCharacters,
  listUpcomingSessions,
  signedMediaUrls,
  type CharacterListItem,
  type SessionSummary,
  type UpcomingSession,
} from '@codexveil/database';
import { formatInviteCode, sessionLabel } from '@codexveil/domain';
import { findSystem } from '@codexveil/rpg-systems';
import { parseDnd5eSheet, totalLevel } from '@codexveil/rpg-systems/dnd5e';
import { Tabs, useFocusEffect, useRouter, type Href } from 'expo-router';
import {
  BookMarked,
  BookOpen,
  KeyRound,
  Mail,
  PartyPopper,
  Plus,
  ScrollText,
  Swords,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react-native';
import { useCallback, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CampaignBanner } from '@/components/campaign/campaign-banner';
import { SessionStatusLine } from '@/components/campaign/session-status';
import { AttendanceCard } from '@/components/sessions/attendance';
import { Button } from '@/components/ui/button';
import { Panel, PanelRow, SectionTitle, useSurface } from '@/components/ui/panel';
import { AppText } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState } from '@/components/ui/states';
import {
  SystemThemeContext,
  rememberCampaignSystem,
  themeForSystem,
} from '@/components/ui/system-theme';
import { countNewHandouts, handoutsSeenAt, lastCampaign, pickFocus } from '@/lib/dashboard';
import type { DashboardFocus } from '@/lib/dashboard';
import { useAsyncData, useRealtimeRefresh } from '@/lib/hooks';
import { useLayout } from '@/lib/layout';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, radii, spacing } from '@/lib/theme';

/** Nível que o mestre liberou e o dono ainda não escolheu (só o D&D libera nível pela campanha). */
async function pendingLevel(character: CharacterListItem, userId: string): Promise<number | null> {
  if (character.systemId !== 'dnd5e') return null;
  const full = await getCharacter(getSupabase(), character.id, userId);
  if (!full) return null;
  return full.grantedLevel > totalLevel(parseDnd5eSheet(full.sheet)) ? full.grantedLevel : null;
}

async function loadDashboard(userId: string) {
  const client = getSupabase();
  const [profile, campaigns, invites, characters, upcoming, friends] = await Promise.all([
    getProfile(client, userId),
    listMyCampaigns(client, userId),
    getMyPendingInvites(client),
    listMyCharacters(client, userId),
    listUpcomingSessions(client),
    // Novidades são um extra: se uma delas falhar, o resto do Painel abre igual.
    listFriends(client, userId).catch(() => []),
  ]);
  for (const campaign of campaigns) rememberCampaignSystem(campaign.id, campaign.systemId);
  const active = campaigns.filter((campaign) => campaign.status === 'active');
  const live = await listInProgressSessions(
    client,
    active.map((campaign) => campaign.id),
  ).catch((): SessionSummary[] => []);
  const sessions: Record<string, SessionSummary[]> = {};
  for (const session of live) {
    (sessions[session.campaignId] ??= []).push(session);
  }
  const focus = pickFocus(active, sessions, upcoming, lastCampaign(userId));
  const isGm = focus?.campaign.role === 'gm';
  const character =
    (focus && !isGm
      ? characters.find((entry) => entry.campaignId === focus.campaign.id)
      : undefined) ?? null;
  const [covers, handouts, level] = await Promise.all([
    signedMediaUrls(client, [focus?.campaign.coverPath ?? null]),
    focus && !isGm ? listCampaignHandouts(client, focus.campaign.id).catch(() => []) : [],
    character ? pendingLevel(character, userId).catch(() => null) : null,
  ]);
  return {
    firstName: (profile?.displayName ?? '').trim().split(' ')[0] ?? '',
    active,
    invites,
    hasCharacters: characters.length > 0,
    upcoming,
    friendRequests: friends.filter((friend) => friend.status === 'incoming').length,
    focus,
    character,
    coverUrl: focus?.campaign.coverPath ? (covers[focus.campaign.coverPath] ?? null) : null,
    newHandouts: focus ? countNewHandouts(handouts, handoutsSeenAt(userId, focus.campaign.id)) : 0,
    level,
    /** Outras mesas com sessão acontecendo, além da que está em destaque. */
    alsoLive: active.filter(
      (campaign) =>
        campaign.id !== focus?.campaign.id &&
        (sessions[campaign.id] ?? []).some((session) => session.status === 'in_progress'),
    ),
  };
}

/**
 * Painel: responde "o que eu faço agora?". Uma mesa em destaque, o que espera uma resposta, a agenda
 * e atalhos para o que não tem aba. Listas de campanhas e personagens ficam nas abas delas.
 */
export default function DashboardScreen() {
  const userId = useUserId();
  const router = useRouter();
  const { twoColumns } = useLayout();
  const { data, error, loading, refreshing, reload } = useAsyncData(
    () => loadDashboard(userId),
    userId,
  );
  // O mestre começou ou marcou uma sessão: o destaque muda com a tela aberta.
  useRealtimeRefresh('painel-app', [{ table: 'sessions' }], reload);
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) reload();
      opened.current = true;
    }, [reload]),
  );

  if (loading) return <LoadingState label="Abrindo o grimório…" />;
  if (!data)
    return (
      <Screen refreshing={refreshing} onRefresh={reload}>
        {error ? <ErrorState message={error} onRetry={reload} /> : null}
        <Shortcuts />
      </Screen>
    );

  const { focus } = data;
  const attention = [
    ...data.invites.map((invite) => (
      <PanelRow
        key={invite.code}
        icon={<Mail size={20} color={colors.fgBrand} />}
        title={`Convite para ${invite.campaignName}`}
        subtitle={`${invite.ownerName} chamou você. Toque para responder.`}
        onPress={() =>
          router.push({ pathname: '/convite', params: { codigo: formatInviteCode(invite.code) } })
        }
      />
    )),
    data.level !== null && data.character ? (
      <PanelRow
        key="nivel"
        icon={<TrendingUp size={20} color={colors.fgBrand} />}
        title={`${data.character.name} pode subir para o nível ${data.level}`}
        subtitle="O mestre liberou. Escolha as melhorias na aba Evolução da ficha."
        onPress={() => router.push(sheetHref(data.character?.id ?? '', focus?.campaign.id))}
      />
    ) : null,
    data.newHandouts > 0 && focus ? (
      <PanelRow
        key="revelacoes"
        icon={<ScrollText size={20} color={colors.fgBrand} />}
        title={
          data.newHandouts === 1
            ? 'O mestre entregou algo novo'
            : `O mestre entregou ${data.newHandouts} coisas novas`
        }
        subtitle={`Cartas, pistas e imagens de ${focus.campaign.name}`}
        onPress={() =>
          router.push({ pathname: '/campanha/[id]/revelacoes', params: { id: focus.campaign.id } })
        }
      />
    ) : null,
    ...data.alsoLive.map((campaign) => (
      <PanelRow
        key={campaign.id}
        icon={<Swords size={20} color={colors.success} />}
        title={`${campaign.name} também está em sessão`}
        subtitle="Toque para entrar na campanha."
        onPress={() => router.push({ pathname: '/campanha/[id]', params: { id: campaign.id } })}
      />
    )),
    data.friendRequests > 0 ? (
      <PanelRow
        key="amigos"
        icon={<UserPlus size={20} color={colors.fgBrand} />}
        title={
          data.friendRequests === 1
            ? '1 pedido de amizade'
            : `${data.friendRequests} pedidos de amizade`
        }
        subtitle="Aceite ou recuse no Perfil."
        onPress={() => router.push('/perfil')}
      />
    ) : null,
  ].filter((entry) => entry !== null);
  const agenda = data.upcoming.filter((session) => session.id !== focus?.session?.id);
  // Só quem joga confirma presença; o mestre vê as respostas na sessão.
  const plays = (campaignId: string) =>
    data.active.some((campaign) => campaign.id === campaignId && campaign.role !== 'gm');

  const news = attention.length ? (
    <View style={styles.section}>
      <SectionTitle title="Esperando você" />
      <Panel>{attention}</Panel>
    </View>
  ) : null;
  const main = focus ? (
    <>
      <FocusCard focus={focus} character={data.character} coverUrl={data.coverUrl} />
      {news}
    </>
  ) : (
    <>
      {/* Conta nova com convite: responder a ele é o primeiro passo. */}
      {news}
      <StartCard hasCharacters={data.hasCharacters} />
    </>
  );
  const side = (
    <>
      {agenda.length ? <Agenda sessions={agenda} plays={plays} /> : null}
      <Shortcuts />
    </>
  );

  return (
    <Screen width="wide" refreshing={refreshing} onRefresh={reload}>
      {data.firstName ? <Tabs.Screen options={{ headerTitle: `Olá, ${data.firstName}` }} /> : null}
      {error ? <ErrorState message={error} onRetry={reload} /> : null}
      {twoColumns ? (
        <View style={styles.columns}>
          <View style={[styles.column, { flex: 3 }]}>{main}</View>
          <View style={[styles.column, { flex: 2 }]}>{side}</View>
        </View>
      ) : (
        <View style={styles.column}>
          {main}
          {side}
        </View>
      )}
    </Screen>
  );
}

const sheetHref = (characterId: string, campaignId: string | undefined) =>
  ({
    pathname: '/personagem/[id]',
    params: { id: characterId, ...(campaignId ? { campanha: campaignId } : {}) },
  }) satisfies Href;

/** A mesa em destaque: a arte abre a campanha; os botões levam direto ao que se faz agora. */
function FocusCard({
  focus: { campaign, session },
  character,
  coverUrl,
}: {
  focus: DashboardFocus;
  character: CharacterListItem | null;
  coverUrl: string | null;
}) {
  const theme = themeForSystem(campaign.systemId);
  return (
    <SystemThemeContext.Provider value={theme}>
      <FocusBody campaign={campaign} session={session} character={character} coverUrl={coverUrl} />
    </SystemThemeContext.Provider>
  );
}

function FocusBody({
  campaign,
  session,
  character,
  coverUrl,
}: DashboardFocus & { character: CharacterListItem | null; coverUrl: string | null }) {
  const router = useRouter();
  const surface = useSurface();
  const isGm = campaign.role === 'gm';
  const live = session?.status === 'in_progress';
  const params = { id: campaign.id };
  const openCampaign = () => router.push({ pathname: '/campanha/[id]', params });
  return (
    <View
      style={[
        styles.focus,
        {
          backgroundColor: surface.card,
          borderColor: live ? 'rgba(111, 179, 138, 0.45)' : surface.line,
          borderRadius: surface.radius,
        },
      ]}
    >
      <Pressable
        onPress={openCampaign}
        accessibilityRole="button"
        accessibilityLabel={`Abrir a campanha ${campaign.name}`}
        style={({ pressed }) => pressed && { opacity: 0.85 }}
      >
        <CampaignBanner
          campaign={campaign}
          coverUrl={coverUrl}
          fade={surface.card}
          height={156}
          line={`${findSystem(campaign.systemId)?.shortName ?? campaign.systemId}, ${isGm ? 'você é mestre' : 'você joga'}`}
        />
      </Pressable>
      <View style={styles.focusBody}>
        {session ? (
          <View style={{ gap: 2 }}>
            <SessionStatusLine status={session.status} scheduledAt={session.scheduledAt} />
            <AppText style={{ fontFamily: fonts.sansSemiBold, color: surface.text }}>
              {sessionLabel(session)}: {session.title}
            </AppText>
          </View>
        ) : (
          <AppText variant="muted">Nenhuma sessão marcada por enquanto.</AppText>
        )}
        <View style={styles.actions}>
          {live ? (
            <Button
              label={isGm ? 'Abrir o jogo' : 'Entrar no jogo'}
              onPress={() => router.push({ pathname: '/campanha/[id]/jogo', params })}
              style={styles.action}
            />
          ) : (
            <Button label="Abrir a campanha" onPress={openCampaign} style={styles.action} />
          )}
          {character ? (
            <Button
              label="Abrir a ficha"
              accessibilityLabel={`Abrir a ficha de ${character.name}`}
              variant="secondary"
              onPress={() => router.push(sheetHref(character.id, campaign.id))}
              style={styles.action}
            />
          ) : isGm ? (
            <Button
              label="Quadro"
              accessibilityLabel="Abrir o Quadro, o seu planejamento"
              variant="secondary"
              onPress={() => router.push({ pathname: '/campanha/[id]/quadro', params })}
              style={styles.action}
            />
          ) : (
            <Button
              label="Criar personagem"
              variant="secondary"
              onPress={() =>
                router.push({ pathname: '/personagem/novo', params: { campanha: campaign.id } })
              }
              style={styles.action}
            />
          )}
        </View>
        {session && !live && session.scheduledAt && !isGm ? (
          <AttendanceCard inline sessionId={session.id} campaignId={campaign.id} />
        ) : null}
      </View>
    </View>
  );
}

/** Sem campanha em andamento: os dois jeitos de começar, sem lista vazia. */
function StartCard({ hasCharacters }: { hasCharacters: boolean }) {
  const router = useRouter();
  return (
    <View
      style={[
        styles.focus,
        { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.xl },
      ]}
    >
      <CampaignBanner
        campaign={{ name: 'Entre na sua primeira mesa', systemId: 'dnd5e', aura: null }}
        coverUrl={null}
        fade={colors.card}
        height={156}
        line="No RPG de mesa, um grupo joga junto e uma pessoa, o mestre, conta a história."
      />
      <View style={styles.focusBody}>
        <Button
          label="Tenho um código do mestre"
          icon={<KeyRound size={18} color={colors.primaryFg} />}
          onPress={() => router.push('/convite')}
        />
        <Button
          label="Quero ser o mestre: criar campanha"
          variant="secondary"
          icon={<Plus size={18} color={colors.fg} />}
          onPress={() => router.push('/campanha/nova')}
        />
        {hasCharacters ? null : (
          <Button
            label="Ainda sem grupo: criar um personagem"
            variant="ghost"
            onPress={() => router.push('/personagem/novo')}
          />
        )}
      </View>
    </View>
  );
}

const zone = 'America/Sao_Paulo';
const dayNumber = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', timeZone: zone });
const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: zone });
const weekdayTime = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: zone,
});

/** As próximas sessões, com o dia em destaque como numa folhinha. */
function Agenda({
  sessions,
  plays,
}: {
  sessions: UpcomingSession[];
  plays: (campaignId: string) => boolean;
}) {
  const router = useRouter();
  return (
    <View style={styles.section}>
      <SectionTitle title="Próximas sessões" />
      <Panel>
        {sessions.map((session) => {
          const date = new Date(session.scheduledAt);
          return (
            <View key={session.id}>
              <PanelRow
                icon={
                  <View style={styles.day}>
                    <AppText variant="number">{dayNumber.format(date)}</AppText>
                    <AppText variant="small">{monthName.format(date).replace('.', '')}</AppText>
                  </View>
                }
                title={session.title}
                subtitle={`${session.campaignName}, ${weekdayTime.format(date)}`}
                onPress={() =>
                  router.push({
                    pathname: '/sessao/[id]',
                    params: { id: session.id, campanha: session.campaignId },
                  })
                }
              />
              {plays(session.campaignId) ? (
                <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
                  <AttendanceCard inline sessionId={session.id} campaignId={session.campaignId} />
                </View>
              ) : null}
            </View>
          );
        })}
      </Panel>
    </View>
  );
}

/** O que não tem aba própria. */
function Shortcuts() {
  const router = useRouter();
  return (
    <View style={styles.section}>
      <SectionTitle title="Mais no Codexveil" />
      <View style={styles.tiles}>
        <Shortcut
          icon={<PartyPopper size={20} color={colors.fgBrand} />}
          label="Modo Festa"
          hint="Jogos rápidos com um código de sala"
          onPress={() => router.push('/festa')}
        />
        <Shortcut
          icon={<BookOpen size={20} color={colors.fgBrand} />}
          label="Aprender a jogar"
          hint="As regras de cada sistema, explicadas"
          onPress={() => {
            const guide = '/guia' as Href;
            router.push(guide);
          }}
        />
        <Shortcut
          icon={<BookMarked size={20} color={colors.fgBrand} />}
          label="Meus livros"
          hint="Os livros que você importou"
          onPress={() => router.push('/livros')}
        />
        <Shortcut
          icon={<Users size={20} color={colors.fgBrand} />}
          label="Amigos"
          hint="Seu código e pedidos, no Perfil"
          onPress={() => router.push('/perfil')}
        />
      </View>
    </View>
  );
}

function Shortcut({
  icon,
  label,
  hint,
  onPress,
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${hint}`}
      style={({ pressed }) => [styles.tile, pressed && { backgroundColor: colors.hover }]}
    >
      {icon}
      <View style={{ gap: 1 }}>
        <AppText style={{ fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 20 }}>
          {label}
        </AppText>
        <AppText variant="small" style={{ color: colors.fgMuted }}>
          {hint}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[6] },
  column: { gap: spacing[5] },
  section: { gap: spacing[3] },
  focus: { borderWidth: 1, overflow: 'hidden' },
  focusBody: { gap: spacing[3], padding: spacing[4], paddingTop: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  action: { flexGrow: 1, flexBasis: 130 },
  day: { width: 40, alignItems: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  tile: {
    flexBasis: '46%',
    flexGrow: 1,
    gap: spacing[2],
    padding: 14,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
});
