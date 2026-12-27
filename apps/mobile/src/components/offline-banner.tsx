import { WifiOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { connection, useOffline } from '@/lib/connection';
import { colors, fonts, spacing } from '@/lib/theme';

/**
 * Faixa no pé de qualquer tela enquanto o servidor não responde. Ela empurra o conteúdo em vez de
 * cobrir os botões, some sozinha e as telas recarregam o que faltou.
 */
export function OfflineBanner() {
  const offline = useOffline();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!offline) return;
    // Em segundo plano o Android segura os temporizadores: ao voltar, confere na hora.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void connection.check();
    });
    return () => subscription.remove();
  }, [offline]);

  if (!offline) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.banner, { paddingBottom: insets.bottom + spacing[2] }]}
    >
      <WifiOff size={18} color="#E6BE74" />
      <View style={{ flex: 1 }}>
        <AppText style={styles.title}>Sem conexão</AppText>
        <AppText variant="small">
          O que já está na tela continua aqui. Tentando de novo sozinho.
        </AppText>
      </View>
      <Button
        label="Tentar agora"
        compact
        variant="secondary"
        loading={busy}
        onPress={() => {
          setBusy(true);
          void connection.check().finally(() => setBusy(false));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
    backgroundColor: colors.raised,
    borderTopWidth: 1,
    borderTopColor: 'rgba(217, 165, 74, 0.5)',
  },
  title: { fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 20 },
});
