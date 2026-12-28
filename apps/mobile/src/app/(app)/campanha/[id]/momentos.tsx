import { getCampaign, listCampaignHighlights, signedMediaUrls } from '@codexveil/database';
import { useLocalSearchParams } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import { ZoomImage } from '@/components/board/zoom-image';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { AppText, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

/** Melhores Momentos das sessões, só para ver. Gerar e editar ficam no site, junto da transcrição. */
export default function MomentsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const client = getSupabase();
    const campaign = await getCampaign(client, id, userId);
    if (!campaign) return null;
    const moments = await listCampaignHighlights(client, id);
    const images = await signedMediaUrls(
      client,
      moments.map((moment) => moment.imagePath),
    );
    return { campaign, moments, images };
  }, `${id}:${userId}`);

  if (loading) return <LoadingState />;
  if (error && !data)
    return (
      <Screen theme={theme}>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  const isGm = data?.campaign.role === 'gm';
  return (
    <Screen theme={theme} refreshing={refreshing} onRefresh={reload}>
      <CampaignHeader title="Momentos" campaign={data?.campaign.name} theme={theme} />
      {!data ? (
        <EmptyState
          title="Campanha não encontrada"
          description="Ela não existe ou você não participa dela."
        />
      ) : data.moments.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={28} color={colors.fgSecondary} />}
          title="Nenhum momento ainda"
          description={
            isGm
              ? 'São as melhores falas e cenas de cada sessão. Para criar, jogue pela Call com a transcrição ligada e gere os momentos na aba Sessão do site.'
              : 'São as melhores falas e cenas de cada sessão. Aparecem aqui quando o mestre gerar os de uma sessão jogada pela Call.'
          }
        />
      ) : null}
      {data?.moments.map((moment) => {
        const image = moment.imagePath ? data.images[moment.imagePath] : undefined;
        return (
          <Card key={moment.id}>
            <AppText variant="eyebrow">
              {moment.sessionNumber === null
                ? moment.sessionTitle
                : `Sessão ${moment.sessionNumber}: ${moment.sessionTitle}`}
            </AppText>
            <AppText variant="heading">{moment.title}</AppText>
            {image ? <ZoomImage url={image} label={moment.title} /> : null}
            {moment.summary ? <AppText variant="serif">{moment.summary}</AppText> : null}
            {moment.quotes.map((quote, index) => (
              <AppText key={index} variant="serif">
                “{quote.text}”{quote.speaker ? ` (${quote.speaker})` : ''}
              </AppText>
            ))}
          </Card>
        );
      })}
    </Screen>
  );
}
