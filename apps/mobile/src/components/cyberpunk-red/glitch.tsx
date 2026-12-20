import { useEffect, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import { useEffectsLevel } from '@/lib/effects';
import { neon } from './ui';

/** Intervalo entre falhas e deslocamento por faixa (1 a 5); a faixa 0 não falha. */
const BANDS = [null, [9000, 1], [7000, 2], [5000, 2], [3500, 3], [2200, 4]] as const;

/**
 * Falha visual do card fixo da ficha conforme a frase de Humanidade piora (igual ao site, 2026-12-20).
 * Efeitos "Todos": tremidas rápidas de tempos em tempos. "Leves": só a trama fixa das faixas altas,
 * sem movimento. "Desligados" ou reduzir movimento do Android: nada.
 */
export function GlitchFrame({ band, children }: { band: number; children: ReactNode }) {
  const level = useEffectsLevel();
  const [shift] = useState(() => new Animated.Value(0));
  const config = BANDS[Math.max(0, Math.min(5, band))] ?? null;
  const moving = level === 'full' && config !== null;

  useEffect(() => {
    if (!moving || !config) return;
    const [every, distance] = config;
    const burst = Animated.sequence([
      Animated.delay(every),
      Animated.timing(shift, { toValue: distance, duration: 50, useNativeDriver: true }),
      Animated.timing(shift, { toValue: -distance, duration: 60, useNativeDriver: true }),
      Animated.timing(shift, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]);
    const loop = Animated.loop(burst);
    loop.start();
    return () => {
      loop.stop();
      shift.setValue(0);
    };
  }, [moving, config, shift]);

  const scan = level !== 'off' && band >= 3;
  return (
    <Animated.View style={moving ? { transform: [{ translateX: shift }] } : undefined}>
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
            borderWidth: 1,
            borderColor: band >= 5 ? neon.red : neon.cyan,
            opacity: band >= 5 ? 0.6 : 0.35,
          }}
        />
      ) : null}
    </Animated.View>
  );
}
