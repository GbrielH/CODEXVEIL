import type { SessionSummary } from '@codexveil/database';
import { View } from 'react-native';
import { AppText } from '@/components/ui/primitives';
import { formatSessionDate } from '@/lib/dates';
import { colors, fonts } from '@/lib/theme';

/** "Sexta-feira, 18 de outubro, 19:00". */
export function sessionDay(iso: string): string {
  const text = formatSessionDate(iso);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Em que pé está a sessão, em palavras de quem joga (o ponto verde só reforça). */
export function SessionStatusLine({
  status,
  scheduledAt,
}: {
  status: SessionSummary['status'];
  scheduledAt: string | null;
}) {
  const live = status === 'in_progress';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {live ? (
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.success }} />
      ) : null}
      <AppText
        variant="muted"
        style={{
          flex: 1,
          fontFamily: fonts.sansMedium,
          color: live ? '#8CC7A3' : colors.fgSecondary,
        }}
      >
        {live
          ? 'Acontecendo agora'
          : scheduledAt
            ? sessionDay(scheduledAt)
            : 'Próxima sessão, ainda sem data'}
      </AppText>
    </View>
  );
}
