import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { LoadingState } from '@/components/ui/states';
import { failureMessage } from '@/lib/errors';
import { spotifyRequest } from '@/lib/spotify';

/** Volta do Spotify (`codexveil://spotify?code=...&state=...`): o servidor confere e guarda. */
export default function SpotifyCallbackScreen() {
  const router = useRouter();
  const { code, state } = useLocalSearchParams<{ code?: string; state?: string }>();
  const [result, setResult] = useState<'working' | 'done' | { problem: string }>(
    code && state
      ? 'working'
      : { problem: 'O Spotify não foi conectado. Nada mudou na sua conta.' },
  );
  // O código do Spotify vale uma vez só.
  const sent = useRef(false);

  useEffect(() => {
    if (!code || !state || sent.current) return;
    sent.current = true;
    spotifyRequest('concluir', { code, state }).then(
      () => setResult('done'),
      (error: unknown) =>
        setResult({
          problem: failureMessage(error, 'Não foi possível concluir. Conecte de novo pelo Perfil.'),
        }),
    );
  }, [code, state]);

  if (result === 'working') return <LoadingState label="Conectando o Spotify…" />;
  return (
    <Screen title={result === 'done' ? 'Spotify conectado' : 'Spotify não conectado'}>
      <AppText>
        {result === 'done'
          ? 'Durante a Call, a música que o mestre escolher toca também no seu Spotify.'
          : result.problem}
      </AppText>
      <Button label="Voltar ao Perfil" onPress={() => router.replace('/perfil')} />
    </Screen>
  );
}
