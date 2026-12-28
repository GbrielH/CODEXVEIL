import { Stack, useLocalSearchParams, useRouter, useSegments, type Href } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { Platform, useWindowDimensions, View } from 'react-native';
import { IconButton } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import {
  SystemThemeContext,
  cyberpunkSurface,
  type SystemTheme,
} from '@/components/ui/system-theme';
import { SIDE_NAV_SIZE, useLayout } from '@/lib/layout';
import { colors } from '@/lib/theme';

/**
 * Topo das telas da campanha: o nome da tela e, embaixo, o da campanha. Fica fixo ao rolar, então a
 * tela não repete o título no conteúdo.
 */
export function CampaignHeader({
  title,
  campaign,
  theme = null,
  home = false,
}: {
  title: string;
  campaign?: string | undefined;
  theme?: SystemTheme;
  /** Início da campanha: aberto por link direto, a seta leva à lista de campanhas. */
  home?: boolean;
}) {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; campanha?: string }>();
  // Na sessão, `id` é o da sessão; a campanha vem em `campanha`.
  const inSession = useSegments().some((segment) => segment === 'sessao');
  const campaignId = inSession ? params.campanha : params.id;
  // Aberta por link direto não há para onde voltar: a seta sobe um nível.
  const up = home || !campaignId ? '/campanhas' : `/campanha/${campaignId}`;
  const { width } = useWindowDimensions();
  const { sideNav } = useLayout();
  const cyberpunk = theme === 'cyberpunk';
  // O topo nativo não corta o título sozinho: sobra o espaço da seta e da Taverna.
  const maxWidth = Math.max(140, width - (sideNav ? SIDE_NAV_SIZE : 0) - 140);
  return (
    <Stack.Screen
      options={{
        title,
        ...(cyberpunk
          ? {
              headerStyle: { backgroundColor: cyberpunkSurface.canvas },
              headerTintColor: cyberpunkSurface.cyan,
            }
          : {}),
        ...(!router.canGoBack()
          ? {
              headerLeft: () => (
                <View style={{ marginLeft: Platform.OS === 'web' ? 4 : 0 }}>
                  <IconButton
                    icon={
                      <ArrowLeft
                        size={22}
                        color={cyberpunk ? cyberpunkSurface.cyan : colors.fgAccent}
                      />
                    }
                    accessibilityLabel={
                      up === '/campanhas' ? 'Ir para as campanhas' : 'Ir para o Início'
                    }
                    onPress={() => {
                      const href = up as Href;
                      router.replace(href);
                    }}
                  />
                </View>
              ),
            }
          : {}),
        headerTitle: () => (
          <SystemThemeContext.Provider value={theme}>
            <View style={{ maxWidth }}>
              <AppText variant="heading" numberOfLines={1} accessibilityRole="header">
                {title}
              </AppText>
              {campaign ? (
                <AppText variant="small" numberOfLines={1} style={{ color: colors.fgMuted }}>
                  {campaign}
                </AppText>
              ) : null}
            </View>
          </SystemThemeContext.Provider>
        ),
      }}
    />
  );
}
