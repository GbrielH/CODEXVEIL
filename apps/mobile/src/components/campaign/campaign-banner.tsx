import { useId, type ReactNode } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { CampaignAura } from '@/components/campaign-aura';
import { CampaignScene } from '@/components/ui/campaign-scene';
import { AppText } from '@/components/ui/primitives';
import { cyberpunkSurface, themeForSystem } from '@/components/ui/system-theme';
import { colors, palette, spacing } from '@/lib/theme';

/**
 * A capa da campanha (ou a paisagem do sistema dela) com o nome por cima. O escuro sobe do pé da
 * arte até a cor da superfície de baixo, para o texto ficar legível e a emenda sumir.
 */
export function CampaignBanner({
  campaign,
  coverUrl,
  line,
  fade,
  height,
  style,
  children,
}: {
  campaign: { name: string; systemId: string; aura: string | null };
  coverUrl: string | null;
  line?: string;
  /** Cor da superfície logo abaixo da arte. */
  fade?: string;
  height: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const gradient = `capa-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const cyberpunk = themeForSystem(campaign.systemId) === 'cyberpunk';
  const bottom = fade ?? (cyberpunk ? cyberpunkSurface.canvas : colors.canvas);
  return (
    <View style={[styles.banner, { minHeight: height }, style]}>
      {coverUrl ? (
        <Image
          source={{ uri: coverUrl }}
          accessibilityLabel={`Capa de ${campaign.name}`}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : (
        <CampaignScene seed={campaign.name} systemId={campaign.systemId} />
      )}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <LinearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={bottom} stopOpacity="0" />
            <Stop offset="0.4" stopColor={bottom} stopOpacity="0.3" />
            <Stop offset="0.78" stopColor={bottom} stopOpacity="0.86" />
            <Stop offset="1" stopColor={bottom} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradient})`} />
      </Svg>
      {/* O efeito da capa fica acima do escuro, para aparecer, e embaixo do texto. */}
      <CampaignAura
        aura={campaign.aura}
        systemId={campaign.systemId}
        coverUrl={coverUrl}
        framed={Boolean(StyleSheet.flatten(style)?.borderRadius)}
      />
      <View style={styles.text}>
        <AppText variant="display" accessibilityRole="header" numberOfLines={3} style={styles.name}>
          {campaign.name}
        </AppText>
        {line ? (
          <AppText variant="muted" style={{ color: palette.silver[200] }}>
            {line}
          </AppText>
        ) : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { justifyContent: 'flex-end', overflow: 'hidden', backgroundColor: palette.wine[950] },
  text: { gap: 4, padding: spacing[4] },
  name: { fontSize: 26, lineHeight: 32 },
});
