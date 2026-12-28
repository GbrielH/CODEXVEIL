import type { NaturalCheck } from '@codexveil/domain';
import { useId } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { AppText } from '@/components/ui/primitives';
import { useEffectsLevel } from '@/lib/effects';
import { fonts, palette } from '@/lib/theme';

type Kind = NaturalCheck['kind'];

/** Dourado no crítico e brasa na falha, como no site. */
export const critColor = (kind: Kind) =>
  kind === 'critical' ? palette.amber[300] : palette.ember[300];

/**
 * "Crítico!" ou "Falha crítica" em letra grande. O tamanho sai da tela: "Falha crítica" inteira cabe
 * numa linha em 320 px e a palavra não toma a altura do celular deitado.
 */
export function CritText({ kind }: { kind: Kind }) {
  const { width, height } = useWindowDimensions();
  const level = useEffectsLevel();
  const size = Math.round(Math.max(28, Math.min(64, width * 0.098, height * 0.12)));
  return (
    <Animated.View {...(level === 'off' ? {} : { entering: ZoomIn.springify().damping(9) })}>
      <AppText
        numberOfLines={1}
        maxFontSizeMultiplier={1}
        style={{
          fontFamily: fonts.displayBold,
          fontSize: size,
          lineHeight: Math.round(size * 1.3),
          textAlign: 'center',
          color: critColor(kind),
        }}
      >
        {kind === 'critical' ? 'Crítico!' : 'Falha crítica'}
      </AppText>
    </Animated.View>
  );
}

/** Clarão atrás do crítico, só com todos os efeitos ligados. Não recebe toques. */
export function CritGlow({ kind }: { kind: Kind }) {
  const level = useEffectsLevel();
  const id = `clarao-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (level !== 'full') return null;
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(400)}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="60%">
            <Stop offset="0" stopColor={critColor(kind)} stopOpacity="0.4" />
            <Stop offset="1" stopColor={critColor(kind)} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}
