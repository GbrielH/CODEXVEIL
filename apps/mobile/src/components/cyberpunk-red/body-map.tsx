import { CP_BODY_REGIONS, type CpBodyRegion } from '@codexveil/rpg-systems/cyberpunk-red';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';
import { Chip, ChipRow } from '@/components/ui/controls';
import { neon } from './ui';

/** Onde cada região fica na silhueta (viewBox 200 × 360), igual ao site. */
const SPOTS: Record<CpBodyRegion, { x: number; y: number }> = {
  neural: { x: 100, y: 22 },
  eyes: { x: 100, y: 44 },
  ears: { x: 126, y: 46 },
  internal: { x: 100, y: 128 },
  skin: { x: 72, y: 104 },
  arms: { x: 160, y: 150 },
  legs: { x: 118, y: 282 },
  fashion: { x: 40, y: 182 },
  borg: { x: 100, y: 196 },
};
const MUTED = 'rgba(200, 196, 220, 0.45)';
const BRAND = '#FF5CC8';

/**
 * Silhueta própria do Codexveil (formas simples, traço neon). Cada região com cromo acende com a
 * contagem; tocar escolhe a região. Os chips abaixo repetem as regiões para leitores de tela e
 * para dedos grandes.
 */
export function BodyMap({
  counts,
  selected,
  onSelect,
}: {
  counts: Record<CpBodyRegion, number>;
  selected: CpBodyRegion | null;
  onSelect: (region: CpBodyRegion) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <View
        style={{ alignItems: 'center' }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Svg width={200} height={360} viewBox="0 0 200 360">
          <G fill="none" stroke={MUTED} strokeWidth={2} strokeLinejoin="round">
            <Ellipse cx={100} cy={38} rx={24} ry={28} />
            <Path d="M88 64 L88 76 L112 76 L112 64" />
            <Path d="M58 86 Q100 70 142 86 L136 196 Q100 208 64 196 Z" />
            <Path d="M58 88 L36 170 L42 210 M142 88 L164 170 L158 210" />
            <Path d="M70 198 L66 344 M96 204 L94 344 M104 204 L106 344 M130 198 L134 344" />
            <Path d="M82 120 L118 120 M86 150 L114 150" strokeDasharray="4 5" />
          </G>
          {CP_BODY_REGIONS.map((region) => {
            const spot = SPOTS[region.id];
            const count = counts[region.id];
            const active = selected === region.id;
            const color = active ? BRAND : count ? neon.cyan : MUTED;
            return (
              <G key={region.id} onPress={() => onSelect(region.id)}>
                {/* Área de toque maior que o desenho. */}
                <Circle cx={spot.x} cy={spot.y} r={18} fill="transparent" />
                {count ? (
                  <Circle cx={spot.x} cy={spot.y} r={16} fill={color} fillOpacity={0.12} />
                ) : null}
                <Circle
                  cx={spot.x}
                  cy={spot.y}
                  r={count ? 11 : 8}
                  fill={color}
                  fillOpacity={count ? 0.25 : 0.06}
                  stroke={color}
                  strokeWidth={active ? 3 : 1.5}
                />
                {count ? (
                  <SvgText
                    x={spot.x}
                    y={spot.y + 4}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight="700"
                    fill={color}
                  >
                    {String(count)}
                  </SvgText>
                ) : null}
              </G>
            );
          })}
        </Svg>
      </View>
      <ChipRow>
        {CP_BODY_REGIONS.map((region) => (
          <Chip
            key={region.id}
            label={`${region.label}${counts[region.id] ? ` · ${counts[region.id]}` : ''}`}
            selected={selected === region.id}
            onPress={() => onSelect(region.id)}
          />
        ))}
      </ChipRow>
    </View>
  );
}
