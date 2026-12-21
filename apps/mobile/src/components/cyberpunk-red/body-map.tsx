import {
  CP_BODY_LAYOUT,
  CP_BODY_REGIONS,
  CP_BODY_SPOTS,
  type CpBodyRegion,
  type CpChromeThumb,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G, Line } from 'react-native-svg';
import { AppText } from '@/components/ui/primitives';
import { fonts } from '@/lib/theme';
import { GlitchDoll } from './glitch';
import { neon } from './ui';

/* Arte própria do Codexveil (as mesmas imagens do site, em `assets/cyberpunk`). */
const AVATAR = require('../../../assets/cyberpunk/avatar-corpo.webp') as number;
export const CHROME_THUMBS: Record<CpChromeThumb, number> = {
  'link-neural': require('../../../assets/cyberpunk/cromo-link-neural.webp') as number,
  'plugs-interface': require('../../../assets/cyberpunk/cromo-plugs-interface.webp') as number,
  cyberolho: require('../../../assets/cyberpunk/cromo-cyberolho.webp') as number,
  'lentes-mutativas': require('../../../assets/cyberpunk/cromo-lentes-mutativas.webp') as number,
  'blindagem-subdermica':
    require('../../../assets/cyberpunk/cromo-blindagem-subdermica.webp') as number,
  cyberbraco: require('../../../assets/cyberpunk/cromo-cyberbraco.webp') as number,
  cyberperna: require('../../../assets/cyberpunk/cromo-cyberperna.webp') as number,
  reflexos: require('../../../assets/cyberpunk/cromo-reflexos.webp') as number,
  cyberdeck: require('../../../assets/cyberpunk/cromo-cyberdeck.webp') as number,
  'musculo-sintetico': require('../../../assets/cyberpunk/cromo-musculo-sintetico.webp') as number,
  interno: require('../../../assets/cyberpunk/cromo-interno.webp') as number,
  moda: require('../../../assets/cyberpunk/cromo-moda.webp') as number,
};

const MUTED = 'rgba(200, 196, 220, 0.45)';
const LABEL_HEIGHT = 40;

/**
 * Corpo holográfico com um rótulo por região nas laterais (a área de toque, com a contagem) e uma
 * linha até o ponto do corpo. Mesmas posições do site (`CP_BODY_SPOTS`). O fundo preto da imagem
 * some com `mixBlendMode: 'screen'` sobre o painel escuro.
 */
export function BodyMap({
  counts,
  band = 0,
  sides = {},
  selected,
  onSelect,
}: {
  counts: Record<CpBodyRegion, { pieces: number; options: number }>;
  /** Faixa de Humanidade (0 a 6): o corpo falha junto com a mente. */
  band?: number;
  /** Quantas de cada lado ("1 dir. · 1 esq."), nas regiões que têm dois lados. */
  sides?: Partial<Record<CpBodyRegion, string>>;
  selected: CpBodyRegion | 'all';
  onSelect: (region: CpBodyRegion) => void;
}) {
  const [width, setWidth] = useState(0);
  const height = width / CP_BODY_LAYOUT.aspect;
  const regions = CP_BODY_REGIONS.filter((region) => region.id !== 'other' || counts.other.pieces);
  const labelWidth = width * (CP_BODY_LAYOUT.imageLeft - 0.01);
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        width: '100%',
        aspectRatio: CP_BODY_LAYOUT.aspect,
        borderRadius: 8,
        backgroundColor: neon.sunken,
        overflow: 'hidden',
      }}
    >
      {width ? (
        <>
          {/* O blend fica na View (o RN não aceita `mixBlendMode` no estilo da Image). */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: width * CP_BODY_LAYOUT.imageLeft,
              width: width * CP_BODY_LAYOUT.imageWidth,
              height,
              mixBlendMode: 'screen',
            }}
          >
            <GlitchDoll source={AVATAR} band={band} />
          </View>
          <Svg
            width={width}
            height={height}
            style={{ position: 'absolute', top: 0, left: 0 }}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {regions.map((region) => {
              const spot = CP_BODY_SPOTS[region.id];
              const count = counts[region.id].pieces;
              const active = selected === region.id;
              const color = active ? neon.red : count ? neon.cyan : MUTED;
              const edge =
                spot.side === 'left'
                  ? CP_BODY_LAYOUT.imageLeft - 0.005
                  : 1 - CP_BODY_LAYOUT.imageLeft + 0.005;
              return (
                <G key={region.id} opacity={active || count ? 1 : 0.6}>
                  {spot.anchors.map((anchor, index) => (
                    <G key={index}>
                      <Line
                        x1={edge * width}
                        y1={spot.labelY * height}
                        x2={anchor.x * width}
                        y2={anchor.y * height}
                        stroke={color}
                        strokeWidth={active ? 2 : 1}
                        strokeDasharray={count ? undefined : '3 4'}
                      />
                      <Circle
                        cx={anchor.x * width}
                        cy={anchor.y * height}
                        r={count ? 6 : 4}
                        fill={color}
                        fillOpacity={count ? 0.4 : 0.12}
                        stroke={color}
                        strokeWidth={1.5}
                      />
                    </G>
                  ))}
                </G>
              );
            })}
          </Svg>
          {regions.map((region) => {
            const spot = CP_BODY_SPOTS[region.id];
            const { pieces: count, options } = counts[region.id];
            const active = selected === region.id;
            const top = Math.min(
              height - LABEL_HEIGHT,
              Math.max(0, spot.labelY * height - LABEL_HEIGHT / 2),
            );
            return (
              <Pressable
                key={region.id}
                onPress={() => onSelect(region.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${region.label}: ${count ? `${count} ${count === 1 ? 'peça' : 'peças'}${options ? ` com ${options} ${options === 1 ? 'opção' : 'opções'}` : ''}${sides[region.id] ? ` (${sides[region.id]})` : ''}` : 'nada instalado'}`}
                hitSlop={4}
                style={({ pressed }) => ({
                  position: 'absolute',
                  top,
                  width: labelWidth,
                  height: LABEL_HEIGHT,
                  ...(spot.side === 'left' ? { left: 2 } : { right: 2 }),
                  justifyContent: 'center',
                  paddingHorizontal: 4,
                  borderWidth: 1,
                  borderRadius: 6,
                  borderColor: active ? neon.red : count ? neon.cyan : neon.line,
                  backgroundColor: pressed ? 'rgba(33, 230, 230, 0.12)' : 'rgba(17, 15, 24, 0.85)',
                })}
              >
                <AppText
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    fontSize: 11,
                    lineHeight: 14,
                    textAlign: spot.side === 'left' ? 'right' : 'left',
                    fontFamily: count ? fonts.sansSemiBold : undefined,
                    color: count || active ? undefined : MUTED,
                  }}
                >
                  {region.label}
                </AppText>
                <AppText
                  numberOfLines={1}
                  style={{
                    fontSize: 10,
                    lineHeight: 13,
                    textAlign: spot.side === 'left' ? 'right' : 'left',
                    color: count ? neon.cyan : MUTED,
                  }}
                >
                  {count
                    ? `${sides[region.id] ?? `${count} ${count === 1 ? 'peça' : 'peças'}`}${options ? ` +${options}` : ''}`
                    : 'vazio'}
                </AppText>
              </Pressable>
            );
          })}
        </>
      ) : null}
    </View>
  );
}
