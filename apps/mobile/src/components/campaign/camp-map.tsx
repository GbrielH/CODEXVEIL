import type { CampaignCamp } from '@codexveil/database';
import {
  CAMP_AREAS,
  CAMP_ART,
  CAMP_STAR,
  campProgress,
  campTrail,
  type CampId,
  type CampNode,
} from '@codexveil/rpg-systems/som-das-seis';
import {
  Anvil,
  Bed,
  Binoculars,
  Church,
  CookingPot,
  Cross,
  Droplets,
  Fence,
  Flame,
  Lock,
  Map as MapIcon,
  Sprout,
  Tent,
  Warehouse,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useEffectsLevel } from '@/lib/effects';

export const campIcons: Record<CampId, LucideIcon> = {
  mapas: MapIcon,
  deposito: Warehouse,
  curral: Fence,
  cozinha: CookingPot,
  oficina: Anvil,
  enfermaria: Cross,
  dormitorio: Bed,
  horta: Sprout,
  cerca: Fence,
  vigia: Binoculars,
  poco: Droplets,
  capela: Church,
};

function Parchment({ camp, compact }: { camp: CampaignCamp; compact: boolean }) {
  const art = compact ? CAMP_ART.compact : CAMP_ART.wide;
  const width = compact ? 320 : 1000;
  const height = compact ? 620 : 600;
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      style={StyleSheet.absoluteFill}
      accessible={false}
      pointerEvents="none"
    >
      <Defs>
        <RadialGradient id="campPaper" cx="50%" cy="48%" rx="75%" ry="75%">
          <Stop offset="0" stopColor="#f9e8c5" />
          <Stop offset="0.75" stopColor="#eed3a8" />
          <Stop offset="1" stopColor="#c69760" />
        </RadialGradient>
      </Defs>
      <Rect
        x={1}
        y={1}
        width={width - 2}
        height={height - 2}
        rx={14}
        fill="url(#campPaper)"
        stroke="#754024"
        strokeWidth={2}
      />
      <Rect
        x={5}
        y={5}
        width={width - 10}
        height={height - 10}
        rx={11}
        fill="none"
        stroke="#b98a59"
      />
      <G fill="none" stroke="#956135" opacity={0.44}>
        <Path d={art.coast} strokeWidth={1.4} />
        <Path d={art.mountains} strokeWidth={2.4} />
      </G>
      <Path d={art.crosses} fill="none" stroke="#b72e1c" strokeWidth={2} opacity={0.67} />
      <G transform={art.compass}>
        <Circle r={34} fill="none" stroke="#84442c" strokeWidth={2} strokeDasharray="2 2" />
        <Circle r={24} fill="none" stroke="#84442c" />
        <Path d={CAMP_STAR} fill="#ad2414" stroke="#592818" strokeWidth={1.5} />
        <Path d="M0 -42V0L-7 -8ZM42 0H0L8 7ZM0 42V0L7 8ZM-42 0H0L-8 -7Z" fill="#602719" />
        <G fontSize={13} fontWeight="bold" fill="#572d1b" textAnchor="middle">
          <SvgText y={-46}>N</SvgText>
          <SvgText y={55}>S</SvgText>
          <SvgText x={-49} y={4}>
            O
          </SvgText>
          <SvgText x={49} y={4}>
            L
          </SvgText>
        </G>
      </G>
      {CAMP_AREAS.map((node) => {
        const done = camp.areas[node.id].done;
        const path = campTrail(node, compact);
        return (
          <G key={node.id}>
            {done ? (
              <Path
                d={path}
                stroke="#ff4b20"
                strokeWidth={compact ? 7 : 11}
                opacity={0.23}
                fill="none"
              />
            ) : null}
            <Path
              d={path}
              fill="none"
              stroke={done ? '#ed210c' : '#ae3523'}
              strokeWidth={compact ? (done ? 3.5 : 2) : done ? 5 : 3.5}
              strokeDasharray={compact ? '1 5' : '1 7'}
              strokeLinecap="round"
            />
          </G>
        );
      })}
    </Svg>
  );
}

function Diamond({
  Icon,
  done,
  started,
  center = false,
  pulse,
}: {
  Icon: LucideIcon;
  done: boolean;
  started: boolean;
  center?: boolean;
  pulse: Animated.Value;
}) {
  const size = center ? 49 : 34;
  return (
    <View style={[styles.iconBox, center && styles.centerBox]} accessible={false}>
      {done ? (
        <Animated.View
          style={[
            styles.glow,
            {
              width: size + 17,
              height: size + 17,
              opacity: pulse,
            },
          ]}
        >
          <View style={styles.glowInner} />
        </Animated.View>
      ) : null}
      <View
        style={[
          styles.diamond,
          { width: size, height: size },
          started && styles.started,
          done && styles.done,
        ]}
      />
      <Icon color={done ? '#fff0c8' : '#63351d'} size={center ? 34 : 23} strokeWidth={2.3} />
      {center ? (
        <Flame size={17} color="#ffd25e" fill="#ee7620" style={styles.fire} />
      ) : !done && !started ? (
        <View style={styles.lock}>
          <Lock size={12} color="#542c16" strokeWidth={2.5} />
        </View>
      ) : null}
    </View>
  );
}

