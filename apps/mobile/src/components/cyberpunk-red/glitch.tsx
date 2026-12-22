import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Animated, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useEffectsLevel } from '@/lib/effects';
import { neon } from './neon';

/** Intervalo entre falhas e deslocamento por faixa (1 a 6); a faixa 0 não falha. */
const BANDS = [null, [7000, 2], [3600, 4], [2800, 6], [2200, 9], [1500, 12], [900, 18]] as const;
const configOf = (band: number) => BANDS[Math.max(0, Math.min(6, band))] ?? null;

/** Faixa de Humanidade da ficha aberta: os títulos das abas falham junto (o texto corrido não). */
export const CpBandContext = createContext(0);

/** Tremida em laço: devolve deslocamento e opacidade, parados quando não há falha. */
function useGlitch(band: number, scale = 1) {
  const level = useEffectsLevel();
  const [shift] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));
  const config = configOf(band);
  const moving = level === 'full' && config !== null;
  useEffect(() => {
    if (!moving || !config) return;
    const [every, base] = config;
    const distance = Math.max(1, base * scale);
    // Faixas 2+ tremem duas vezes; 4 em diante também piscam (a opacidade nunca cai abaixo de 0,7).
    const jolt = (size: number) => [
      Animated.timing(shift, { toValue: size, duration: 50, useNativeDriver: true }),
      Animated.timing(shift, { toValue: -size, duration: 60, useNativeDriver: true }),
      Animated.timing(shift, { toValue: 0, duration: 40, useNativeDriver: true }),
    ];
    const heavy = band >= 4;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(every),
        ...(heavy
          ? [Animated.timing(fade, { toValue: 0.7, duration: 40, useNativeDriver: true })]
          : []),
        ...jolt(distance),
        ...(band >= 2 ? jolt(Math.ceil(distance / 2)) : []),
        ...(heavy
          ? [Animated.timing(fade, { toValue: 1, duration: 60, useNativeDriver: true })]
          : []),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      shift.setValue(0);
      fade.setValue(1);
    };
  }, [moving, config, shift, fade, band, scale]);
  return { level, shift, fade, moving };
}

/** Título de card: falha a partir da faixa 2, com metade da força do boneco. */
export function GlitchTitle({ children }: { children: ReactNode }) {
  const band = useContext(CpBandContext);
  const { shift, fade, moving } = useGlitch(band >= 2 ? band : 0, 0.5);
  return (
    <Animated.View
      style={moving ? { transform: [{ translateX: shift }], opacity: fade } : undefined}
    >
      {children}
    </Animated.View>
  );
}

const GHOSTS = [
  { tint: neon.red, side: 1 },
  { tint: neon.cyan, side: -1 },
] as const;
const GHOST_OPACITY = [0, 0.12, 0.2, 0.3, 0.45, 0.6, 0.8] as const;

/** Fatias do corpo nas faixas 5 e 6: topo e altura (%), e quanto cada uma sai do lugar. */
const SLICES = [
  [0, 14, -0.7],
  [14, 11, 1.4],
  [25, 17, -0.3],
  [42, 9, -1.7],
  [51, 16, 0.8],
  [67, 12, -1.1],
  [79, 21, 0.5],
] as const;

/**
 * O corpo do mapa de cromo: a cópia vermelha e a ciano se separam da imagem conforme a mente piora.
 * Nas faixas 5 e 6 o corpo fica em fatias fora do lugar e não volta mais ao normal.
 * Efeitos "Leves": as cópias ficam paradas, deslocadas. "Desligados": só o corpo.
 */
export function GlitchDoll({ source, band }: { source: ImageSourcePropType; band: number }) {
  const { level, shift, moving } = useGlitch(band, 2);
  const config = configOf(band);
  const body = (
    <Image
      source={source}
      accessibilityIgnoresInvertColors
      accessible={false}
      resizeMode="contain"
      style={{ width: '100%', height: '100%' }}
    />
  );
  if (!config || level === 'off') return body;
  return (
    <>
      {band >= 5 ? (
        SLICES.map(([top, height, side]) => (
          <Animated.View
            key={top}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: `${top}%`,
              height: `${height}%`,
              overflow: 'hidden',
              transform: [
                {
                  translateX: Animated.add(
                    Animated.multiply(shift, side),
                    config[1] * side * (band === 6 ? 1.2 : 0.6),
                  ),
                },
                { skewX: band === 6 ? `${side * 8}deg` : '0deg' },
              ],
            }}
          >
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: `${(-100 * top) / height}%`,
                height: `${10_000 / height}%`,
              }}
            >
              {body}
            </View>
          </Animated.View>
        ))
      ) : (
        <Animated.View style={moving ? { transform: [{ translateX: shift }] } : undefined}>
          {body}
        </Animated.View>
      )}
      {GHOSTS.map(({ tint, side }) => (
        <Animated.View
          key={tint}
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: GHOST_OPACITY[Math.min(6, band)],
              mixBlendMode: 'screen',
              transform: [
                { translateX: Animated.add(Animated.multiply(shift, -side), config[1] * side) },
              ],
            },
          ]}
        >
          {body}
          {/* Tinta por cima em multiplicação: o fundo preto continua preto e some no `screen`. */}
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: tint, mixBlendMode: 'multiply' }]}
          />
        </Animated.View>
      ))}
    </>
  );
}
