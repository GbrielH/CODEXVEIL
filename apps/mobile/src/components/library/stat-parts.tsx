import type { Ordem2Setting } from '@codexveil/rpg-systems/ordem2';
import { View } from 'react-native';
import { AppText, Card } from '@/components/ui/primitives';
import { spacing } from '@/lib/theme';
import { describeStats } from './reveal-groups';

/** Ficha da criatura em blocos: inteira para o mestre, só o liberado para o jogador. */
export function StatParts({
  title,
  systemId,
  stats,
  setting,
}: {
  title: string;
  systemId: string;
  stats: unknown;
  /** Cenário da campanha de Ordem Paranormal 2: muda o nome das perícias. */
  setting?: Ordem2Setting | undefined;
}) {
  const parts = describeStats(systemId, stats, setting);
  if (!parts.length) return null;
  return (
    <Card>
      <AppText variant="heading">{title}</AppText>
      {parts.map((part) => (
        <View key={part.id} style={{ gap: spacing[1] }}>
          <AppText variant="eyebrow">{part.label}</AppText>
          {part.lines.map((line, index) => (
            <AppText key={index} selectable>
              {line}
            </AppText>
          ))}
        </View>
      ))}
    </Card>
  );
}
