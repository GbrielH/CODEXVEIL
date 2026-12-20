import { useEffect, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import { useEffectsLevel } from '@/lib/effects';
import { neon } from './ui';

/** Intervalo entre falhas e deslocamento por faixa (1 a 5); a faixa 0 não falha. */
const BANDS = [null, [7000, 2], [3600, 4], [2800, 6], [2200, 8], [1500, 11]] as const;

/**
 * Falha visual do card fixo da ficha conforme a frase de Humanidade piora (igual ao site, 2026-12-20).
 * Efeitos "Todos": tremidas rápidas de tempos em tempos. "Leves": só a trama fixa das faixas altas,
 * sem movimento. "Desligados" ou reduzir movimento do Android: nada.
 */
export function GlitchFrame({ band, children }: { band: number; children: ReactNode }) {
  const level = useEffectsLevel();
  const [shift] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));
  const config = BANDS[Math.max(0, Math.min(5, band))] ?? null;
  const moving = level === 'full' && config !== null;

  useEffect(() => {
    if (!moving || !config) return;
    const [every, distance] = config;
    // Faixas 2+ tremem duas vezes; 4 e 5 também piscam (a opacidade nunca cai abaixo de 0,7).
    const jolt = (size: number) => [
      Animated.timing(shift, { toValue: size, duration: 50, useNativeDriver: true }),
      Animated.timing(shift, { toValue: -size, duration: 60, useNativeDriver: true }),
      Animated.timing(shift, { toValue: 0, duration: 40, useNativeDriver: true }),
    ];
    const heavy = band >= 4;
    const burst = Animated.sequence([
      Animated.delay(every),
      ...(heavy
        ? [Animated.timing(fade, { toValue: 0.7, duration: 40, useNativeDriver: true })]
        : []),
      ...jolt(distance),
      ...(band >= 2 ? jolt(Math.ceil(distance / 2)) : []),
      ...(heavy
        ? [Animated.timing(fade, { toValue: 1, duration: 60, useNativeDriver: true })]
        : []),
    ]);
    const loop = Animated.loop(burst);
    loop.start();
    return () => {
      loop.stop();
      shift.setValue(0);
      fade.setValue(1);
    };
  }, [moving, config, shift, fade, band]);

  const scan = level !== 'off' && band >= 2;
  return (
    <Animated.View
      style={moving ? { transform: [{ translateX: shift }], opacity: fade } : undefined}
    >
      {children}
      {scan ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: 12,
            borderWidth: band >= 4 ? 2 : 1,
            borderColor: band >= 4 ? neon.red : neon.cyan,
            opacity: band >= 4 ? 0.7 : 0.35,
          }}
        />
      ) : null}
    </Animated.View>
  );
}
