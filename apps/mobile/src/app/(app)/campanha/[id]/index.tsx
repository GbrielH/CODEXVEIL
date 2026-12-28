import { useCallback, useEffect, useRef } from 'react';
import {
  getCampaign,
  leaveCampaign,
  listCampaignCharacters,
  listCampaignMembers,
  listSessions,
  pickCurrentSession,
  sessionStatusLabels,
  signedMediaUrls,
  type PartyCharacter,
} from '@codexveil/database';
import { campaignRoleLabels, sessionLabel } from '@codexveil/domain';
import { conditionLabel, findSystem, summarizeSheet } from '@codexveil/rpg-systems';
import { campaignSourcebooks, dnd5eCampaignLinks } from '@codexveil/rpg-systems/dnd5e';
import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { ExternalLink, UserPlus, UserRound } from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { ConflictObjectivesCard } from '@/components/assimilacao/conflict';
import { CampaignBanner } from '@/components/campaign/campaign-banner';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { navInfoOf } from '@/components/campaign/campaign-shell';
import { DestinationGroups } from '@/components/campaign/destinations';
import {
  LinkExistingCharacter,
  UnlinkOwnCharacter,
  campaignRuleIssues,
} from '@/components/campaign/link-existing-character';
import { ScheduleVotes } from '@/components/campaign/schedule-votes';
import { SessionStatusLine } from '@/components/campaign/session-status';
import { TurnStatus } from '@/components/campaign/turn-status';
import { CharacterAvatar } from '@/components/character-avatar';
import { GhostAura, isDown } from '@/components/ghost-aura';
import { AttendanceCard } from '@/components/sessions/attendance';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { HealthBar } from '@/components/ui/health-bar';
import { LongText } from '@/components/ui/long-text';
import { Panel, PanelFold, PanelRow, SectionTitle } from '@/components/ui/panel';
import { AppText, Badge, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, LoadingState, Notice } from '@/components/ui/states';
import { rememberCampaignSystem, useCampaignTheme } from '@/components/ui/system-theme';
import { useToast } from '@/components/ui/toast';
import {
  destinationHref,
  groupedDestinations,
  rememberCampaignNav,
  type DestinationKey,
} from '@/lib/campaign-nav';
import { rememberLastCampaign } from '@/lib/dashboard';
import { failureMessage } from '@/lib/errors';
import { useAsyncData, useRealtimeRefresh } from '@/lib/hooks';
import { useLayout } from '@/lib/layout';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors, radii, spacing } from '@/lib/theme';

/**
 * Início da campanha, na ordem de quem está na mesa: a sessão da vez e o turno, o personagem, o
 * grupo e só então o resto. Trocar de parte é com a barra da campanha (`CampaignShell`).
 */
