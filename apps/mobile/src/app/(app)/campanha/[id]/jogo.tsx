import {
  getCampaign,
  getSessionState,
  listCampaignCharacters,
  type CampaignDetail,
  type PartyCharacter,
} from '@codexveil/database';
import { characterSkillBonuses, conditionLabel, summarizeSheet } from '@codexveil/rpg-systems';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Dices, Map as MapIcon, UserRound } from 'lucide-react-native';
import { View } from 'react-native';
import { TurnStatus } from '@/components/campaign/turn-status';
import { DicePanel, DiceProvider } from '@/components/dice/dice';
import { RollFeed } from '@/components/dice/roll-feed';
import { GmGame } from '@/components/game/gm-game';
import { GmTableProvider, loadGmTable } from '@/components/game/gm-table';
import { Button } from '@/components/ui/button';
import { AppText, Badge, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useAsyncData, useRealtimeRefresh } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

async function loadPlayer(campaign: CampaignDetail, userId: string) {
  const client = getSupabase();
  const [party, session] = await Promise.all([
    listCampaignCharacters(client, campaign.id),
    getSessionState(client, campaign.id),
  ]);
  return { campaign, session, own: party.find((entry) => entry.ownerId === userId) ?? null };
}

/** Jogo no app: a mesa inteira para o mestre; para o jogador, só a vez, a ficha e os dados dele. */
export default function CampaignGameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const { data, error, loading, refreshing, reload, mutate } = useAsyncData(async () => {
    const campaign = await getCampaign(getSupabase(), id, userId);
    if (!campaign) return null;
    // Os dados do mestre só são pedidos na conta dele.
    return campaign.role === 'gm'
      ? { gm: await loadGmTable(campaign), player: null }
      : { gm: null, player: await loadPlayer(campaign, userId) };
  }, `${id}:${userId}`);

  if (loading) return <LoadingState />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data)
    return (
      <Screen theme={theme}>
        <EmptyState
          title="Campanha não encontrada"
          description="Ela não existe ou você não participa dela."
        />
      </Screen>
    );
  if (data.gm) {
    const { campaign } = data.gm;
    return (
      <DiceProvider systemId={campaign.systemId} campaignId={campaign.id}>
        <Screen
          theme={theme}
          eyebrow={campaign.name}
          title="Jogo do mestre"
          refreshing={refreshing}
          onRefresh={reload}
        >
          <Stack.Screen options={{ title: 'Jogo' }} />
          <GmTableProvider
            data={data.gm}
            mutate={(update) =>
              mutate((current) =>
                current?.gm ? { gm: update(current.gm), player: null } : current,
              )
            }
            reload={reload}
          >
            <GmGame />
          </GmTableProvider>
        </Screen>
      </DiceProvider>
    );
  }
  return <PlayerGame {...data.player} refreshing={refreshing} reload={reload} />;
}

function PlayerGame({
  campaign,
  session,
  own,
  refreshing,
  reload,
}: {
  campaign: CampaignDetail;
  session: Awaited<ReturnType<typeof getSessionState>>;
  own: PartyCharacter | null;
  refreshing: boolean;
  reload: () => void;
}) {
  const router = useRouter();
  const { id } = campaign;
  const theme = useCampaignTheme(id);
  useRealtimeRefresh(
    `jogo-app:${id}`,
    [
      { table: 'sessions', filter: `campaign_id=eq.${id}` },
      { table: 'character_resources' },
      { table: 'character_conditions' },
    ],
    reload,
  );

  return (
    <Screen
      theme={theme}
      eyebrow={campaign.name}
      title="Jogo"
      refreshing={refreshing}
      onRefresh={reload}
    >
      <Stack.Screen options={{ title: 'Jogo' }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button
          label="Mapa"
          compact
          icon={<MapIcon size={16} color={colors.fg} />}
          onPress={() => router.push({ pathname: '/campanha/[id]/mapa', params: { id } })}
        />
        {own ? (
          <Button
            label="Ficha"
            compact
            variant="secondary"
            icon={<UserRound size={16} color={colors.fg} />}
            onPress={() => router.push(`/personagem/${own.id}`)}
          />
        ) : null}
      </View>
      <TurnStatus
        campaignId={campaign.id}
        ownCharacterId={own?.id ?? null}
        systemId={campaign.systemId}
      />
      {own ? (
        <Card>
          <AppText variant="heading">{own.name}</AppText>
          <AppText variant="muted">{summarizeSheet(campaign.systemId, own.sheet).subtitle}</AppText>
          {own.resources.map((resource) => (
            <AppText key={resource.id}>
              {resource.label}: {resource.current}
              {resource.temp ? ` + ${resource.temp}` : ''}
              {resource.max === null ? '' : ` / ${resource.max}`}
            </AppText>
          ))}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {own.conditions.map((condition) => (
              <Badge
                key={condition.id}
                label={conditionLabel(campaign.systemId, condition.key, condition.level)}
                tone="warning"
              />
            ))}
          </View>
        </Card>
      ) : null}
      <Card ornate>
        <AppText variant="heading">
          <Dices size={16} color={colors.fgAccent} /> Dados
        </AppText>
        {session.playing && !session.physicalDice ? (
          <DiceProvider
            systemId={campaign.systemId}
            campaignId={campaign.id}
            characterId={own?.id ?? null}
          >
            <DicePanel
              isGm={false}
              characterName={own?.name ?? null}
              skills={own ? characterSkillBonuses(campaign.systemId, own.sheet) : []}
              systemId={campaign.systemId}
            />
          </DiceProvider>
        ) : (
          <AppText variant="muted">
            {session.physicalDice
              ? 'Esta sessão usa dados presenciais.'
              : 'As rolagens abrem quando a sessão começar.'}
          </AppText>
        )}
      </Card>
      <Card>
        <AppText variant="heading">Mural de rolagens</AppText>
        <RollFeed systemId={campaign.systemId} campaignId={campaign.id} canClear={false} />
      </Card>
    </Screen>
  );
}
