import { listMyCampaigns, signedMediaUrls } from '@codexveil/database';
import { useRouter } from 'expo-router';
import { ScrollText } from 'lucide-react-native';
import { View } from 'react-native';
import { CampaignCoverCard } from '@/components/campaign-cover-card';
import { Button } from '@/components/ui/button';
import { CardGrid } from '@/components/ui/card-grid';
import { AppText } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { rememberCampaignSystem } from '@/components/ui/system-theme';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

export default function CampaignsScreen() {
  const userId = useUserId();
  const router = useRouter();
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const supabase = getSupabase();
    const campaigns = await listMyCampaigns(supabase, userId);
    for (const campaign of campaigns) rememberCampaignSystem(campaign.id, campaign.systemId);
    const covers = await signedMediaUrls(
      supabase,
      campaigns.map((campaign) => campaign.coverPath),
    );
    return campaigns.map((campaign) => ({
      campaign,
      coverUrl: campaign.coverPath ? (covers[campaign.coverPath] ?? null) : null,
    }));
  }, userId);

  if (loading) return <LoadingState />;

  return (
    <Screen width="wide" refreshing={refreshing} onRefresh={reload}>
      <AppText variant="muted">Mesas em que você é mestre ou jogador.</AppText>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button
          label="Nova campanha"
          compact
          onPress={() => router.push('/campanha/nova')}
          style={{ flexGrow: 1 }}
        />
        <Button
          label="Entrar com código"
          compact
          variant="secondary"
          onPress={() => router.push('/convite')}
          style={{ flexGrow: 1 }}
        />
      </View>
      {error ? <ErrorState message={error} onRetry={reload} /> : null}
      {data && data.length === 0 ? (
        <EmptyState
          icon={<ScrollText size={28} color={colors.fgSecondary} />}
          title="Nenhuma campanha"
          description="Crie a sua para mestrar ou peça ao seu mestre um código de convite."
        />
      ) : null}
      <CardGrid>
        {data?.map(({ campaign, coverUrl }) => (
          <CampaignCoverCard
            key={campaign.id}
            campaign={campaign}
            coverUrl={coverUrl}
            onPress={() => router.push({ pathname: '/campanha/[id]', params: { id: campaign.id } })}
          />
        ))}
      </CardGrid>
      {data && data.length > 0 ? (
        <AppText variant="small" style={{ color: colors.fgMuted, textAlign: 'center' }}>
          Abra uma campanha para jogar ou mestrar. O que só existe no site aparece explicado na
          própria tela.
        </AppText>
      ) : null}
    </Screen>
  );
}
