import type { MapWeather } from '@codexveil/domain';
import { useIsFocused } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  Line,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useEffectsLevel } from '@/lib/effects';

/** Luz de fundo de cada clima (as cores do site). */
const TINT: Record<Exclude<MapWeather, 'none'>, { color: string; opacity: number }> = {
  rain: { color: '#0b1424', opacity: 0.15 },
  storm: { color: '#0b1424', opacity: 0.28 },
  snow: { color: '#dfeaff', opacity: 0.1 },
  ash: { color: '#5a1e08', opacity: 0.18 },
  fog: { color: '#cfd6dc', opacity: 0.12 },
};
const FADE_MS = 2_500;

/**
 * Clima sobre a parte visível do mapa. Cada camada é um desenho parado que só desliza, na linha de
 * interface: não redesenha o mapa e não pega os toques. Com menos movimento pedido fica só a luz.
 */
export function WeatherLayer({
  weather,
  width,
  height,
}: {
  weather: MapWeather;
  width: number;
  height: number;
}) {
  const level = useEffectsLevel();
  const focused = useIsFocused();
  if (width < 1 || height < 1) return null;
  const still = level === 'off';
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.layer, { width, height }]}
    >
      <LayoutAnimationConfig skipEntering>
        {weather === 'none' ? null : (
          <Animated.View
            key={weather}
            {...(still
              ? {}
              : { entering: FadeIn.duration(FADE_MS), exiting: FadeOut.duration(FADE_MS) })}
            style={StyleSheet.absoluteFill}
          >
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: TINT[weather].color, opacity: TINT[weather].opacity },
              ]}
            />
            {still || !focused ? null : (
              <Motion weather={weather} width={width} height={height} full={level === 'full'} />
            )}
          </Animated.View>
        )}
      </LayoutAnimationConfig>
    </View>
  );
}

function Motion({
  weather,
  width,
  height,
  full,
}: {
  weather: Exclude<MapWeather, 'none'>;
  width: number;
  height: number;
  full: boolean;
}) {
  if (weather === 'rain' || weather === 'storm') {
    const heavy = weather === 'storm';
    return (
      <>
        {/* O passo é múltiplo do ladrilho: a volta ao começo não aparece. */}
        <Drift width={width} height={height} dx={-48} dy={192} duration={heavy ? 700 : 1_200}>
          <Pattern id="ladrilho" width={48} height={96} patternUnits="userSpaceOnUse">
            <Line x1={14} y1={2} x2={8} y2={26} stroke="#bcd6ff" strokeWidth={1.4} opacity={0.6} />
            <Line
              x1={38}
              y1={50}
              x2={33}
              y2={70}
              stroke="#bcd6ff"
              strokeWidth={1.2}
              opacity={0.5}
            />
          </Pattern>
        </Drift>
        {heavy && full ? <Lightning /> : null}
      </>
    );
  }
  if (weather === 'snow' || weather === 'ash') {
    const color = weather === 'snow' ? '#ffffff' : '#3a3330';
    return (
      <>
        {full ? (
          <Flakes width={width} height={height} size={80} r={1.8} color={color} ms={28_000} />
        ) : null}
        <Flakes width={width} height={height} size={108} r={3.2} color={color} ms={18_000} />
      </>
    );
  }
  return (full ? [0, 1, 2] : [0, 1]).map((index) => (
    <FogBank key={index} index={index} width={width} height={height} />
  ));
}

function Flakes({
  width,
  height,
  size,
  r,
  color,
  ms,
}: {
  width: number;
  height: number;
  size: number;
  r: number;
  color: string;
  ms: number;
}) {
  return (
    <Drift width={width} height={height} dx={size} dy={size * 2} duration={ms}>
      <Pattern id="ladrilho" width={size} height={size} patternUnits="userSpaceOnUse">
        <Circle cx={size * 0.2} cy={size * 0.3} r={r} fill={color} opacity={0.8} />
        <Circle cx={size * 0.7} cy={size * 0.8} r={r * 0.8} fill={color} opacity={0.6} />
        <Circle cx={size * 0.55} cy={size * 0.15} r={r * 0.6} fill={color} opacity={0.7} />
      </Pattern>
    </Drift>
  );
}

/** Padrão `#ladrilho` repetido na área, deslizando (dx, dy) sem parar. */
function Drift({
  width,
  height,
  dx,
  dy,
  duration,
  children,
}: {
  width: number;
  height: number;
  dx: number;
  dy: number;
  duration: number;
  children: ReactNode;
}) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = 0;
    progress.value = withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1);
    return () => cancelAnimation(progress);
  }, [progress, duration]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * dx }, { translateY: progress.value * dy }],
  }));
  const w = width + Math.abs(dx);
  const h = height + dy;
  return (
    <Animated.View style={[{ position: 'absolute', left: Math.min(0, -dx), top: -dy }, style]}>
      <Svg width={w} height={h}>
        <Defs>{children}</Defs>
        <Rect width={w} height={h} fill="url(#ladrilho)" />
      </Svg>
    </Animated.View>
  );
}

/** Clarão curto da tempestade, só no nível Todos os efeitos. */
function Lightning() {
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.value = withRepeat(
      withDelay(
        5_600,
        withSequence(
          withTiming(0.4, { duration: 80 }),
          withTiming(0, { duration: 200 }),
          withTiming(0, { duration: 1_100 }),
        ),
      ),
      -1,
    );
    return () => cancelAnimation(opacity);
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[StyleSheet.absoluteFill, styles.flash, style]} />;
}

/** Banco de neblina largo que vai e volta devagar. */
function FogBank({ index, width, height }: { index: number; width: number; height: number }) {
  const shift = useSharedValue(-1);
  useEffect(() => {
    shift.value = withRepeat(
      withTiming(1, { duration: 13_000 + index * 4_500, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    return () => cancelAnimation(shift);
  }, [shift, index]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: shift.value * width * 0.15 }],
  }));
  const w = width * 1.1;
  const h = height * 0.45;
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: width * (0.3 * index - 0.35), top: height * 0.27 * index },
        style,
      ]}
    >
      <Svg width={w} height={h}>
        <Defs>
          <RadialGradient id="neblina" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#e6ebef" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#e6ebef" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="url(#neblina)" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  flash: { backgroundColor: '#e8f0ff' },
});
