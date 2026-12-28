import { AURA_ART, campaignAuraFor, type CampaignAuraId } from '@codexveil/ui';
import { useEffect, useId, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  useWindowDimensions,
  View,
  type DimensionValue,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, Ellipse, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useEffectsLevel } from '@/lib/effects';

/** Uma volta do relógio; cada peça repete um número inteiro de vezes nela, então nada salta. */
const CYCLE_MS = 48_000;
/** Instante congelado em "Leves" e "Desligados": o que melhor mostra o desenho de cada uma. */
const STILL: Record<CampaignAuraId, number> = {
  dragao: 0.06,
  tempestade: 0.103,
  mutacao: 0.13,
  anomalia: 0,
  vela: 0.07,
  poeira: 0.08,
  glitch: 0.0525,
};

type Moving = Animated.AnimatedInterpolation<number>;
type Phase = (repeats: number, offset?: number) => Moving;
interface PieceProps {
  phase: Phase;
  main: string;
  second: string;
  width: number;
  coverUrl?: string | null;
}

const times = (count: number) => Array.from({ length: count }, (_, index) => index);
const percent = (value: number): DimensionValue => `${value}%`;
/** Interpolação por pontos `[instante, valor]`; o valor pode ser número ou ângulo ("90deg"). */
function keys<T extends number | string>(value: Moving, points: readonly (readonly [number, T])[]) {
  return value.interpolate({
    inputRange: points.map(([at]) => at),
    outputRange: points.map(([, output]) => output) as number[] | string[],
  }) as Animated.AnimatedInterpolation<T>;
}
/** Valores em degraus (sem transição), para a falha do sinal. */
function steps(value: Moving, points: readonly (readonly [number, number])[]) {
  return keys(
    value,
    points.flatMap(([at, output], index) => {
      const next = points[index + 1];
      return next
        ? [[at, output] as const, [next[0] - 0.0001, output] as const]
        : [[at, output] as const, [1, output] as const];
    }),
  );
}
const turn = (value: Moving, degrees: number) =>
  keys(value, [
    [0, '0deg'],
    [1, `${degrees}deg`],
  ]);
const glow = (value: Moving) =>
  keys(value, [
    [0, 0.4],
    [0.45, 1],
    [0.6, 1],
    [1, 0.4],
  ]);

/** Traço com contorno escuro por baixo, para aparecer em capa clara e em capa escura. */
function Art({
  d,
  box,
  color,
  stroke,
  under = '#00000088',
  underWidth = stroke * 2.8,
  fill = 'none',
}: {
  d: string;
  box: string;
  color: string;
  stroke: number;
  under?: string;
  underWidth?: number;
  fill?: string;
}) {
  const line = { d, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width="100%" height="100%" viewBox={box}>
      <Path {...line} fill="none" stroke={under} strokeWidth={underWidth} />
      <Path {...line} fill={fill} stroke={color} strokeWidth={stroke} />
    </Svg>
  );
}

function Dot({ color, style, size = 5 }: { color: string; size?: number; style: object }) {
  return (
    <Animated.View
      style={[
        styles.piece,
        { width: size, height: size, borderRadius: size, backgroundColor: color },
        style,
      ]}
    />
  );
}

/** Pontos de luz que sobem do pé (brasas e esporos). */
function Rising({ phase, color, count }: { phase: Phase; color: string; count: number }) {
  return times(count).map((n) => {
    const value = phase(8 + (n % 3), n / count);
    return (
      <Dot
        key={n}
        color={color}
        style={{
          bottom: 0,
          left: percent(9 + (n * 88) / count),
          opacity: keys(value, [
            [0, 0],
            [0.15, 0.9],
            [0.7, 0.6],
            [1, 0],
          ]),
          transform: [
            {
              translateX: keys(value, [
                [0, 0],
                [0.5, 14],
                [1, -6],
              ]),
            },
            {
              translateY: keys(value, [
                [0, 0],
                [1, -170],
              ]),
            },
          ],
        }}
      />
    );
  });
}

