import {
  getCampaign,
  listCampaignHandouts,
  setCampaignHandoutRevealed,
  signedFileUrls,
  signedMediaUrls,
} from '@codexveil/database';
import { useLocalSearchParams } from 'expo-router';
import { ScrollText } from 'lucide-react-native';
import { useEffect } from 'react';
import { Image, View } from 'react-native';
import { AppText, Badge, Card } from '@/components/ui/primitives';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { SpeechBalloon } from '@/components/campaign/speech-balloon';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { FileLink } from '@/components/ui/file-link';
import { Screen } from '@/components/ui/screen';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { failureMessage } from '@/lib/errors';
import { useAsyncData, useHiddenRows, useRealtimeRefresh } from '@/lib/hooks';
import { markHandoutsSeen } from '@/lib/dashboard';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors, radii } from '@/lib/theme';

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

/** Revelações do mestre: cartas, pistas e imagens entregues fora do roteiro. Atualiza ao vivo. */
export default function HandoutsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const confirm = useConfirm();
  const toast = useToast();
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const supabase = getSupabase();
    const campaign = await getCampaign(supabase, id, userId);
    if (!campaign) return null;
    // O banco só entrega ao jogador o que já foi revelado para ele; o mestre vê também as preparadas.
    const handouts = (await listCampaignHandouts(supabase, campaign.id)).filter(
      (handout) => handout.isRevealed || campaign.role === 'gm',
    );
    const [images, files] = await Promise.all([
      signedMediaUrls(
        supabase,
        handouts.map((handout) => handout.imagePath),
      ),
      signedFileUrls(
        supabase,
        handouts.map((handout) => handout.filePath),
      ),
    ]);
    return { campaign, handouts, images, files };
  }, `${id}:${userId}`);

  // O Painel deixa de avisar o que já foi visto aqui.
  useEffect(() => {
    if (data) markHandoutsSeen(userId, id);
  }, [data, userId, id]);

  useRealtimeRefresh(
    `revelacoes-app:${id}`,
    [{ table: 'campaign_handouts', filter: `campaign_id=eq.${id}` }],
    reload,
  );
  useHiddenRows(
    { table: 'campaign_handouts', column: 'campaign_id', value: id },
    reload,
    data?.campaign.role === 'player',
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
  const { campaign, handouts, images, files } = data;
  const isGm = campaign.role === 'gm';
  const canManage = isGm && campaign.status === 'active';
  const setRevealed = async (handout: (typeof handouts)[number], revealed: boolean) => {
    if (
      revealed &&
      !(await confirm({
        title: `Liberar ${handout.title}?`,
        message:
          handout.audience === 'characters'
            ? 'Só os jogadores escolhidos recebem, na hora.'
            : 'Todos os jogadores recebem na hora.',
        confirmLabel: 'Liberar',
      }))
    )
      return;
    try {
      await setCampaignHandoutRevealed(getSupabase(), handout.id, revealed);
    } catch (cause) {
      toast({ tone: 'danger', title: 'Nada mudou', description: failureMessage(cause) });
    }
    reload();
  };

  return (
    <Screen theme={theme} refreshing={refreshing} onRefresh={reload}>
      <CampaignHeader title="Revelações" campaign={campaign.name} theme={theme} />
      {handouts.length === 0 ? (
        <EmptyState
          icon={<ScrollText size={28} color={colors.fgSecondary} />}
          title="Nada revelado ainda"
          description={
            isGm
              ? 'Libere um cartão do Quadro ou crie uma Revelação no site, na aba Sessão.'
              : 'Quando o mestre revelar uma carta, pista, imagem ou documento, ela aparece aqui na hora.'
          }
        />
      ) : (
        <AppText variant="muted">
          {isGm
            ? 'As mais novas primeiro. As ocultas só você vê.'
            : 'As mais novas aparecem primeiro.'}
        </AppText>
      )}
      {handouts.map((handout) => {
        const imageUrl = handout.imagePath ? images[handout.imagePath] : undefined;
        return (
          <Card key={handout.id} ornate>
            <View style={{ gap: 4 }}>
              {handout.speechColor ? null : <AppText variant="heading">{handout.title}</AppText>}
              <View
                style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}
              >
                {handout.audience === 'characters' ? (
                  <Badge label={isGm ? 'Só para alguns' : 'Só para você'} tone="brand" />
                ) : null}
                {isGm && !handout.isRevealed ? <Badge label="Oculta" /> : null}
                {handout.revealedAt ? (
                  <AppText variant="small">
                    {dateFormat.format(new Date(handout.revealedAt))}
                  </AppText>
                ) : null}
              </View>
            </View>
            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                accessibilityLabel={handout.title}
                style={{
                  width: '100%',
                  aspectRatio: 4 / 3,
                  borderRadius: radii.lg,
                  backgroundColor: colors.sunken,
                }}
                resizeMode="contain"
              />
            ) : null}
            {handout.filePath ? (
              <FileLink name={handout.fileName ?? handout.title} url={files[handout.filePath]} />
            ) : null}
            {handout.speechColor ? (
              <SpeechBalloon speaker={handout.title} color={handout.speechColor}>
                {handout.body}
              </SpeechBalloon>
            ) : handout.body && handout.body !== handout.title ? (
              <AppText variant="serif">{handout.body}</AppText>
            ) : null}
            {canManage ? (
              <Button
                label={handout.isRevealed ? 'Ocultar' : 'Liberar'}
                variant={handout.isRevealed ? 'secondary' : 'primary'}
                accessibilityLabel={`${handout.isRevealed ? 'Ocultar' : 'Liberar'} ${handout.title}`}
                onPress={() => void setRevealed(handout, !handout.isRevealed)}
              />
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
