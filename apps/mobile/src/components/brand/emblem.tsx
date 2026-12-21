import {
  SYMBOL_VIEWBOX,
  defaultSymbolColors,
  emblemShapes,
  systemSymbol,
  type SymbolShape,
} from '@codexveil/ui';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppText } from '@/components/ui/primitives';
import { colors, fonts } from '@/lib/theme';

/** Desenha um símbolo em traço (`packages/ui/src/symbols.ts`), o mesmo do site. */
function SymbolSvg({ shapes, size }: { shapes: readonly SymbolShape[]; size: number }) {
  const color = (key: SymbolShape['fill']) => (key ? defaultSymbolColors[key] : 'none');
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox={SYMBOL_VIEWBOX}>
        {shapes.map((shape) => (
          <Path
            key={shape.d}
            d={shape.d}
            fill={color(shape.fill)}
            stroke={color(shape.stroke)}
            strokeWidth={shape.stroke ? (shape.width ?? 2.5) : 0}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    </View>
  );
}

/** Símbolo do Codexveil: o códex aberto no arco ogival, sob a estrela. */
export function Emblem({ size = 40 }: { size?: number }) {
  return <SymbolSvg shapes={emblemShapes} size={size} />;
}

/** Símbolo próprio de cada sistema de RPG (arte original, sem logotipo oficial). */
export function SystemSymbol({ systemId, size = 36 }: { systemId: string; size?: number }) {
  return <SymbolSvg shapes={systemSymbol(systemId)} size={size} />;
}

/** Logotipo tipográfico: emblema + nome em capitulares. */
export function Wordmark({ size = 40 }: { size?: number }) {
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
      accessible
      accessibilityLabel="Codexveil"
    >
      <Emblem size={size} />
      <AppText
        style={{
          fontFamily: fonts.display,
          fontSize: size * 0.5,
          letterSpacing: 3,
          color: colors.fgAccent,
          textTransform: 'uppercase',
        }}
      >
        Codexveil
      </AppText>
    </View>
  );
}
