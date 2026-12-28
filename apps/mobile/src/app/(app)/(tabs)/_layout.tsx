import { Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TavernHeaderButton } from '@/components/tavern/tavern';
import { callsEnabled } from '@/lib/livekit';
import {
  LayoutDashboard,
  Sparkles,
  Video,
  ScrollText,
  Swords,
  UserRound,
} from 'lucide-react-native';
import { SIDE_NAV_SIZE, useLayout } from '@/lib/layout';
import { colors, fonts } from '@/lib/theme';

/** Navegação principal: abas inferiores com alvos de toque grandes. */
export default function TabsLayout() {
  const { sideNav, roomy } = useLayout();
  const { width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  // "Personagens" pede 72 px por aba; com mais abas ou tela menor, ficam só os ícones.
  const named = roomy || width / (callsEnabled ? 6 : 5) >= 72;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.canvas },
        headerShadowVisible: false,
        headerTintColor: colors.fgAccent,
        headerTitleStyle: { fontFamily: fonts.display },
        // A Taverna fica no topo, como nas telas internas, sem cobrir o conteúdo.
        headerRight: () => <TavernHeaderButton />,
        headerRightContainerStyle: { paddingRight: 8 },
        // Em tela larga as abas viram uma lateral com os nomes, como a da campanha.
        tabBarPosition: sideNav ? 'left' : 'bottom',
        tabBarStyle: sideNav
          ? {
              width: SIDE_NAV_SIZE,
              minWidth: SIDE_NAV_SIZE,
              maxWidth: SIDE_NAV_SIZE,
              backgroundColor: colors.raised,
              borderRightColor: colors.line,
              paddingTop: 16,
            }
          : {
              backgroundColor: colors.raised,
              borderTopColor: colors.line,
              height: 64 + bottom,
              paddingTop: 4,
              paddingBottom: 4 + bottom,
            },
        tabBarActiveBackgroundColor: 'rgba(107, 59, 198, 0.28)',
        tabBarItemStyle: sideNav
          ? { borderRadius: 12, marginHorizontal: 8, marginVertical: 1, minHeight: 52 }
          : { borderRadius: 14, marginHorizontal: named ? 0 : 3, overflow: 'hidden' },
        tabBarActiveTintColor: colors.fgAccent,
        tabBarInactiveTintColor: colors.fgMuted,
        // Sem espaço para os nomes, o leitor de tela continua anunciando o título.
        tabBarShowLabel: named,
        tabBarLabelStyle: {
          fontFamily: fonts.sansMedium,
          fontSize: sideNav ? 14 : roomy ? 12 : 11,
          // O nome mais longo usa também a margem de dentro da aba.
          ...(sideNav
            ? { lineHeight: 30 }
            : roomy
              ? {}
              : { lineHeight: 14, marginHorizontal: -6, maxWidth: 80 }),
        },
        tabBarAllowFontScaling: false,
        sceneStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Painel',
          tabBarIcon: ({ color }) => <LayoutDashboard color={color} size={named ? 20 : 24} />,
        }}
      />
      <Tabs.Screen
        name="campanhas"
        options={{
          title: 'Campanhas',
          tabBarIcon: ({ color }) => <ScrollText color={color} size={named ? 20 : 24} />,
        }}
      />
      <Tabs.Screen
        name="personagens"
        options={{
          title: 'Personagens',
          tabBarIcon: ({ color }) => <Swords color={color} size={named ? 20 : 24} />,
        }}
      />
      <Tabs.Screen
        name="call"
        options={{
          // Em teste: fora da barra até a chave ser ligada.
          href: callsEnabled ? undefined : null,
          title: 'Call',
          tabBarIcon: ({ color }) => <Video color={color} size={named ? 20 : 24} />,
        }}
      />
      <Tabs.Screen
        name="tomo"
        options={{
          title: 'Tomo',
          tabBarIcon: ({ color }) => <Sparkles color={color} size={named ? 20 : 24} />,
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color }) => <UserRound color={color} size={named ? 20 : 24} />,
        }}
      />
    </Tabs>
  );
}
