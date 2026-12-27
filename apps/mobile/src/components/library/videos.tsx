import { listCampaignVideos, playCutscene, type CampaignVideo } from '@codexveil/database';
import { Film, Play } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { siteRequest } from '@/components/board/site-api';
import { VideoUpload } from '@/components/board/video-upload';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { AppText, Card } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useAsyncData } from '@/lib/hooks';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

/** Vídeos da campanha. O banco só os entrega ao mestre; o jogador vê quando ele toca. */
export function CampaignVideos({
  campaignId,
  readOnly,
}: {
  campaignId: string;
  readOnly: boolean;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);
  const { data, error, loading, reload } = useAsyncData(
    () => listCampaignVideos(getSupabase(), campaignId),
    `videos:${campaignId}`,
  );
  const run = async (video: CampaignVideo, title: string, task: () => Promise<unknown>) => {
    setBusy(video.id);
    try {
      await task();
      reload();
    } catch (cause) {
      toast({ tone: 'danger', title, description: failureMessage(cause) });
    } finally {
      setBusy(null);
    }
  };
  const play = async (video: CampaignVideo) => {
    const go = await confirm({
      title: `Tocar ${video.name} para a mesa?`,
      message: 'Ele abre em tela cheia agora para todos da campanha, no site e no app.',
      confirmLabel: 'Tocar',
    });
    if (go) await run(video, 'O vídeo não tocou', () => playCutscene(getSupabase(), video.id));
  };
  const remove = async (video: CampaignVideo) => {
    const sure = await confirm({
      title: `Excluir ${video.name}?`,
      message: 'O arquivo é apagado e o cartão dele no Quadro para de funcionar.',
      confirmLabel: 'Excluir vídeo',
      tone: 'danger',
    });
    if (sure)
      await run(video, 'O vídeo não foi excluído', () =>
        siteRequest(`/api/videos/${video.id}`, 'DELETE'),
      );
  };

  if (loading) return <LoadingState />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  return (
    <View style={{ gap: spacing[3] }}>
      <AppText variant="muted">
        Só você vê esta lista. MP4 ou WebM, até 500 MB por vídeo e 10 GB no total do Codexveil.
        Vídeo grande gasta internet: prefira o Wi-Fi e deixe o app aberto até o fim.
      </AppText>
      {readOnly ? null : (
        <VideoUpload
          campaignId={campaignId}
          sessionId={null}
          label="Enviar vídeo"
          icon={<Film size={16} color={colors.fg} />}
          onSent={(video) => {
            toast({ tone: 'success', title: `${video.name} está pronto.` });
            reload();
            return Promise.resolve();
          }}
        />
      )}
      {data?.length ? null : (
        <EmptyState title="Nenhum vídeo" description="Envie uma cena para tocar na mesa." />
      )}
      {data?.map((video) => (
        <Card key={video.id}>
          <AppText variant="heading">{video.name}</AppText>
          <AppText variant="small">
            {Math.max(1, Math.round(video.sizeBytes / 1024 / 1024))} MB
            {video.ready ? '' : ' · o envio não terminou'}
          </AppText>
          {readOnly ? null : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {video.ready ? (
                <Button
                  label="Tocar para a mesa"
                  loading={busy === video.id}
                  icon={<Play size={16} color={colors.primaryFg} />}
                  onPress={() => void play(video)}
                />
              ) : null}
              <Button
                label="Excluir"
                variant="ghost"
                disabled={busy === video.id}
                onPress={() => void remove(video)}
              />
            </View>
          )}
        </Card>
      ))}
    </View>
  );
}
