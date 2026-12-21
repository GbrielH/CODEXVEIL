import type { SpeechColor } from '@codexveil/domain';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppText } from '@/components/ui/primitives';
import { fonts, palette } from '@/lib/theme';

/** Fundo do balão (as mesmas cores do site). */
const FILL: Record<SpeechColor, string> = {
  amber: palette.amber[300],
  violet: palette.arcane[300],
  sky: palette.silver[100],
  emerald: palette.verdigris[300],
  rose: palette.wine[200],
  slate: palette.parchment[200],
};
const INK = palette.ink[900];

/** Balão de fala do roteiro e das revelações: cantos redondos, contorno e rabo para quem fala. */
export function SpeechBalloon({
  speaker,
  color,
  children,
}: {
  speaker: string;
  color: SpeechColor;
  children: ReactNode;
}) {
  return (
    <View style={{ marginBottom: 20 }}>
      <View
        style={{
          borderWidth: 2,
          borderColor: INK,
          borderRadius: 26,
          paddingHorizontal: 18,
          paddingVertical: 12,
          gap: 4,
          backgroundColor: FILL[color],
        }}
      >
        <AppText
          variant="small"
          style={{ color: INK, fontFamily: fonts.sansSemiBold, textTransform: 'uppercase' }}
        >
          {speaker}
        </AppText>
        <AppText variant="serif" style={{ color: INK }}>
          {children}
        </AppText>
      </View>
      <Svg
        width={40}
        height={24}
        viewBox="0 0 40 24"
        style={{ position: 'absolute', left: 32, bottom: -22 }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Path d="M4 0 L2 22 L30 0 Z" fill={FILL[color]} />
        <Path d="M4 1 L2 22 L30 1" fill="none" stroke={INK} strokeWidth={2} />
      </Svg>
    </View>
  );
}