function Runes({ phase, main, second }: PieceProps) {
  const pale = '#CFE1FF';
  return (
    <>
      <View style={[styles.piece, styles.circle]}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: glow(phase(7)) }]}>
          <Art box="0 0 200 200" d={AURA_ART.runeRing} color={main} stroke={1.7} />
        </Animated.View>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { opacity: glow(phase(7, 0.35)), transform: [{ rotate: turn(phase(1), -360) }] },
          ]}
        >
          <Art box="0 0 200 200" d={AURA_ART.runeStar} color={main} stroke={1.7} />
        </Animated.View>
        <Animated.View
          style={[StyleSheet.absoluteFill, { transform: [{ rotate: turn(phase(1), 360) }] }]}
        >
          {AURA_ART.runes.map((d, n) => (
            <View
              key={d}
              style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${n * 45}deg` }] }]}
            >
              <Animated.View style={[styles.orbitRune, { opacity: glow(phase(7, 1 - n * 0.07)) }]}>
                <Art box="0 0 24 24" d={d} color={pale} stroke={2.4} />
              </Animated.View>
            </View>
          ))}
        </Animated.View>
      </View>
      {times(4).map((n) => {
        const value = phase(6, n / 4);
        return (
          <Animated.View
            key={n}
            style={[
              styles.piece,
              {
                top: percent(18 + ((n * 37) % 45)),
                left: percent(5 + n * 11),
                width: 22,
                height: 22,
                opacity: keys(value, [
                  [0, 0.1],
                  [0.25, 0.95],
                  [0.6, 0.95],
                  [1, 0.1],
                ]),
                transform: [
                  {
                    translateY: keys(value, [
                      [0, 6],
                      [1, -6],
                    ]),
                  },
                ],
              },
            ]}
          >
            <Art
              box="0 0 24 24"
              d={AURA_ART.runes[(n * 3 + 1) % 8] ?? ''}
              color={main}
              stroke={1.8}
            />
          </Animated.View>
        );
      })}
      <Rising phase={phase} color={second} count={3} />
    </>
  );
}

const CLOUDS = [
  [8, 24, 17, 30],
  [27, 30, 14, 36],
  [45, 20, 19, 30],
  [61, 32, 13, 38],
  [77, 22, 20, 32],
  [95, 30, 14, 34],
] as const;

function Storm({ phase, main, second }: PieceProps) {
  const id = `nuvem-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const sway = (repeats: number, distance: number) =>
    keys(phase(repeats), [
      [0, -distance],
      [0.5, distance],
      [1, -distance],
    ]);
  // Um raio a cada 4 s: acende, enfraquece, reacende e some devagar.
  const strike = (value: Moving, strength: number) =>
    keys(value, [
      [0, 0],
      [0.6, 0],
      [0.62, strength],
      [0.67, strength * 0.35],
      [0.72, strength],
      [0.9, 0],
      [1, 0],
    ]);
  return (
    <>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: '#EBD9FF', opacity: strike(phase(12, 0.2), 0.16) },
        ]}
      />
      {AURA_ART.bolts.map((d, n) => (
        <Animated.View
          key={d}
          style={[
            styles.piece,
            {
              top: '12%',
              left: n ? '34%' : '64%',
              height: n ? '60%' : '74%',
              aspectRatio: 0.5,
              opacity: strike(phase(6, 0.1 + n * 0.5), 1),
            },
          ]}
        >
          <Art
            box="0 0 100 200"
            d={d}
            color="#FBF3FF"
            stroke={2.6}
            under={`${main}AA`}
            underWidth={10}
          />
        </Animated.View>
      ))}
      {[0, 1].map((layer) => (
        <Animated.View
          key={layer}
          style={[
            styles.piece,
            {
              top: layer ? '-14%' : '-8%',
              left: '-14%',
              width: '128%',
              height: layer ? '62%' : '80%',
              opacity: layer ? 0.85 : 0.5,
              transform: [{ translateX: sway(layer ? 3 : 2, layer ? 22 : -30) }],
            },
          ]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            <Defs>
              <RadialGradient id={`${id}-${layer}`} cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0.25" stopColor={layer ? '#86222F' : '#C23246'} stopOpacity="0.95" />
                <Stop offset="1" stopColor={layer ? '#86222F' : '#C23246'} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            {CLOUDS.map(([cx, cy, rx, ry]) => (
              <Ellipse
                key={cx}
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry * 1.3}
                fill={`url(#${id}-${layer})`}
              />
            ))}
          </Svg>
        </Animated.View>
      ))}
      {times(6).map((n) => (
        <Animated.View
          key={n}
          style={[
            styles.piece,
            {
              top: -50,
              left: percent(12 + n * 16),
              width: 1.5,
              height: 38,
              borderRadius: 1,
              backgroundColor: n % 2 ? second : '#F2A3AE',
              opacity: 0.55,
              transform: [
                { rotate: '16deg' },
                {
                  translateY: keys(phase(30 + (n % 3) * 6, (n * 0.37) % 1), [
                    [0, 0],
                    [1, 320],
                  ]),
                },
              ],
            },
          ]}
        />
      ))}
    </>
  );
}

