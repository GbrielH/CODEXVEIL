import { arcaneSceneSvg, frontierSceneSvg, neonCitySceneSvg } from '@codexveil/ui/scene';
import { useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

/**
 * Paisagem padrão de uma campanha sem capa, a mesma do site: pôr do sol no deserto em O Som das
 * Seis, cidade de neon no Cyberpunk RED e a paisagem arcana nos outros sistemas. Preenche o contêiner (como "cover").
 */
export function CampaignScene({
  seed,
  systemId,
  style,
}: {
  seed: string;
  systemId: string;
  style?: StyleProp<ViewStyle>;
}) {
  const xml = useMemo(
    () =>
      systemId === 'som-das-seis'
        ? frontierSceneSvg(seed)
        : systemId === 'cyberpunk-red'
          ? neonCitySceneSvg(seed)
          : arcaneSceneSvg(seed),
    [seed, systemId],
  );
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <SvgXml xml={xml} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />
    </View>
  );
}
