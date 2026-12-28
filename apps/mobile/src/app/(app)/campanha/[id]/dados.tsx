import { getCampaign, getSessionState, listCampaignCharacters } from '@codexveil/database';
import { characterSkillBonuses } from '@codexveil/rpg-systems';
import { useLocalSearchParams } from 'expo-router';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { DicePanel, DiceProvider } from '@/components/dice/dice';
import { RollFeed } from '@/components/dice/roll-feed';
import { AppText, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useAsyncData, useRealtimeRefresh } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

/** Rolagens da campanha: rola no servidor e mostra o mural da mesa, ao vivo. */
export default function CampaignDiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const supabase = getSupabase();
    const campaign = await getCampaign(supabase, id, userId);
    if (!campaign) return null;
    const [party, playing] = await Promise.all([
      listCampaignCharacters(supabase, campaign.id),
      getSessionState(supabase, campaign.id),
    ]);
    return {
      campaign,
      playing,
      own: party.find((character) => character.ownerId === userId) ?? null,
    };
  }, `${id}:${userId}`);
  // O mestre inicia ou encerra a sessão: a tela libera (ou trava) as rolagens sozinha.
  useRealtimeRefresh(
    `dados-sessao:${id}`,
    [{ table: 'sessions', filter: `campaign_id=eq.${id}` }],
    reload,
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
          title="Campanha não encontrada"
          description="Ela não existe ou você não participa dela."
        />
      </Screen>
    );
  }
  const { campaign, own, playing: session } = data;
  const playing = session.playing;
  const isGm = campaign.role === 'gm';
  const ownCharacter = isGm ? null : own;

  return (
    <Screen theme={theme} refreshing={refreshing} onRefresh={reload}>
      <CampaignHeader title="Dados" campaign={campaign.name} theme={theme} />
      {campaign.status === 'active' ? (
        <Card ornate>
          <AppText variant="muted">
            {isGm
              ? 'Os jogadores veem as rolagens abertas; as secretas ficam só com os mestres.'
              : 'O resultado aparece no mural da mesa.'}
          </AppText>
          {!isGm && playing && session.physicalDice ? (
            <AppText style={{ color: colors.fgSecondary }}>
              Sessão com dados presenciais: role os dados na mesa. As ações do turno ficam no mural
              com o resultado que você anotar.
            </AppText>
          ) : isGm || playing ? (
            <>
              <DiceProvider
                systemId={campaign.systemId}
                campaignId={campaign.id}
                characterId={ownCharacter?.id ?? null}
              >
                <DicePanel
                  isGm={isGm}
                  characterName={ownCharacter?.name ?? null}
                  skills={
                    ownCharacter ? characterSkillBonuses(campaign.systemId, ownCharacter.sheet) : []
                  }
                  systemId={campaign.systemId}
                />
              </DiceProvider>
            </>
          ) : (
            <AppText style={{ color: colors.warning }}>
              A sessão ainda não começou. As rolagens da mesa ficam liberadas quando o mestre
              iniciar (a tela atualiza sozinha). Para testar, role na ficha: lá os dados são locais.
            </AppText>
          )}
        </Card>
      ) : null}
      <Card>
        <AppText variant="heading">Mural de rolagens</AppText>
        <RollFeed
          systemId={campaign.systemId}
          campaignId={campaign.id}
          canClear={isGm && campaign.status === 'active'}
        />
      </Card>
    </Screen>
  );
}
