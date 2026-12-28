import { getCampaign, listSessions } from '@codexveil/database';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { BoardView } from '@/components/board/board-view';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';

/**
 * Quadro do mestre. O banco só entrega quadros ao mestre; o jogador recebe o que foi liberado em
 * Revelações, na ordem do site, e aqui nem chega a pedir o quadro.
 */
export default function BoardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const { data, error, loading, reload } = useAsyncData(async () => {
    const supabase = getSupabase();
    const campaign = await getCampaign(supabase, id, userId);
    if (!campaign) return null;
    return {
      campaign,
      sessions: campaign.role === 'gm' ? await listSessions(supabase, campaign.id) : [],
    };
  }, `${id}:${userId}`);

  if (loading) return <LoadingState />;
  if (error && !data)
    return (
      <Screen theme={theme}>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  if (!data)
    return (
      <Screen theme={theme}>
        <EmptyState
          title="Campanha não encontrada"
          description="Ela não existe ou você não participa dela."
        />
      </Screen>
    );
  if (data.campaign.role !== 'gm')
    return <Redirect href={{ pathname: '/campanha/[id]/revelacoes', params: { id } }} />;

  return (
    <Screen theme={theme} scroll={false}>
      <CampaignHeader title="Quadro" campaign={data.campaign.name} theme={theme} />
      <BoardView campaign={data.campaign} sessions={data.sessions} />
    </Screen>
  );
}
