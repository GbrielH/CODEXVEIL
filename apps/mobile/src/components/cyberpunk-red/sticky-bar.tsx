import { CP_STATS, cpStatLabels, type CpStat } from '@codexveil/rpg-systems/cyberpunk-red';
import { Pressable, ScrollView, View } from 'react-native';
import { AppText } from '@/components/ui/primitives';
import { fonts, spacing } from '@/lib/theme';
import { GlitchFrame } from './glitch';
import type { CpCheckEntry } from './play-tab';
import { neon, type CpMobileApi } from './ui';

export interface CpBarStat {
  label: string;
  value: string;
  alert?: boolean;
}

/**
 * O card da ficha preso no topo: entra quando o card grande sai da tela, com os mesmos números, os
 * STATs (que continuam rolando dado) e a última rolagem. As faixas correm para o lado em tela
 * estreita, para a barra nunca passar de quatro linhas baixas.
 */
export function StickySheetBar({
  api,
  stats,
  feeling,
  band,
  checks,
  onRoll,
  onHeight,
  visible,
}: {
  api: CpMobileApi;
  stats: readonly CpBarStat[];
  feeling: { label: string; text: string; alert: boolean };
  band: number;
  checks: readonly CpCheckEntry[];
  onRoll: (stat: CpStat) => void;
  onHeight: (height: number) => void;
  visible: boolean;
}) {
  const last = checks[0];
  return (
    <View
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        opacity: visible ? 1 : 0,
        backgroundColor: neon.card,
        elevation: visible ? 8 : 0,
      }}
    >
      <GlitchFrame band={band}>
        <View
          style={{
            gap: spacing[1],
            paddingVertical: spacing[2],
            borderBottomWidth: 1,
            borderBottomColor: neon.line,
            backgroundColor: neon.card,
          }}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing[3], paddingHorizontal: spacing[4] }}
          >
            {stats.map((item) => (
              <AppText key={item.label} variant="small">
                {item.label}{' '}
                <AppText
                  style={{
                    fontFamily: fonts.sansSemiBold,
                    color: item.alert ? neon.red : undefined,
                  }}
                >
                  {item.value}
                </AppText>
              </AppText>
            ))}
          </ScrollView>
          <AppText variant="small" numberOfLines={1} style={{ paddingHorizontal: spacing[4] }}>
            {feeling.label}:{' '}
            <AppText variant="small" style={{ color: feeling.alert ? neon.red : undefined }}>
              {feeling.text}
            </AppText>
          </AppText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: spacing[1], paddingHorizontal: spacing[4] }}
          >
            {CP_STATS.map((stat) => (
              <Pressable
                key={stat}
                disabled={!api.canPlay || api.busy}
                onPress={() => onRoll(stat)}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={`Rolar ${cpStatLabels[stat].name}: ${api.derived.stats[stat]}`}
                style={{
                  minHeight: 36,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing[1],
                  paddingHorizontal: spacing[2],
                  borderWidth: 1,
                  borderColor: neon.line,
                  borderRadius: 6,
                  backgroundColor: neon.sunken,
                }}
              >
                <AppText variant="small">{cpStatLabels[stat].name}</AppText>
                <AppText style={{ fontFamily: fonts.sansSemiBold }}>
                  {api.derived.stats[stat]}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
          {last ? (
            <AppText variant="small" numberOfLines={1} style={{ paddingHorizontal: spacing[4] }}>
              Última rolagem:{' '}
              <AppText variant="small" style={{ color: neon.cyan, fontFamily: fonts.sansSemiBold }}>
                {last.check.label} {last.check.total}
              </AppText>
              {last.check.success === null ? '' : last.check.success ? ' · passou' : ' · falhou'}
              {last.check.critical
                ? last.check.critical === 'sucesso'
                  ? ' · crítico'
                  : ' · falha crítica'
                : ''}
            </AppText>
          ) : null}
        </View>
      </GlitchFrame>
    </View>
  );
}
