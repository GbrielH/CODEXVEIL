import { createContext, useContext, type ReactNode, type Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, palette, spacing } from '@/lib/theme';
import { AppText } from './primitives';
import { SystemThemeContext, cyberpunkSurface, type SystemTheme } from './system-theme';

/** A barra da campanha está no pé da tela: ela já respeita a área segura de baixo. */
export const BottomBarContext = createContext(false);

/** Largura máxima do conteúdo: leitura confortável, ou larga para telas de duas colunas. */
const CONTENT_WIDTH = { reading: 860, wide: 1160 } as const;

interface ScreenProps {
  children: ReactNode;
  title?: string;
  eyebrow?: string;
  subtitle?: string;
  headerAction?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Bordas protegidas pela área segura (o cabeçalho de navegação já cobre o topo). */
  edges?: Edge[];
  scroll?: boolean;
  /** Para rolar até um ponto da tela. */
  scrollRef?: Ref<ScrollView>;
  /** Tema do sistema da campanha (`useCampaignTheme`). */
  theme?: SystemTheme;
  /** `wide` para telas que usam duas colunas em tela larga. */
  width?: keyof typeof CONTENT_WIDTH;
}

/**
 * Estrutura padrão das telas: fundo carvão, rolagem com "puxar para atualizar",
 * teclado sem cobrir campos e margens confortáveis para telas pequenas.
 */
export function Screen({
  children,
  title,
  eyebrow,
  subtitle,
  headerAction,
  refreshing = false,
  onRefresh,
  edges = ['bottom'],
  scroll = true,
  scrollRef,
  theme = null,
  width = 'reading',
}: ScreenProps) {
  const hasBar = useContext(BottomBarContext);
  const box = { maxWidth: CONTENT_WIDTH[width] };
  const cyberpunk = theme === 'cyberpunk';
  const header =
    title || eyebrow ? (
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 4 }}>
          {eyebrow ? <AppText variant="eyebrow">{eyebrow}</AppText> : null}
          {title ? (
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
          ) : null}
          {subtitle ? <AppText variant="muted">{subtitle}</AppText> : null}
        </View>
        {headerAction}
      </View>
    ) : null;
  const themedHeader =
    header && cyberpunk ? (
      <View style={{ gap: spacing[2] }}>
        {header}
        {/* Linha de neon sob o título, no lugar dos ornamentos de fantasia. */}
        <View style={{ height: 2, flexDirection: 'row' }}>
          <View style={{ flex: 2, backgroundColor: cyberpunkSurface.red }} />
          <View style={{ flex: 1, backgroundColor: cyberpunkSurface.cyan }} />
        </View>
      </View>
    ) : (
      header
    );

  return (
    <SystemThemeContext.Provider value={theme}>
      <SafeAreaView
        style={[styles.safe, cyberpunk && { backgroundColor: cyberpunkSurface.canvas }]}
        edges={hasBar ? edges.filter((edge) => edge !== 'bottom') : edges}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {scroll ? (
            <ScrollView
              ref={scrollRef}
              contentContainerStyle={[styles.content, box]}
              keyboardShouldPersistTaps="handled"
              refreshControl={
                onRefresh ? (
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    tintColor={colors.fgAccent}
                    colors={[palette.wine[500]]}
                    progressBackgroundColor={colors.raised}
                  />
                ) : undefined
              }
            >
              <Animated.View entering={FadeInDown.duration(320)} style={{ gap: spacing[4] }}>
                {themedHeader}
                {children}
              </Animated.View>
            </ScrollView>
          ) : (
            <View style={[styles.content, box, { flex: 1, paddingBottom: 0 }]}>
              {themedHeader}
              {children}
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SystemThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: {
    width: '100%',
    alignSelf: 'center',
    padding: spacing[4],
    paddingBottom: spacing[12],
    gap: spacing[4],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing[3],
    paddingBottom: spacing[1],
  },
});