export default function CampaignScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const { sideNav, twoColumns } = useLayout();

  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const supabase = getSupabase();
    const campaign = await getCampaign(supabase, id, userId);
    if (!campaign) return null;
    rememberCampaignSystem(campaign.id, campaign.systemId);
    const [members, party, sessions] = await Promise.all([
      listCampaignMembers(supabase, campaign.id, campaign.ownerId),
      listCampaignCharacters(supabase, campaign.id),
      listSessions(supabase, campaign.id),
    ]);
    const images = await signedMediaUrls(supabase, [
      campaign.coverPath,
      ...party.map((character) => character.portraitPath),
    ]);
    return {
      portraits: images,
      campaign,
      members,
      party,
      sessions,
      coverUrl: campaign.coverPath ? (images[campaign.coverPath] ?? null) : null,
    };
  }, `${id}:${userId}`);
  useEffect(() => {
    if (!data) return;
    rememberCampaignNav(
      userId,
      data.campaign.id,
      navInfoOf(data.campaign, data.party, data.sessions, userId),
    );
    rememberLastCampaign(userId, data.campaign.id);
  }, [data, userId]);
  // O mestre começou a sessão, ou a pessoa voltou da criação do personagem: a tela acompanha.
  useRealtimeRefresh(
    `inicio-app:${id}`,
    [{ table: 'sessions', filter: `campaign_id=eq.${id}` }],
    reload,
  );
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) reload();
      opened.current = true;
    }, [reload]),
  );

  if (loading || (error && !data))
    return (
      <>
        <CampaignHeader title="Campanha" theme={theme} home />
        {loading ? (
          <LoadingState />
        ) : (
          <Screen theme={theme}>
            <ErrorState message={error ?? ''} onRetry={reload} />
          </Screen>
        )}
      </>
    );
  if (!data) {
    return (
      <Screen theme={theme}>
        <CampaignHeader title="Campanha" theme={theme} home />
        <EmptyState
          title="Campanha não encontrada"
          description="Ela não existe ou você não participa dela."
        />
      </Screen>
    );
  }

  const { campaign, members, party, sessions, coverUrl, portraits } = data;
  const isGm = campaign.role === 'gm';
  const isActive = campaign.status === 'active';
  const ownCharacter = party.find((character) => character.ownerId === userId) ?? null;
  // A sessão da vez: em andamento ou, sem nenhuma, a próxima. As outras ficam na lista.
  const session = pickCurrentSession(sessions);
  const live = session?.status === 'in_progress';
  const otherSessions = sessions.filter((entry) => entry.id !== session?.id);
  const info = navInfoOf(campaign, party, sessions, userId);
  const system = findSystem(campaign.systemId);
  const creationRules = system
    ? system.describeCampaignRules(system.parseCampaignRules(campaign.characterRules))
    : [];
  const ownIssues = ownCharacter
    ? campaignRuleIssues(
        campaign.systemId,
        ownCharacter.name,
        ownCharacter.sheet,
        campaign.characterRules,
      )
    : [];
  const campaignLinks =
    campaign.systemId === 'dnd5e'
      ? dnd5eCampaignLinks(
          system?.officialLinks ?? [],
          campaignSourcebooks(campaign.characterRules),
        )
      : (system?.officialLinks ?? []);
  const go = (key: DestinationKey) => {
    const href = destinationHref(key, campaign.id, info) as Href;
    router.push(href);
  };
  const openSession = (sessionId: string) =>
    router.push({ pathname: '/sessao/[id]', params: { id: sessionId, campanha: campaign.id } });

  const leave = async () => {
    const confirmed = await confirm({
      title: 'Sair da campanha?',
      message: 'Você perderá o acesso ao conteúdo. Seus personagens continuam com você.',
      confirmLabel: 'Sair',
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      await leaveCampaign(getSupabase(), campaign.id);
      toast({ tone: 'info', title: 'Você saiu da campanha.' });
      router.dismissTo('/campanhas');
    } catch (cause) {
      toast({ tone: 'danger', title: 'Não foi possível sair', description: failureMessage(cause) });
    }
  };

  const now = session ? (
    <Card style={live ? styles.live : undefined}>
      <View style={{ gap: 4 }}>
        <SessionStatusLine status={session.status} scheduledAt={session.scheduledAt} />
        <AppText variant="title" numberOfLines={3}>
          {session.title}
        </AppText>
        <AppText variant="muted">
          {sessionLabel(session)}
          {isGm && !session.isPublished ? '. Os jogadores ainda não veem esta sessão.' : ''}
        </AppText>
      </View>
      <View style={styles.actions}>
        {live || isGm ? (
          <Button
            label={live ? (isGm ? 'Abrir o jogo' : 'Entrar no jogo') : 'Preparar o jogo'}
            onPress={() => go('jogo')}
            style={styles.action}
          />
        ) : null}
        <Button
          label={isGm ? 'Ver o roteiro' : live ? 'Ler a sessão' : 'Ver a sessão'}
          variant="secondary"
          onPress={() => openSession(session.id)}
          style={styles.action}
        />
      </View>
      {!isGm && !live && session.scheduledAt ? (
        <AttendanceCard inline sessionId={session.id} campaignId={campaign.id} />
      ) : null}
    </Card>
  ) : isActive ? (
    <AppText variant="muted">
      {isGm
        ? 'Nenhuma sessão marcada. Crie a próxima no site, em Sessão, e ela aparece aqui.'
        : 'Nenhuma sessão marcada. Quando o mestre marcar a próxima, ela aparece aqui.'}
    </AppText>
  ) : null;

  const character = ownCharacter ? (
    <OwnCharacterCard
      character={ownCharacter}
      portraitUrl={
        ownCharacter.portraitPath ? (portraits[ownCharacter.portraitPath] ?? null) : null
      }
      issues={isGm ? [] : ownIssues}
      quiet={live || isGm}
      onOpen={() => go('ficha')}
    />
  ) : isActive && !isGm ? (
    <>
      <Card>
        <AppText variant="title">Crie o seu personagem</AppText>
        <AppText variant="muted">
          É com ele que você joga. A criação é guiada, passo a passo, e segue as regras desta mesa.
        </AppText>
        {creationRules.length > 0 ? (
          <View style={{ gap: 4 }}>
            {creationRules.map((rule) => (
              <Bullet key={rule}>{rule}</Bullet>
            ))}
          </View>
        ) : null}
        <Button
          label="Criar personagem"
          icon={<UserPlus size={18} color={colors.primaryFg} />}
          onPress={() =>
            router.push({ pathname: '/personagem/novo', params: { campanha: campaign.id } })
          }
        />
      </Card>
      <LinkExistingCharacter
        userId={userId}
        campaign={{
          id: campaign.id,
          systemId: campaign.systemId,
          characterRules: campaign.characterRules,
          creationQuestions: campaign.creationQuestions,
        }}
        onLinked={reload}
      />
    </>
  ) : null;

  // O próprio personagem já tem o cartão dele; aqui ficam os outros, se o mestre liberar as fichas.
  const others = party.filter((entry) => entry.id !== ownCharacter?.id);
  const group =
    isGm || others.length > 0 ? (
      <View style={styles.section}>
        <SectionTitle title={isGm ? 'Personagens do grupo' : 'Companheiros'} />
        {others.length > 0 ? (
          <Panel>
            {others.map((entry) => (
              <PartyRow
                key={entry.id}
                character={entry}
                portraitUrl={entry.portraitPath ? (portraits[entry.portraitPath] ?? null) : null}
                onOpen={
                  isGm
                    ? () =>
                        router.push({
                          pathname: '/personagem/[id]',
                          params: { id: entry.id, campanha: campaign.id },
                        })
                    : undefined
                }
              />
            ))}
          </Panel>
        ) : isActive ? (
          <Card>
            <AppText variant="muted">
              Ninguém criou personagem ainda. Chame os jogadores com um código de convite.
            </AppText>
            <Button
              label="Convidar jogadores"
              variant="secondary"
              icon={<UserPlus size={18} color={colors.fg} />}
              onPress={() => go('convites')}
            />
          </Card>
        ) : (
          <AppText variant="muted">Ninguém criou personagem.</AppText>
        )}
      </View>
    ) : null;

  const sessionList =
    otherSessions.length > 0 ? (
      <View style={styles.section}>
        <SectionTitle title={session ? 'Outras sessões' : 'Sessões'} />
        <Panel>
          {otherSessions.map((entry) => (
            <PanelRow
              key={entry.id}
              title={entry.title}
              subtitle={[
                sessionLabel(entry),
                sessionStatusLabels[entry.status].toLowerCase(),
                isGm && !entry.isPublished ? 'os jogadores não veem' : null,
              ]
                .filter(Boolean)
                .join(', ')}
              onPress={() => openSession(entry.id)}
            />
          ))}
        </Panel>
      </View>
    ) : null;

  const about = (
    <View style={styles.section}>
      <SectionTitle title="Sobre a campanha" />
      {campaign.description ? <LongText text={campaign.description} /> : null}
      <Panel>
        <PanelFold title={`Participantes (${members.length})`}>
          {members.map((member) => (
            <View key={member.userId} style={styles.member}>
              <Avatar name={member.displayName} icon={member.avatarIcon} size={32} />
              <View style={{ flex: 1 }}>
                <AppText numberOfLines={1}>
                  {member.displayName}
                  {member.userId === userId ? ' (você)' : ''}
                </AppText>
                <AppText variant="muted">
                  {member.isOwner ? 'Mestre responsável' : campaignRoleLabels[member.role]}
                </AppText>
              </View>
            </View>
          ))}
        </PanelFold>
        {!isGm && ownCharacter && creationRules.length > 0 ? (
          <PanelFold title="Regras para criar personagem">
            <View style={{ gap: 4 }}>
              {creationRules.map((rule) => (
                <Bullet key={rule}>{rule}</Bullet>
              ))}
            </View>
          </PanelFold>
        ) : null}
        {campaignLinks.length > 0 ? (
          <PanelFold title="Sites oficiais do sistema">
            <AppText variant="muted">Páginas da editora do jogo, em inglês.</AppText>
            {campaignLinks.map((link) => (
              <Pressable
                key={link.url}
                accessibilityRole="link"
                accessibilityHint="Abre o site oficial no navegador"
                onPress={() => void Linking.openURL(link.url)}
                style={styles.link}
              >
                <View style={{ flex: 1 }}>
                  <AppText style={{ color: colors.fgBrand }}>{link.label}</AppText>
                  <AppText variant="muted">
                    {link.description}
                    {link.access === 'paid' ? ' (livro vendido pela editora)' : ' (gratuito)'}
                  </AppText>
                </View>
                <ExternalLink size={16} color={colors.fgMuted} />
              </Pressable>
            ))}
          </PanelFold>
        ) : null}
        {ownCharacter || !campaign.isOwner ? (
          <PanelFold title={ownCharacter ? 'Sair ou retirar o personagem' : 'Sair da campanha'}>
            {ownCharacter ? (
              <UnlinkOwnCharacter
                characterId={ownCharacter.id}
                name={ownCharacter.name}
                onUnlinked={reload}
              />
            ) : null}
            {!campaign.isOwner ? (
              <Button label="Sair da campanha" variant="danger" onPress={() => void leave()} />
            ) : null}
          </PanelFold>
        ) : null}
      </Panel>
      {isGm ? (
        <AppText variant="muted">
          No site, em tela maior, você escreve o roteiro da sessão, cria mapas e muda as regras da
          campanha. O que fizer lá aparece aqui na hora.
        </AppText>
      ) : null}
    </View>
  );

  const main = (
    <>
      {now}
      <TurnStatus
        campaignId={campaign.id}
        ownCharacterId={ownCharacter?.id ?? null}
        systemId={campaign.systemId}
      />
      {campaign.systemId === 'assimilacao' && isActive ? (
        <ConflictObjectivesCard campaignId={campaign.id} />
      ) : null}
      {character}
      {isActive ? <ScheduleVotes campaignId={campaign.id} /> : null}
      {group}
    </>
  );

  return (
    <Screen theme={theme} width="wide" refreshing={refreshing} onRefresh={reload}>
      <CampaignHeader title="Campanha" theme={theme} home />
      <CampaignBanner
        campaign={campaign}
        coverUrl={coverUrl}
        line={`${system?.shortName ?? campaign.systemId}, ${isGm ? 'você é mestre' : `mestre: ${campaign.ownerName}`}`}
        height={twoColumns ? 200 : 168}
        style={sideNav ? styles.bannerWide : styles.banner}
      />
      {!isActive ? (
        <Notice
          tone="warning"
          title="Campanha arquivada"
          message="Os dados estão preservados, mas nada pode ser alterado."
        />
      ) : null}
      {/* Na tela larga a lateral já mostra todos os destinos: os grupos seriam a mesma lista. */}
      {sideNav ? (
        <View style={styles.columns}>
          <View style={[styles.column, { flex: 3 }]}>{main}</View>
          <View style={[styles.column, { flex: 2 }]}>
            {sessionList}
            {about}
          </View>
        </View>
      ) : (
        <View style={styles.column}>
          {main}
          <DestinationGroups
            groups={groupedDestinations(info)}
            columns={twoColumns ? 2 : 1}
            onOpen={go}
          />
          {sessionList}
          {about}
        </View>
      )}
    </Screen>
  );
}