function Mutation({ phase, main, second }: PieceProps) {
  const grow = (offset: number) =>
    keys(phase(3, offset), [
      [0, 0.72],
      [0.5, 1.04],
      [1, 0.72],
    ]);
  return (
    <>
      {[true, false].map((right) => (
        <Animated.View
          key={String(right)}
          style={[
            styles.piece,
            {
              top: 0,
              [right ? 'right' : 'left']: 0,
              width: right ? '56%' : '34%',
              aspectRatio: 200 / 120,
              transformOrigin: right ? 'top right' : 'top left',
              transform: [{ scale: grow(right ? 0 : 0.4) }],
            },
          ]}
        >
          <View
            style={[
              StyleSheet.absoluteFill,
              { transform: right ? [{ rotate: '180deg' }] : [{ scaleY: -1 }] },
            ]}
          >
            <Art
              box="0 0 200 120"
              d={AURA_ART.tendrils}
              color={main}
              stroke={2.4}
              under="#0F4A3BAA"
              underWidth={7}
            />
            <View style={StyleSheet.absoluteFill}>
              <Art
                box="0 0 200 120"
                d={AURA_ART.tendrilBuds}
                color={main}
                stroke={1}
                fill="#B9EDB0"
              />
            </View>
          </View>
        </Animated.View>
      ))}
      {times(4).map((n) => {
        const size = 40 + (n % 3) * 14;
        const value = phase(8 - (n % 3), n * 0.27);
        return (
          <Animated.View
            key={n}
            style={[
              styles.piece,
              styles.cell,
              {
                top: percent(18 + ((n * 41) % 47)),
                left: percent(30 + n * 17),
                width: size,
                height: size,
                borderColor: main,
                backgroundColor: `${main}2E`,
                transform: [
                  {
                    rotate: keys(value, [
                      [0, '-10deg'],
                      [0.5, '16deg'],
                      [1, '-10deg'],
                    ]),
                  },
                  {
                    scaleX: keys(value, [
                      [0, 0.88],
                      [0.5, 1.16],
                      [1, 0.88],
                    ]),
                  },
                  {
                    scaleY: keys(value, [
                      [0, 1.1],
                      [0.5, 0.88],
                      [1, 1.1],
                    ]),
                  },
                ],
              },
            ]}
          >
            <View style={[styles.nucleus, { backgroundColor: second, borderColor: '#B9EDB0' }]} />
          </Animated.View>
        );
      })}
      <Rising phase={phase} color="#B9EDB0" count={5} />
    </>
  );
}

