// Cada peso é importado do próprio arquivo: importar o índice do pacote embutiria todos
// os pesos da família no app (vários MB a mais no APK).
import { Platform } from 'react-native';
import { Alegreya_400Regular } from '@expo-google-fonts/alegreya/400Regular';
import { Alegreya_400Regular_Italic } from '@expo-google-fonts/alegreya/400Regular_Italic';
import { Cinzel_600SemiBold } from '@expo-google-fonts/cinzel/600SemiBold';
import { Cinzel_700Bold } from '@expo-google-fonts/cinzel/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { configureValidationLocale } from '@codexveil/validation';
import { callsEnabled, setupCallMedia } from '@/lib/livekit';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApkCheck } from '@/components/apk-check';
import { UpdateCheck } from '@/components/update-check';
import { CutsceneHost } from '@/components/campaign/cutscene';
import { CampaignDrafts } from '@/components/campaign/campaign-drafts';
import { CampaignShell } from '@/components/campaign/campaign-shell';
import { TableMomentsHost } from '@/components/campaign/table-moments';
import { BookUpdater } from '@/components/book-updater';
import { OfflineBanner } from '@/components/offline-banner';
import { TableRollEffectsHost } from '@/components/dice/table-roll-effects';
import { PushBridge } from '@/components/push-bridge';
import { TavernHost, TavernHeaderButton } from '@/components/tavern/tavern';
import { DialogProvider } from '@/components/ui/dialog';
import { ToastProvider } from '@/components/ui/toast';
import { SessionProvider, useSession } from '@/lib/session';
import { colors, fonts, navigationTheme } from '@/lib/theme';
import { CallInviteListener } from '@/components/call/call-invite-listener';

configureValidationLocale();
setupCallMedia();
void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { status, userId } = useSession();
  const signedIn = status === 'signed-in';

  useEffect(() => {
    if (status !== 'loading') void SplashScreen.hideAsync();
  }, [status]);

  if (status === 'loading') return null;

  return (
    <BookUpdater userId={signedIn ? userId : null}>
      {/* Notificações só existem no aparelho (no navegador a API nativa não existe). */}
      {signedIn && userId && Platform.OS !== 'web' ? <PushBridge userId={userId} /> : null}
      {/* A navegação da campanha emoldura a pilha de telas; fora de uma campanha, não aparece. */}
      <CampaignShell userId={userId ?? ''}>
        <Stack
          screenLayout={({ route, children }) =>
            route.name.startsWith('(app)/campanha/') ||
            route.name.startsWith('(app)/personagem/') ||
            route.name.startsWith('(app)/sessao/') ? (
              <CampaignDrafts>{children}</CampaignDrafts>
            ) : (
              children
            )
          }
          screenOptions={{
            headerStyle: { backgroundColor: colors.raised },
            headerTintColor: colors.fgAccent,
            headerTitleStyle: { fontFamily: fonts.display },
            contentStyle: { backgroundColor: colors.canvas },
            headerBackButtonDisplayMode: 'minimal',
            // A Taverna fica no topo, sem cobrir o conteúdo.
            ...(signedIn ? { headerRight: () => <TavernHeaderButton /> } : {}),
          }}
        >
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(app)/(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="(app)/campanha/[id]/index" options={{ title: 'Campanha' }} />
            <Stack.Screen name="(app)/campanha/[id]/dados" options={{ title: 'Dados' }} />
            <Stack.Screen name="(app)/campanha/[id]/biblioteca" options={{ title: 'Biblioteca' }} />
            <Stack.Screen
              name="(app)/campanha/[id]/criatura/[creatureId]"
              options={{ title: 'Registro' }}
            />
            <Stack.Screen name="(app)/campanha/[id]/item/[itemId]" options={{ title: 'Item' }} />
            <Stack.Screen name="(app)/campanha/[id]/anotacoes" options={{ title: 'Anotações' }} />
            <Stack.Screen name="(app)/campanha/[id]/revelacoes" options={{ title: 'Revelações' }} />
            <Stack.Screen name="(app)/campanha/[id]/mapa" options={{ title: 'Mapa' }} />
            <Stack.Screen name="(app)/campanha/[id]/guia" options={{ title: 'Guia rápido' }} />
            <Stack.Screen
              name="(app)/campanha/[id]/acampamento"
              options={{ title: 'Acampamento' }}
            />
            <Stack.Screen name="(app)/campanha/[id]/jogo" options={{ title: 'Jogo' }} />
            <Stack.Screen name="(app)/campanha/[id]/quadro" options={{ title: 'Quadro' }} />
            <Stack.Screen name="(app)/campanha/[id]/momentos" options={{ title: 'Momentos' }} />
            <Stack.Screen name="(app)/campanha/[id]/convites" options={{ title: 'Convites' }} />
            <Stack.Screen
              name="(app)/campanha/[id]/configuracoes"
              options={{ title: 'Configurações' }}
            />
            <Stack.Screen name="(app)/guia" options={{ title: 'Guia do sistema' }} />
            <Stack.Screen name="(app)/livros" options={{ title: 'Meus livros' }} />
            <Stack.Screen
              name="(app)/campanha/nova"
              options={{ title: 'Nova campanha', presentation: 'modal' }}
            />
            <Stack.Screen name="(app)/convite" options={{ title: 'Convite' }} />
            <Stack.Screen name="(app)/personagem/[id]" options={{ title: 'Ficha' }} />
            <Stack.Screen
              name="(app)/personagem/novo"
              options={{ title: 'Novo personagem', presentation: 'modal' }}
            />
            <Stack.Screen name="(app)/sessao/[id]/index" options={{ title: 'Sessão' }} />
            <Stack.Screen name="(app)/call/[slug]" options={{ title: 'Call' }} />
            <Stack.Screen name="spotify" options={{ title: 'Spotify' }} />
            <Stack.Screen name="(app)/festa/index" options={{ title: 'Modo Festa' }} />
            <Stack.Screen name="(app)/festa/[id]" options={{ title: 'Modo Festa' }} />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)/entrar" options={{ headerShown: false }} />
            <Stack.Screen name="(auth)/cadastro" options={{ title: 'Criar conta' }} />
            <Stack.Screen name="(auth)/recuperar-senha" options={{ title: 'Recuperar senha' }} />
          </Stack.Protected>
        </Stack>
      </CampaignShell>
      <OfflineBanner />
      <ApkCheck />
      <UpdateCheck />
      {signedIn && userId ? <TableMomentsHost userId={userId} /> : null}
      {signedIn && userId ? <TableRollEffectsHost userId={userId} /> : null}
      {signedIn && userId ? <CutsceneHost userId={userId} /> : null}
      {signedIn && userId ? <TavernHost userId={userId} /> : null}
      {signedIn && userId && callsEnabled ? <CallInviteListener userId={userId} /> : null}
    </BookUpdater>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Cinzel_600SemiBold,
    Cinzel_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Alegreya_400Regular,
    Alegreya_400Regular_Italic,
  });

  // Sem as fontes (falha de leitura), o app segue com as fontes do sistema.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navigationTheme}>
        <SessionProvider>
          <ToastProvider>
            <DialogProvider>
              <StatusBar style="light" />
              <RootNavigator />
            </DialogProvider>
          </ToastProvider>
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
