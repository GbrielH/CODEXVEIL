import type { ReactNode } from 'react';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { colors, radii, spacing } from '@/lib/theme';
import { sendCampaignVideo } from './uploads';

/** Escolhe um vídeo da galeria e envia com progresso e cancelamento. */
export function VideoUpload({
  campaignId,
  sessionId,
  label,
  icon,
  onSent,
}: {
  campaignId: string;
  sessionId: string | null;
  label: string;
  icon: ReactNode;
  onSent: (video: { id: string; name: string }) => Promise<void>;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ fraction: number; cancel: () => void } | null>(null);

  const send = async () => {
    setBusy(true);
    try {
      const video = await sendCampaignVideo({ campaignId, sessionId }, (fraction, cancel) =>
        setProgress((current) =>
          // Uma troca por ponto percentual basta para a barra andar.
          current && Math.round(current.fraction * 100) === Math.round(fraction * 100)
            ? current
            : { fraction, cancel },
        ),
      );
      if (video) await onSent(video);
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'O vídeo não foi enviado',
        description: `${failureMessage(cause, 'O envio parou no meio.')} Se repetir, envie pelo site.`,
      });
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  if (!progress)
    return (
      <Button
        label={label}
        variant="secondary"
        icon={icon}
        loading={busy}
        onPress={() => void send()}
      />
    );
  const percent = Math.round(progress.fraction * 100);
  return (
    <View style={{ width: '100%', gap: spacing[2] }}>
      <AppText accessibilityLiveRegion="polite">
        Enviando o vídeo: {percent}%. Deixe o app aberto até terminar.
      </AppText>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={{ height: 8, borderRadius: radii.full, backgroundColor: colors.sunken }}
      >
        <View
          style={{
            width: `${percent}%`,
            height: 8,
            borderRadius: radii.full,
            backgroundColor: colors.primary,
          }}
        />
      </View>
      <Button label="Cancelar envio" variant="ghost" onPress={progress.cancel} />
    </View>
  );
}
