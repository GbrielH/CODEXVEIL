import { findCampaignAura, type CampaignAuraId } from '@codexveil/ui';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useEffectsLevel } from '@/lib/effects';

/** Como as partículas de cada aura se mexem (as mesmas ideias do CSS do site). */
const MOTION: Record<CampaignAuraId, 'rise' | 'drift' | 'pulse' | 'slice'> = {
  dragao: 'rise',
  vela: 'rise',
  tempestade: 'drift',
  poeira: 'drift',
  mutacao: 'pulse',
  anomalia: 'pulse',
  glitch: 'slice',
};
const COUNT = 6;

/**
 * Aura animada do cartão da campanha, escolhida pelo mestre no site. "Leves" mostra só a cor
 * parada; "Desligados" ou reduzir movimento do Android, também.
 */
export function CampaignAura({ aura }: { aura: string | null }) {
  const chosen = findCampaignAura(aura);
  const moving = useEffectsLevel() === 'full';
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!chosen || !moving) return;
    const loop = Animated.loop(
      Animated.timing(clock, {
        toValue: 1,
        duration: 6000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
      clock.setValue(0);
    };
  }, [chosen, moving, clock]);
  if (!chosen) return null;
  const [main, second] = chosen.colors;
  const kind = MOTION[chosen.id];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            borderWidth: 2,
            borderColor: main,
            borderRadius: 16,
            // Sinal corrompido: só um contorno discreto, para a capa ficar à mostra.
            opacity:
              kind === 'slice'
                ? 0.3
                : moving
                  ? clock.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.45, 0.95, 0.45] })
                  : 0.6,
          },
        ]}
      />
      {moving
        ? Array.from({ length: COUNT }, (_, index) => {
            // Cada partícula percorre o mesmo ciclo em outro ponto, sem ninguém parar junto.
            const start = index / COUNT;
            const phase = Animated.modulo(Animated.add(clock, start), 1);
            const fade = phase.interpolate({
              inputRange: [0, 0.15, 0.7, 1],
              outputRange: [0, 0.85, 0.5, 0],
            });
            if (kind === 'rise')
              return (
                <Animated.View
                  key={index}
                  style={{
                    position: 'absolute',
                    bottom: -6,
                    left: `${8 + index * 15}%`,
                    width: 5,
                    height: chosen.id === 'vela' ? 12 : 5,
                    borderRadius: 4,
                    backgroundColor: index % 2 ? main : second,
                    opacity: fade,
                    transform: [
                      {
                        translateY: phase.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -170],
                        }),
                      },
                    ],
                  }}
                />
              );
            if (kind === 'drift')
              return (
                <Animated.View
                  key={index}
                  style={{
                    position: 'absolute',
                    top: `${6 + index * 14}%`,
                    left: -160,
                    width: 150,
                    height: chosen.id === 'poeira' ? 2 : 14,
                    borderRadius: 8,
                    backgroundColor: index % 2 ? second : main,
                    opacity: Animated.multiply(fade, chosen.id === 'poeira' ? 0.8 : 0.25),
                    transform: [
                      {
                        translateX: phase.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 620],
                        }),
                      },
                    ],
                  }}
                />
              );
            if (kind === 'pulse')
              return (
                <Animated.View
                  key={index}
                  style={{
                    position: 'absolute',
                    top: chosen.id === 'anomalia' ? '35%' : `${(index % 3) * 34}%`,
                    left: chosen.id === 'anomalia' ? '42%' : index < 3 ? -24 : '86%',
                    width: 60,
                    height: 60,
                    borderRadius: chosen.id === 'anomalia' ? 4 : 30,
                    borderWidth: chosen.id === 'anomalia' ? 1.5 : 0,
                    borderColor: index % 2 ? second : main,
                    backgroundColor: chosen.id === 'anomalia' ? undefined : main,
                    opacity: Animated.multiply(fade, chosen.id === 'anomalia' ? 0.8 : 0.35),
                    transform: [
                      { rotate: '45deg' },
                      {
                        scale: phase.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.2, chosen.id === 'anomalia' ? 5 : 1.4],
                        }),
                      },
                    ],
                  }}
                />
              );
            if (index > 2) return null;
            return (
              <Animated.View
                key={index}
                style={{
                  position: 'absolute',
                  top: `${12 + index * 28}%`,
                  left: `${10 + index * 32}%`,
                  width: 14 + index * 5,
                  height: 2,
                  backgroundColor: index % 2 ? second : main,
                  // Falha curta e leve: aparece só num pedacinho do ciclo.
                  opacity: phase.interpolate({
                    inputRange: [0, 0.9, 0.91, 0.94, 0.95, 1],
                    outputRange: [0, 0, 0.5, 0.25, 0, 0],
                  }),
                  transform: [
                    {
                      translateX: phase.interpolate({
                        inputRange: [0, 0.9, 0.93, 1],
                        outputRange: [0, 0, 5, 0],
                      }),
                    },
                  ],
                }}
              />
            );
          })
        : null}
    </View>
  );
}
