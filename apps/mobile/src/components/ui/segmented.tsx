import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, fonts, spacing } from '@/lib/theme';
import { AppText } from './primitives';
import { cyberpunkSurface, useSystemTheme } from './system-theme';

interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** Quebra linha em vez de rolar: para poucas abas, nenhuma some pela lateral. */
  wrap?: boolean;
}

/** Abas de seção roláveis na horizontal (ex.: seções da ficha). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  accessibilityLabel,
  wrap = false,
}: SegmentedProps<T>) {
  const cyberpunk = useSystemTheme() === 'cyberpunk';
  const tabs = options.map((option) => {
    const selected = option.value === value;
    return (
      <Pressable
        key={option.value}
        onPress={() => onChange(option.value)}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        style={[
          styles.tab,
          wrap && styles.fit,
          selected && styles.selected,
          selected && cyberpunk && { borderBottomColor: cyberpunkSurface.red },
        ]}
      >
        <AppText
          style={{
            fontFamily: fonts.sansMedium,
            fontSize: 14,
            color: selected
              ? cyberpunk
                ? cyberpunkSurface.cyan
                : colors.fgAccent
              : cyberpunk
                ? '#93A8B3'
                : colors.fgMuted,
          }}
        >
          {option.label}
        </AppText>
      </Pressable>
    );
  });
  const line = cyberpunk && { borderBottomColor: cyberpunkSurface.line };
  if (wrap)
    return (
      <View
        accessibilityRole="tablist"
        accessibilityLabel={accessibilityLabel}
        style={[styles.list, { flexDirection: 'row', flexWrap: 'wrap', columnGap: 0 }, line]}
      >
        {tabs}
      </View>
    );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      contentContainerStyle={[styles.list, line]}
    >
      {tabs}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing[1], borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  // Poucas abas dividem a largura: cabem todas em 360 px, sem corte na lateral.
  fit: { flexGrow: 1, maxWidth: 220, alignItems: 'center', paddingHorizontal: spacing[2] },
  selected: { borderBottomColor: colors.parchmentEdge },
});
