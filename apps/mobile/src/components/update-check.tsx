import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';

/** Intervalo mínimo entre duas procuras (o app volta ao primeiro plano toda hora). */
const EVERY_MS = 10 * 60 * 1000;

/**
 * Atualização automática que não depende de fechar e abrir o app duas vezes (2026-12-20). Por
 * padrão o expo-updates baixa a novidade ao abrir e só usa na próxima abertura; quem deixa o app
 * em segundo plano ficava dias com a versão velha. Aqui, ao abrir e ao voltar ao primeiro plano,
 * o app procura, baixa e pergunta se pode reiniciar. O botão "Procurar atualização" do Perfil
 * continua existindo.
 */
export function UpdateCheck() {
  const last = useRef(0);
  const asked = useRef(false);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    const check = async () => {
      const now = Date.now();
      if (asked.current || now - last.current < EVERY_MS) return;
      last.current = now;
      try {
        const result = await Updates.checkForUpdateAsync();
        if (!result.isAvailable) return;
        const fetched = await Updates.fetchUpdateAsync();
        if (!fetched.isNew || asked.current) return;
        asked.current = true;
        Alert.alert(
          'Atualização pronta',
          'Uma versão nova do Codexveil foi baixada. Reiniciar agora leva alguns segundos; o que já foi salvo continua salvo.',
          [
            { text: 'Depois', style: 'cancel' },
            { text: 'Reiniciar', onPress: () => void Updates.reloadAsync() },
          ],
        );
      } catch {
        // Sem rede ou servidor fora: tenta de novo na próxima volta ao app.
      }
    };
    void check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => subscription.remove();
  }, []);
  return null;
}
