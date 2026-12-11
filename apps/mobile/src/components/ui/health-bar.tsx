import { healthStatus, healthStatusLabels, type HealthStatus } from '@codexveil/domain';
import { useEffect, useEffectEvent, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useEffectsLevel } from '@/lib/effects';
import { colors, fonts } from '@/lib/theme';
import { AppText } from './primitives';

const barColors: Record<HealthStatus, string> = {
  healthy: colors.hpHealthy,
  bloodied: colors.hpBloodied,
  critical: colors.hpCritical,
  down: colors.hpCritical,
  unknown: colors.fgSubtle,
};

/** Barra de vida com o estado também escrito em texto (não depende só da cor). */
export function HealthBar({
  current,
  max,
  temp = 0,
  showValues = true,
}: {
  current: number;
  max: number | null;
  temp?: number;
  showValues?: boolean;
}) {
  const status = healthStatus(current, max);
  const { items, dismiss } = useHpChanges(current);
  const level = useEffectsLevel();
  const percent = max && max > 0 ? Math.min(100, (current / max) * 100) : 0;
  const tempPercent = max && max > 0 ? Math.min(100 - percent, (temp / max) * 100) : 0;
  return (
    <View
      style={{ gap: 4 }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Pontos de vida: ${current} de ${max ?? '?'}${temp > 0 ? `, mais ${temp} temporários` : ''}. ${healthStatusLabels[status]}.`}
    >
      {level !== 'off'
        ? items.map((item) => (
            <HpFloat
              key={item.id}
              delta={item.delta}
              duration={level === 'full' ? 1200 : 800}
              onDone={() => dismiss(item.id)}
            />
          ))
        : null}
      <View style={styles.track}>
        <View style={{ width: `${percent}%`, backgroundColor: barColors[status] }} />
        {tempPercent > 0 ? (
          <View style={{ width: `${tempPercent}%`, backgroundColor: colors.hpTemp }} />
        ) : null}
      </View>
      {showValues ? (
        <View style={styles.row}>
          <AppText variant="small">
            {current} / {max ?? '—'}
            {temp > 0 ? ` +${temp} temp.` : ''}
          </AppText>
          <AppText variant="small" style={{ color: barColors[status] }}>
            {healthStatusLabels[status]}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

interface HpChange {
  id: number;
  delta: number;
}

/**
 * Mudanças recentes de um valor de vida (dano negativo, cura positiva). A primeira renderização não
 * conta: abrir a ficha não mostra número nenhum.
 */
function useHpChanges(value: number) {
  const [state, setState] = useState<{ previous: number; seq: number; items: HpChange[] }>({
    previous: value,
    seq: 0,
    items: [],
  });
  if (value !== state.previous) {
    const seq = state.seq + 1;
    setState({
      previous: value,
      seq,
      items: [...state.items.slice(-2), { id: seq, delta: value - state.previous }],
    });
  }
  const dismiss = (id: number) =>
    setState((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }));
  return { items: state.items, dismiss };
}

/** Número que sobe da barra e some: vermelho no dano, verde na cura. */
function HpFloat({
  delta,
  duration,
  onDone,
}: {
  delta: number;
  duration: number;
  onDone: () => void;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  const finish = useEffectEvent(onDone);
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) finish();
    });
    return () => animation.stop();
  }, [progress, duration]);
  return (
    <Animated.Text
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.float,
        {
          color: delta < 0 ? colors.danger : colors.success,
          opacity: progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -28] }) },
          ],
        },
      ]}
    >
      {delta > 0 ? `+${delta}` : delta}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  float: {
    position: 'absolute',
    right: 4,
    top: -18,
    zIndex: 2,
    fontFamily: fonts.display,
    fontSize: 18,
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: colors.sunken,
    borderWidth: 1,
    borderColor: colors.line,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
