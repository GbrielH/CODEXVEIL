import { SPOTIFY_CONNECT_STEPS } from '@codexveil/domain';
import { Music } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { AppText, Badge, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import {
  spotifyNotice,
  spotifyRequest,
  startSpotifyConnection,
  type MusicState,
} from '@/lib/spotify';
import { colors, spacing } from '@/lib/theme';

const RULES = [
  'A conexão vale por 180 dias. Depois, é só conectar de novo.',
  'O mestre vê apenas se falta você conectar. Ninguém vê a sua senha nem o que você ouve.',
];

/** Conexão da própria conta com o Spotify, igual ao cartão do site (Perfil e Call). */
export function SpotifyConnect() {
  const userId = useUserId();
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const { data, error, reload } = useAsyncData(
    () => spotifyRequest<MusicState>('estado'),
    `spotify:${userId}`,
  );

  // Quem conectou pelo navegador volta para cá: a situação precisa ser relida.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload]);

  const run = async (action: () => Promise<void>, failure: string) => {
    setBusy(true);
    try {
      await action();
    } catch (cause) {
      toast({ tone: 'danger', title: failure, description: failureMessage(cause) });
    } finally {
      setBusy(false);
    }
  };
  const disconnect = async () => {
    const yes = await confirm({
      title: 'Desconectar o Spotify?',
      message: 'A conexão é apagada do Codexveil. Você pode conectar de novo quando quiser.',
      confirmLabel: 'Desconectar',
    });
    if (!yes) return;
    await run(async () => {
      await spotifyRequest('desconectar', {});
      reload();
      toast({ tone: 'success', title: 'Spotify desconectado.' });
    }, 'Não foi possível desconectar');
  };

  const connected = data?.ligado === true && data.conectado === true;
  const expired = connected && data.status === 'reconectar';

  return (
    <Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Music size={18} color={colors.fgAccent} />
        <AppText variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
          Spotify da mesa
        </AppText>
        {data ? (
          <Badge
            tone={!connected ? 'neutral' : expired ? 'warning' : 'success'}
            label={
              !data.ligado
                ? 'Ainda não ligado'
                : !connected
                  ? 'Desconectado'
                  : expired
                    ? 'Conectar de novo'
                    : 'Conectado'
            }
          />
        ) : null}
      </View>
      <AppText variant="muted">
        Durante a Call, a música que o mestre escolher toca também no seu Spotify.
      </AppText>
      {!data ? (
        error ? (
          <>
            <AppText variant="small">Não deu para ver a sua conexão agora.</AppText>
            <Button label="Tentar de novo" variant="secondary" onPress={reload} />
          </>
        ) : (
          <AppText variant="small">Vendo a conexão com o Spotify…</AppText>
        )
      ) : !data.ligado ? (
        <AppText variant="small">
          Este recurso ainda não foi ligado no site, então não há o que conectar agora. Quando for
          ligado, o botão aparece aqui.
        </AppText>
      ) : (
        <>
          {connected && data.status && data.status !== 'ok' ? (
            <AppText variant="small" style={{ color: '#E6BE74' }}>
              {spotifyNotice[data.status]}
            </AppText>
          ) : null}
          {!connected || expired ? (
            <Button
              label={expired ? 'Conectar de novo' : 'Conectar Spotify Premium'}
              loading={busy}
              onPress={() => void run(startSpotifyConnection, 'O Spotify não abriu')}
            />
          ) : null}
          {connected ? (
            <Button
              label="Desconectar"
              variant="ghost"
              disabled={busy}
              onPress={() => void disconnect()}
            />
          ) : null}
          <View style={{ gap: spacing[1] }}>
            <AppText variant="heading">Passo a passo</AppText>
            <AppText variant="small">
              Cada pessoa da mesa conecta a própria conta, uma vez só.
            </AppText>
            {SPOTIFY_CONNECT_STEPS.map((step, index) => (
              <AppText key={step} variant="small">
                {index + 1}. {step}
              </AppText>
            ))}
          </View>
          <View style={{ gap: spacing[1] }}>
            {RULES.map((rule) => (
              <AppText key={rule} variant="small">
                • {rule}
              </AppText>
            ))}
            <AppText variant="small">
              • Pode mudar em 07/01/2027: as novas regras do Spotify podem levar o recurso a ser
              desligado.
            </AppText>
          </View>
        </>
      )}
      <AppText variant="small">
        Sem o Spotify: quem usa um bot de música no Discord pode entrar no canal de voz e escrever
        “m!p nome da música”. Toca para todos no canal, sem conta Premium.
      </AppText>
    </Card>
  );
}