function Bullet({ children }: { children: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <AppText variant="muted">•</AppText>
      <AppText variant="muted" style={{ flex: 1 }}>
        {children}
      </AppText>
    </View>
  );
}

function ConditionBadges({ character }: { character: PartyCharacter }) {
  if (!character.conditions.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {character.conditions.map((condition) => (
        <Badge
          key={condition.id}
          label={conditionLabel(character.systemId, condition.key, condition.level)}
          tone="warning"
        />
      ))}
    </View>
  );
}

/** O personagem de quem joga: retrato, vida, condições e a porta para a ficha. */
function OwnCharacterCard({
  character,
  portraitUrl,
  issues,
  quiet,
  onOpen,
}: {
  character: PartyCharacter;
  portraitUrl: string | null;
  issues: string[];
  /** Com a sessão rolando, o botão principal da tela é o do jogo. */
  quiet: boolean;
  onOpen: () => void;
}) {
  const hp = character.resources.find((resource) => resource.display === 'health');
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
        <CharacterAvatar
          name={character.name}
          systemId={character.systemId}
          sheet={character.sheet}
          size={60}
          portraitUrl={portraitUrl}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="title" numberOfLines={2}>
            {character.name}
          </AppText>
          <AppText variant="muted">
            {summarizeSheet(character.systemId, character.sheet).subtitle}
          </AppText>
        </View>
      </View>
      {hp ? <HealthBar current={hp.current} max={hp.max} temp={hp.temp} /> : null}
      <ConditionBadges character={character} />
      <Button
        label="Abrir a ficha"
        variant={quiet ? 'secondary' : 'primary'}
        icon={<UserRound size={18} color={quiet ? colors.fg : colors.primaryFg} />}
        accessibilityLabel={`Abrir a ficha de ${character.name}`}
        onPress={onOpen}
      />
      {issues.length > 0 ? (
        <View style={{ gap: 4 }}>
          <AppText variant="muted" style={{ color: '#E6BE74' }}>
            {issues.length === 1
              ? 'Falta 1 ajuste para seguir as regras da mesa:'
              : `Faltam ${issues.length} ajustes para seguir as regras da mesa:`}
          </AppText>
          {issues.map((issue) => (
            <Bullet key={issue}>{issue}</Bullet>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function PartyRow({
  character,
  portraitUrl,
  onOpen,
}: {
  character: PartyCharacter;
  portraitUrl: string | null;
  onOpen: (() => void) | undefined;
}) {
  const hp = character.resources.find((resource) => resource.display === 'health');
  return (
    <PanelRow
      icon={
        <CharacterAvatar
          name={character.name}
          systemId={character.systemId}
          sheet={character.sheet}
          size={44}
          portraitUrl={portraitUrl}
        />
      }
      title={character.name}
      subtitle={[
        summarizeSheet(character.systemId, character.sheet).subtitle,
        `jogador: ${character.ownerName}`,
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={onOpen}
    >
      {hp ? <HealthBar current={hp.current} max={hp.max} temp={hp.temp} /> : null}
      <GhostAura active={isDown(character.resources)} />
      <ConditionBadges character={character} />
    </PanelRow>
  );
}

const styles = StyleSheet.create({
  // No celular a arte vai de borda a borda, encostada no topo.
  banner: { marginHorizontal: -spacing[4], marginTop: -spacing[4], marginBottom: -spacing[2] },
  bannerWide: { borderRadius: radii.xl },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[6] },
  column: { gap: spacing[5] },
  section: { gap: spacing[3] },
  live: { borderColor: 'rgba(111, 179, 138, 0.45)' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  action: { flexGrow: 1, flexBasis: 140 },
  member: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 44 },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 44 },
});