export function CampMap({ camp, open }: { camp: CampaignCamp; open: (node: CampNode) => void }) {
  const [width, setWidth] = useState(0);
  const [pulse] = useState(() => new Animated.Value(0.65));
  const effects = useEffectsLevel();
  const reduced = useReducedMotion();
  const moving = effects !== 'off' && !reduced;
  const compact = width < 720;

  useEffect(() => {
    if (!moving) {
      pulse.setValue(0.65);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.94,
          duration: 1550,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.42,
          duration: 1550,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [moving, pulse]);

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <View
        style={[
          styles.paper,
          compact ? { aspectRatio: 320 / 620, maxWidth: 420 } : { aspectRatio: 1000 / 600 },
        ]}
      >
        <Parchment camp={camp} compact={compact} />
        <View
          style={[styles.center, { top: compact ? '48%' : '45%' }]}
          pointerEvents="none"
          accessible
          accessibilityLabel="Acampamento, centro do mapa"
        >
          <Diamond Icon={Tent} center done started pulse={pulse} />
          <Text style={styles.centerText} maxFontSizeMultiplier={1.1}>
            ACAMPAMENTO
          </Text>
        </View>
        {CAMP_AREAS.map((node) => {
          const value = camp.areas[node.id];
          const progress = campProgress(value);
          return (
            <Pressable
              key={node.id}
              accessibilityRole="button"
              accessibilityLabel={`${node.name}, ${progress.state}`}
              accessibilityHint="Abrir a ficha da reforma"
              onPress={() => open(node)}
              style={({ pressed }) => [
                styles.node,
                {
                  left: `${compact ? node.mx : node.x}%`,
                  top: `${compact ? node.my : node.y}%`,
                },
                pressed && styles.pressed,
              ]}
            >
              <Diamond
                Icon={campIcons[node.id]}
                done={value.done}
                started={progress.started}
                pulse={pulse}
              />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={styles.label}
                maxFontSizeMultiplier={1.1}
              >
                {node.name}
              </Text>
              {value.done || progress.started ? (
                <Text style={styles.count} maxFontSizeMultiplier={1.1}>
                  {value.done ? 'Reformada' : progress.count}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    width: '100%',
    alignSelf: 'center',
    borderRadius: 16,
    overflow: 'hidden',
  },
  node: {
    position: 'absolute',
    width: 88,
    height: 78,
    marginLeft: -44,
    marginTop: -26,
    alignItems: 'center',
    borderRadius: 10,
  },
  pressed: { backgroundColor: '#ffd38590' },
  center: {
    position: 'absolute',
    left: '50%',
    width: 126,
    marginLeft: -63,
    marginTop: -36,
    alignItems: 'center',
  },
  iconBox: {
    width: 52,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerBox: { width: 72, height: 72 },
  diamond: {
    position: 'absolute',
    backgroundColor: '#f5d29a',
    borderColor: '#65351c',
    borderWidth: 2.5,
    borderRadius: 2,
    transform: [{ rotate: '45deg' }],
  },
  started: {
    borderColor: '#b33217',
    borderWidth: 3.5,
    backgroundColor: '#ffdaa0',
  },
  done: {
    borderColor: '#ff9a45',
    backgroundColor: '#b7240c',
    borderWidth: 2,
  },
  glow: {
    position: 'absolute',
    transform: [{ rotate: '45deg' }],
    backgroundColor: '#ff290b55',
    borderRadius: 7,
    padding: 4,
    borderWidth: 2,
    borderColor: '#fe451e70',
  },
  glowInner: {
    flex: 1,
    backgroundColor: '#ff2d0ad0',
    borderRadius: 3,
  },
  lock: {
    position: 'absolute',
    bottom: 1,
    backgroundColor: '#f7d39b',
    borderRadius: 8,
    padding: 1,
  },
  fire: { position: 'absolute', bottom: 7 },
  label: {
    fontFamily: 'serif',
    fontWeight: 'bold',
    fontSize: 11,
    lineHeight: 13,
    color: '#51270e',
    textTransform: 'uppercase',
    textAlign: 'center',
    backgroundColor: '#f1d8afce',
  },
  centerText: {
    fontFamily: 'serif',
    fontSize: 13,
    lineHeight: 17,
    color: '#732613',
    fontWeight: 'bold',
    borderBottomColor: '#a63e21',
    borderBottomWidth: 1,
    backgroundColor: '#f2dab6df',
  },
  count: {
    color: '#91220d',
    fontWeight: 'bold',
    fontSize: 11,
    lineHeight: 13,
    backgroundColor: '#f5ddb6df',
  },
});
