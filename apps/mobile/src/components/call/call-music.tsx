import { controlCampaignMusic, type CampaignMusic } from '@codexveil/database';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useRealtimeRefresh } from '@/lib/hooks';
import { getSupabase, siteUrl } from '@/lib/supabase';
import { colors, radii, spacing } from '@/lib/theme';

type Status =
  | 'ok'
  | 'sem_premium'
  | 'sem_aparelho'
  | 'reconectar'
  | 'nao_conectado'
  | 'nao_liberado'
  | 'ocupado';

interface MusicState {
  ligado: boolean;
  conectado?: boolean;
  status?: Status;
  mestre?: boolean;
  musica?: CampaignMusic | null;
}

const NOTICE: Record<Exclude<Status, 'ok'>, string> = {
  nao_conectado: 'Conecte o seu Spotify Premium pelo site para ouvir junto com a mesa.',
  sem_premium: 'O Spotify só deixa tocar por aqui com conta Premium. A mesa segue normal sem ela.',
  sem_aparelho: 'Abra o Spotify neste ou noutro aparelho, dê um play e toque em “Sincronizar”.',
  reconectar: 'O Spotify pediu para conectar de novo, pelo site.',
  nao_liberado: 'A sua conta do Spotify ainda não foi liberada para este app. Fale com o mestre.',
  ocupado: 'O Spotify não respondeu agora. Toque em “Sincronizar” em instantes.',
};

async function call<T>(path: string, body?: unknown): Promise<T> {
  const token = (await getSupabase().auth.getSession()).data.session?.access_token ?? '';
  const response = await fetch(`${siteUrl}/api/spotify/${path}`, {
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
  });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? 'O Spotify não respondeu agora.');
  return data;
}

/**
 * Música da mesa na Call do app: a mesma do site. Cada pessoa toca na própria conta do Spotify, pelo
 * servidor do site, que guarda a conexão. O app nunca recebe o token.
 */
export function CallMusic({ roomId }: { roomId: string }) {
  const [campaignId, setCampaignId] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void getSupabase()
      .from('call_rooms')
      .select('campaign_id')
      .eq('id', roomId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setCampaignId(data?.campaign_id ?? null);
      });
    return () => {
      active = false;
    };
  }, [roomId]);
  return campaignId ? <TableMusic campaignId={campaignId} /> : null;
}

function TableMusic({ campaignId }: { campaignId: string }) {
  const toast = useToast();
  const [state, setState] = useState<MusicState | null>(null);
  const [status, setStatus] = useState<Status>('nao_conectado');
  const [busy, setBusy] = useState(false);
  /** Tocando nesta conta por causa da mesa: só então faz sentido mandar parar. */
  const sounding = useRef(false);

  const load = useCallback(async () => {
    try {
      const next = await call<MusicState>(`estado?campanha=${campaignId}`);
      setState(next);
      setStatus((current) =>
        !next.conectado
          ? 'nao_conectado'
          : current === 'nao_conectado'
            ? (next.status ?? 'ok')
            : current,
      );
    } catch {
      // Sem rede: a próxima mudança tenta de novo. A mesa segue.
    }
  }, [campaignId]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  useRealtimeRefresh(
    `musica:${campaignId}`,
    [{ table: 'campaign_music', filter: `campaign_id=eq.${campaignId}` }],
    () => void load(),
  );

  const music = state?.musica ?? null;
  const connected = state?.conectado ?? false;
  const playing = music?.state === 'tocando';
  const moment = music ? `${music.runId}:${music.state}` : null;

  const sync = useCallback(
    async (stop = false) => {
      setBusy(true);
      try {
        const result = await call<{ status: Status; musica: CampaignMusic | null }>('sincronizar', {
          campanha: campaignId,
          parar: stop,
        });
        if (!stop) setStatus(result.status);
        sounding.current = !stop && result.status === 'ok' && result.musica?.state === 'tocando';
      } catch {
        if (!stop) setStatus('ocupado');
      } finally {
        setBusy(false);
      }
    },
    [campaignId],
  );
  useEffect(() => {
    if (!connected || (!playing && !sounding.current)) return;
    const timer = setTimeout(() => void sync(!playing), 0);
    return () => clearTimeout(timer);
  }, [connected, moment, playing, sync]);

  // A faixa acabou: relê (vira silêncio) antes de o Spotify emendar outra.
  const left = playing ? music.durationMs - music.positionMs : null;
  useEffect(() => {
    if (left === null) return;
    const timer = setTimeout(() => void load(), Math.max(500, left + 300));
    return () => clearTimeout(timer);
  }, [left, moment, load]);

  // Saiu da Call: a música da mesa para na conta dela.
  useEffect(
    () => () => {
      if (!sounding.current) return;
      sounding.current = false;
      void call('sincronizar', { campanha: campaignId, parar: true }).catch(() => undefined);
    },
    [campaignId],
  );

  if (!state?.ligado || (!music && connected)) return null;

  const control = async (action: 'pausar' | 'retomar' | 'parar') => {
    try {
      await controlCampaignMusic(getSupabase(), campaignId, action);
      await load();
    } catch (cause) {
      toast({ tone: 'danger', title: 'A música não mudou', description: failureMessage(cause) });
    }
  };

  return (
    <View style={styles.card}>
      {music ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${music.title}, de ${music.artist}. Abrir no Spotify`}
          onPress={() => void Linking.openURL(`https://open.spotify.com/track/${music.id}`)}
          style={styles.row}
        >
          {music.coverUrl ? <Image source={{ uri: music.coverUrl }} style={styles.cover} /> : null}
          <View style={{ flex: 1 }}>
            <AppText numberOfLines={1}>{music.title}</AppText>
            <AppText variant="small" numberOfLines={1} style={{ color: colors.fgMuted }}>
              {playing ? 'Tocando' : 'Pausada'} · {music.artist} · Spotify
            </AppText>
          </View>
        </Pressable>
      ) : null}
      {status === 'ok' ? null : (
        <AppText variant="small" style={{ color: '#e8c872' }}>
          {NOTICE[status]}
        </AppText>
      )}
      <View style={styles.row}>
        {state.mestre && music ? (
          <>
            <Button
              label={playing ? 'Pausar para todos' : 'Retomar'}
              compact
              variant="secondary"
              onPress={() => void control(playing ? 'pausar' : 'retomar')}
            />
            <Button label="Parar" compact variant="ghost" onPress={() => void control('parar')} />
          </>
        ) : null}
        {!connected || status === 'reconectar' ? (
          <>
            <Button
              label="Conectar o Spotify"
              compact
              variant="secondary"
              onPress={() => void Linking.openURL(`${siteUrl}/api/spotify/conectar?voltar=/call`)}
            />
            <Button label="Já conectei" compact variant="ghost" onPress={() => void load()} />
          </>
        ) : playing ? (
          <Button
            label="Sincronizar"
            compact
            variant="ghost"
            loading={busy}
            onPress={() => void sync()}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing[2],
    padding: spacing[3],
    backgroundColor: colors.raised,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] },
  cover: { width: 44, height: 44, borderRadius: radii.md },
});