function Anomaly({ phase, main, second }: PieceProps) {
  return (
    <>
      <View style={[styles.piece, styles.rift]}>
        {times(3).map((n) => {
          const value = phase(8, 0.12 + n / 3);
          return (
            <Animated.View
              key={n}
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: keys(value, [
                    [0, 0],
                    [0.2, 0.8],
                    [1, 0],
                  ]),
                  transform: [
                    {
                      scale: keys(value, [
                        [0, 0.6],
                        [1, 3.6],
                      ]),
                    },
                    { rotate: turn(value, 14) },
                  ],
                },
              ]}
            >
              <Art
                box="0 0 100 100"
                d={AURA_ART.triangle}
                color={n === 1 ? second : main}
                stroke={0.9}
              />
            </Animated.View>
          );
        })}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { opacity: 0.8, transform: [{ rotate: turn(phase(2), 360) }, { scale: 0.84 }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 100 100">
            {AURA_ART.impossible.map((d, n) => (
              <Path
                key={d}
                d={d}
                fill={[main, second, '#FAF0B8'][n]}
                stroke="#000000A6"
                strokeWidth={1.2}
                strokeLinejoin="round"
              />
            ))}
          </Svg>
        </Animated.View>
      </View>
      {times(4).map((n) => {
        const value = phase(6 + (n % 3), n * 0.29);
        return (
          <Animated.View
            key={n}
            style={[
              styles.piece,
              {
                top: percent(18 + ((n * 43) % 50)),
                left: percent(5 + n * 12),
                width: 14 + (n % 3) * 6,
                aspectRatio: 1,
                opacity: keys(value, [
                  [0, 0.35],
                  [0.5, 0.9],
                  [1, 0.35],
                ]),
                transform: [{ rotate: turn(value, 360) }],
              },
            ]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 100 100">
              <Path d={AURA_ART.triangle} fill={n % 2 ? main : second} />
            </Svg>
          </Animated.View>
        );
      })}
    </>
  );
}

const SIGIL = 46;

function Candles({ phase, main }: PieceProps) {
  const id = `vela-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <RadialGradient id={`${id}-sombra`} cx="82%" cy="80%" rx="95%" ry="110%">
            <Stop offset="0.3" stopColor="#1B0F33" stopOpacity="0" />
            <Stop offset="1" stopColor="#1B0F33" stopOpacity="0.62" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id}-sombra)`} />
      </Svg>
      {AURA_ART.sigils.map((d, n) => {
        // Uma janela que abre da esquerda para a direita, como quem rabisca; depois apaga.
        const value = phase(5, n / 4);
        const open = keys(value, [
          [0, -SIGIL],
          [0.16, 0],
          [1, 0],
        ]);
        return (
          <Animated.View
            key={d}
            style={[
              styles.piece,
              {
                top: percent(17 + (n % 2) * 16),
                left: percent(4 + n * 15),
                width: SIGIL,
                height: SIGIL,
                overflow: 'hidden',
                opacity: keys(value, [
                  [0, 0.95],
                  [0.62, 0.95],
                  [0.85, 0],
                  [1, 0],
                ]),
                transform: [{ translateX: open }],
              },
            ]}
          >
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { transform: [{ translateX: Animated.multiply(open, -1) }] },
              ]}
            >
              <Art
                box="-2 -2 52 52"
                d={d}
                color="#C6B0F2"
                stroke={2.2}
                under="#3E2670AA"
                underWidth={7}
              />
            </Animated.View>
          </Animated.View>
        );
      })}
      <View style={[styles.piece, styles.candles]}>
        <Animated.View
          style={[
            styles.halo,
            {
              opacity: keys(phase(13), [
                [0, 0.75],
                [0.25, 0.5],
                [0.45, 0.9],
                [0.75, 0.6],
                [1, 0.75],
              ]),
            },
          ]}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id={`${id}-luz`} cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0" stopColor={main} stopOpacity="0.7" />
                <Stop offset="1" stopColor={main} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id}-luz)`} />
          </Svg>
        </Animated.View>
        {times(3).map((n) => {
          const value = phase(16 + n * 2, n * 0.3);
          return (
            <View
              key={n}
              style={[
                styles.piece,
                {
                  bottom: 0,
                  left: percent(n * 31),
                  height: percent(74 + n * 13),
                  aspectRatio: 0.5,
                },
              ]}
            >
              <Animated.View
                style={[
                  styles.flame,
                  {
                    transform: [
                      {
                        rotate: keys(value, [
                          [0, '0deg'],
                          [0.25, '5deg'],
                          [0.55, '-6deg'],
                          [1, '0deg'],
                        ]),
                      },
                      {
                        scaleY: keys(value, [
                          [0, 1],
                          [0.25, 1.14],
                          [0.55, 0.9],
                          [1, 1],
                        ]),
                      },
                    ],
                  },
                ]}
              >
                <Svg width="100%" height="100%" viewBox="0 0 20 30">
                  <Path d={AURA_ART.flame} fill={main} />
                  <Path d={AURA_ART.flameCore} fill="#FFF6DD" />
                </Svg>
              </Animated.View>
              <Svg width="100%" height="100%" viewBox="0 0 40 80">
                <Path d={AURA_ART.wick} stroke="#2A1A14" strokeWidth={2.5} />
                <Path d={AURA_ART.candle} fill="#E9D9B8" stroke="#1E0E0AB3" strokeWidth={1.5} />
              </Svg>
            </View>
          );
        })}
      </View>
    </>
  );
}

function Dust({ phase, main, second, width }: PieceProps) {
  const id = `sol-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const weed = phase(5, 0.1);
  const step = width / 100;
  return (
    <>
      <View style={[styles.piece, styles.sun]}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 200 200">
          <Defs>
            <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0.3" stopColor={main} stopOpacity="0.6" />
              <Stop offset="1" stopColor={second} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="200" height="200" fill={`url(#${id})`} />
          <Path d={AURA_ART.sunDisc} fill="#F8D7A6" opacity={0.48} />
        </Svg>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { opacity: 0.7, transform: [{ rotate: turn(phase(1), 360) }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 200 200">
            <Path d={AURA_ART.sunRays} fill={main} />
          </Svg>
        </Animated.View>
      </View>
      <View style={[styles.piece, styles.dunes]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 60" preserveAspectRatio="none">
          <Path d={AURA_ART.dunes} fill={second} />
        </Svg>
      </View>
      {times(6).map((n) => {
        const value = phase(11 + (n % 3) * 2, (n * 0.37) % 1);
        return (
          <Animated.View
            key={n}
            style={[
              styles.piece,
              {
                top: percent(14 + n * 12),
                left: 0,
                width: '34%',
                height: 2,
                borderRadius: 2,
                backgroundColor: '#F4CB90',
                opacity: keys(value, [
                  [0, 0],
                  [0.3, 0.6],
                  [0.7, 0.6],
                  [1, 0],
                ]),
                transform: [
                  {
                    translateX: keys(value, [
                      [0, -40 * step],
                      [1, 105 * step],
                    ]),
                  },
                  {
                    translateY: keys(value, [
                      [0, 0],
                      [1, 18],
                    ]),
                  },
                ],
              },
            ]}
          />
        );
      })}
      <Animated.View
        style={[
          styles.piece,
          {
            bottom: '30%',
            left: 0,
            width: 38,
            height: 38,
            transform: [
              {
                translateX: keys(weed, [
                  [0, -14 * step],
                  [1, 106 * step],
                ]),
              },
              {
                translateY: keys(weed, [
                  [0, 0],
                  [0.15, -14],
                  [0.3, 0],
                  [0.45, -10],
                  [0.6, 0],
                  [0.8, -16],
                  [1, 0],
                ]),
              },
              { rotate: turn(phase(25), 360) },
            ],
          },
        ]}
      >
        <Art
          box="0 0 48 48"
          d={AURA_ART.tumbleweed}
          color="#F4CB90"
          stroke={1.7}
          under="#3A1C0EBB"
        />
      </Animated.View>
    </>
  );
}

/** Fatias da capa: posição, altura (em % do cartão) e o desvio em cada momento do pulso. */
const SLICES = [
  { top: 14, height: 15, moves: [0, -14, 16, 0, 0], shown: [0, 1, 1, 0, 0] },
  { top: 38, height: 9, moves: [8, 15, -11, -8, 12], shown: [1, 1, 1, 1, 1] },
  { top: 56, height: 14, moves: [0, -9, 13, 0, -12], shown: [0, 1, 1, 0, 1] },
] as const;
/** Doze pulsos por volta (um a cada 4 s), com as fatias trocando de lugar de 0,28 s em 0,28 s. */
const PULSE = [0, 0.55, 0.62, 0.69, 0.9] as const;

function Glitch({ phase, main, second, coverUrl }: PieceProps) {
  const id = `linhas-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const pulse = phase(12);
  const at = (values: readonly number[]) =>
    steps(
      pulse,
      PULSE.map((moment, index) => [moment, values[index] ?? 0] as const),
    );
  return (
    <>
      {SLICES.map((slice) => {
        const image: ViewStyle = {
          position: 'absolute',
          right: 0,
          left: 0,
          top: percent((-slice.top / slice.height) * 100),
          height: percent(10_000 / slice.height),
        };
        return (
          <Animated.View
            key={slice.top}
            style={[
              styles.slice,
              {
                top: percent(slice.top),
                height: percent(slice.height),
                opacity: at(slice.shown),
                transform: [{ translateX: at(slice.moves) }, { scaleX: 1.08 }],
              },
            ]}
          >
            {[main, second].map((tint, side) => (
              <View
                key={tint}
                style={[
                  StyleSheet.absoluteFill,
                  { opacity: side ? 0.5 : 1, transform: [{ translateX: side ? 6 : -6 }] },
                ]}
              >
                {coverUrl ? (
                  <View style={image}>
                    <Image
                      source={{ uri: coverUrl }}
                      accessibilityIgnoresInvertColors
                      style={StyleSheet.absoluteFill}
                      resizeMode="cover"
                    />
                  </View>
                ) : null}
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      backgroundColor: tint,
                      opacity: 0.36,
                      // Cada cor de um lado: juntas no mesmo ponto elas se anulam em cinza.
                      ...(side ? { left: '58%' } : { right: '58%' }),
                    },
                  ]}
                />
              </View>
            ))}
          </Animated.View>
        );
      })}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <Pattern id={id} width="4" height="4" patternUnits="userSpaceOnUse">
            <Rect width="4" height="1.2" fill="#000000" opacity={0.3} />
            <Rect y="2" width="4" height="1" fill={main} opacity={0.12} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <Animated.View
        style={[
          styles.piece,
          {
            top: 0,
            right: 0,
            left: 0,
            height: 2,
            backgroundColor: main,
            opacity: 0.6,
            transform: [
              {
                translateY: keys(phase(9), [
                  [0, -4],
                  [1, 330],
                ]),
              },
            ],
          },
        ]}
      />
      {times(5).map((n) => {
        const [front, back] = n % 2 ? [second, main] : [main, second];
        const value = phase(12, n * 0.07);
        return (
          <Animated.View
            key={n}
            style={[
              styles.piece,
              {
                top: percent(12 + ((n * 47) % 58)),
                left: percent(5 + n * 19),
                width: 18 + (n % 3) * 14,
                height: 4 + (n % 2) * 3,
                backgroundColor: front,
                opacity: steps(value, [
                  [0, 0.75],
                  [0.5, 0.95],
                  [0.62, 0],
                  [0.86, 0.75],
                ]),
                transform: [
                  {
                    translateX: steps(value, [
                      [0, 0],
                      [0.3, 22],
                      [0.5, -16],
                      [0.86, 10],
                    ]),
                  },
                ],
              },
            ]}
          >
            <View
              style={{
                position: 'absolute',
                top: 5,
                left: 9,
                width: '100%',
                height: 3,
                backgroundColor: back,
              }}
            />
          </Animated.View>
        );
      })}
      <View style={[styles.corner, { top: 8, left: 8, borderColor: main }]} />
      <View
        style={[
          styles.corner,
          { right: 8, bottom: 8, borderColor: second, transform: [{ rotate: '180deg' }] },
        ]}
      />
    </>
  );
}

const PIECES: Record<CampaignAuraId, (props: PieceProps) => ReactNode> = {
  dragao: Runes,
  tempestade: Storm,
  mutacao: Mutation,
  anomalia: Anomaly,
  vela: Candles,
  poeira: Dust,
  glitch: Glitch,
};

/**
 * Efeito animado da campanha, com os mesmos desenhos do site: o que o mestre escolheu ou, sem
 * escolha, o do sistema (`systemId`). `coverUrl` é a capa, que o "Sinal corrompido" repete em
 * fatias. Em "Leves", "Desligados" ou com reduzir movimento do Android, fica o desenho parado.
 */
export function CampaignAura({
  aura,
  systemId,
  coverUrl,
  framed = true,
}: {
  aura: string | null;
  systemId?: string;
  coverUrl?: string | null;
  /** Contorno arredondado do cartão; a capa de ponta a ponta não tem. */
  framed?: boolean;
}) {
  const chosen = campaignAuraFor(aura, systemId);
  const id = chosen?.id;
  const moving = useEffectsLevel() === 'full';
  const { width } = useWindowDimensions();
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!id) return;
    if (!moving) {
      clock.setValue(STILL[id]);
      return;
    }
    clock.setValue(0);
    const loop = Animated.loop(
      Animated.timing(clock, {
        toValue: 1,
        duration: CYCLE_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [id, moving, clock]);
  if (!chosen) return null;
  const [main, second] = chosen.colors;
  const Pieces = PIECES[chosen.id];
  const phase: Phase = (repeats, offset = 0) =>
    Animated.modulo(Animated.add(Animated.multiply(clock, repeats), offset), 1);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Pieces phase={phase} main={main} second={second} width={width} coverUrl={coverUrl} />
      {framed ? (
        <View style={[StyleSheet.absoluteFill, styles.edge, { borderColor: main }]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute' },
  edge: { borderWidth: 1.5, borderRadius: 16, opacity: 0.6 },
  circle: { top: '4%', right: '3%', height: '82%', aspectRatio: 1 },
  orbitRune: { position: 'absolute', top: '2.4%', left: '45.6%', width: '8.8%', height: '8.8%' },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: 99,
    opacity: 0.6,
  },
  nucleus: { width: '30%', height: '30%', borderWidth: 1.5, borderRadius: 99 },
  rift: { top: '6%', right: '9%', height: '66%', aspectRatio: 1 },
  candles: { right: '5%', bottom: '26%', height: '44%', aspectRatio: 1.15 },
  halo: { position: 'absolute', top: '-70%', right: '-55%', bottom: '-45%', left: '-55%' },
  flame: {
    position: 'absolute',
    top: '1%',
    left: '32%',
    width: '36%',
    aspectRatio: 2 / 3,
    transformOrigin: 'bottom',
  },
  sun: { top: '-38%', right: '1%', height: '98%', aspectRatio: 1 },
  dunes: { right: 0, bottom: 0, left: 0, height: '36%', opacity: 0.45 },
  slice: { position: 'absolute', right: 0, left: 0, overflow: 'hidden' },
  corner: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    opacity: 0.85,
  },
});
