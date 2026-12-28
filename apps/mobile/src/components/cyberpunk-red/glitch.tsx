import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  Image,
  Platform,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';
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
/** Por faixa: força e distância das cópias coloridas em repouso, só uma franja na borda do corpo. */
const GHOST_OPACITY = [0, 0.12, 0.16, 0.2, 0.24, 0.28, 0.32] as const;
const GHOST_OFFSET = [0, 1, 1, 1.5, 1.5, 2, 2] as const;
/** Abaixo do Android 10 não há `mixBlendMode`: a tinta viraria um retângulo sólido sobre o corpo. */
const CAN_BLEND = Platform.OS !== 'android' || Platform.Version >= 29;

/**
 * O corpo do mapa de cromo. Em repouso ele fica sempre inteiro e no lugar, para as linhas das
 * regiões apontarem certo; a faixa de Humanidade só engrossa a franja vermelha e ciano e, com os
 * efeitos completos, faz o corpo tremer por um instante. "Leves": só a franja. "Desligados": só o
 * corpo.
 */
export function GlitchDoll({ source, band }: { source: ImageSourcePropType; band: number }) {
  const { level, shift, moving } = useGlitch(band, 0.6);
  const strength = configOf(band) ? Math.min(6, band) : 0;
  const body = (
    <Image
      source={source}
      accessibilityIgnoresInvertColors
      accessible={false}
      resizeMode="contain"
      style={{ width: '100%', height: '100%' }}
    />
  );
  if (!strength || level === 'off') return body;
  return (
    <>
      <Animated.View
        style={[
          // Sem tamanho próprio, a imagem em porcentagem ficava com altura zero e o corpo sumia.
          { width: '100%', height: '100%' },
          moving ? { transform: [{ translateX: shift }] } : undefined,
        ]}
      >
        {body}
      </Animated.View>
      {CAN_BLEND
        ? GHOSTS.map(({ tint, side }) => (
            <Animated.View
              key={tint}
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: GHOST_OPACITY[strength],
                  mixBlendMode: 'screen',
                  transform: [
                    {
                      translateX: Animated.add(
                        Animated.multiply(shift, -side),
                        (GHOST_OFFSET[strength] ?? 0) * side,
                      ),
                    },
                  ],
                },
              ]}
            >
              {body}
              {/* Tinta por cima em multiplicação: o fundo preto continua preto e some no `screen`. */}
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: tint, mixBlendMode: 'multiply' },
                ]}
              />
            </Animated.View>
          ))
        : null}
    </>
  );
}
