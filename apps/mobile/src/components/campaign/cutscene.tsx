import { controlCutscene, getCampaign, type Cutscene } from '@codexveil/database';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Clapperboard, Pause, Play, Square, Volume2, VolumeX, X } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Modal, Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CutsceneFrame, type CutsceneClock } from '@/components/campaign/cutscene-frame';
import { useCurrentCampaignId } from '@/components/campaign/table-moments';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useRealtimeRefresh } from '@/lib/hooks';
import { getSupabase, siteUrl } from '@/lib/supabase';
import { colors, fonts, radii, spacing } from '@/lib/theme';

type LiveCutscene = Omit<Cutscene, 'objectKey'> & { url: string };

async function fetchCutscene(
  campaignId: string,
): Promise<{ cutscene: LiveCutscene; clock: CutsceneClock } | null> {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  const before = Date.now();
  const response = await fetch(`${siteUrl}/api/cutscene?campanha=${campaignId}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error(`cutscene ${response.status}`);
  const { cutscene } = (await response.json()) as { cutscene: LiveCutscene | null };
  if (!cutscene) return null;
  return {
    cutscene,
    // A posição valia mais ou menos no meio da ida e volta do pedido.
    clock: {
      state: cutscene.state,
      position: cutscene.position,
      at: (before + Date.now()) / 2,
    },
  };
}

/** Cutscene em qualquer tela da campanha (também na ficha, na sessão e na Call dela). */
export function CutsceneHost({ userId }: { userId: string }) {
  const campaignId = useCurrentCampaignId();
  const [campaign, setCampaign] = useState<{ id: string; isGm: boolean } | null>(null);
  useEffect(() => {
    if (!campaignId || campaign?.id === campaignId) return;
    let active = true;
    getCampaign(getSupabase(), campaignId, userId)
      .then((loaded) => {
        if (active && loaded) setCampaign({ id: loaded.id, isGm: loaded.role === 'gm' });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [campaignId, campaign?.id, userId]);
  if (!campaignId || campaign?.id !== campaignId) return null;
  return <CampaignCutscene key={campaign.id} campaignId={campaign.id} isGm={campaign.isGm} />;
}

function CampaignCutscene({ campaignId, isGm }: { campaignId: string; isGm: boolean }) {
  const [scene, setScene] = useState<LiveCutscene | null>(null);
  const [clock, setClock] = useState<CutsceneClock | null>(null);
  const [closedRun, setClosedRun] = useState<string | null>(null);
  /** Já acabou neste aparelho: não reabre nos segundos até o banco também encerrar. */
  const [endedRun, setEndedRun] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  const refresh = useCallback(async () => {
    try {
      const current = await fetchCutscene(campaignId);
      setClock(current?.clock ?? null);
      // O endereço assinado muda a cada pedido: trocar recomeçaria o vídeo.
      setScene((previous) =>
        current && previous?.runId === current.cutscene.runId
          ? { ...current.cutscene, url: previous.url }
          : (current?.cutscene ?? null),
      );
    } catch {
      // Sem rede: o próximo aviso do tempo real (ou a volta ao app) tenta de novo.
    }
  }, [campaignId]);
  useRealtimeRefresh(
    `app-cutscene:${campaignId}`,
    [{ table: 'campaign_cutscenes', filter: `campaign_id=eq.${campaignId}` }],
    () => void refresh(),
  );

  if (!scene || !clock || endedRun === scene.runId) return null;
  if (closedRun === scene.runId)
    return (
      <View style={[styles.reopen, { bottom: insets.bottom + spacing[4] }]}>
        <Clapperboard size={18} color={colors.fgAccent} />
        <AppText variant="small" style={{ flexShrink: 1 }}>
          A cutscene ainda está passando
        </AppText>
        <Button compact label="Voltar ao vídeo" onPress={() => setClosedRun(null)} />
      </View>
    );
  return (
    <CutsceneScreen
      key={scene.runId}
      campaignId={campaignId}
      isGm={isGm}
      scene={scene}
      clock={clock}
      onClose={() => setClosedRun(scene.runId)}
      onEnded={() => setEndedRun(scene.runId)}
      onCommand={() => void refresh()}
    />
  );
}

/**
 * Vídeo em tela cheia, na posição da mesa. Pausar, continuar e encerrar do mestre valem para todos;
 * fechar vale só para este aparelho.
 */
function CutsceneScreen({
  campaignId,
  isGm,
  scene,
  clock,
  onClose,
  onEnded,
  onCommand,
}: {
  campaignId: string;
  isGm: boolean;
  scene: LiveCutscene;
  clock: CutsceneClock;
  onClose: () => void;
  onEnded: () => void;
  onCommand: () => void;
}) {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [sound, setSound] = useState(true);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [controls, setControls] = useState(true);
  const [foreground, setForeground] = useState(true);
  const paused = clock.state === 'pausada';

  // Deita a tela para o vídeo; ao sair, volta a seguir o aparelho.
  useEffect(() => {
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(
      () => undefined,
    );
    const subscription = AppState.addEventListener('change', (next) =>
      setForeground(next === 'active'),
    );
    return () => {
      subscription.remove();
      void ScreenOrientation.unlockAsync().catch(() => undefined);
    };
  }, []);
  // Os botões somem sozinhos enquanto o vídeo toca; tocar na tela traz de volta.
  useEffect(() => {
    if (!controls || paused || !ready) return;
    const timer = setTimeout(() => setControls(false), 4000);
    return () => clearTimeout(timer);
  }, [controls, paused, ready]);

  const send = (action: 'pausar' | 'retomar' | 'encerrar') =>
    controlCutscene(getSupabase(), campaignId, scene.runId, action);
  const command = async (action: 'pausar' | 'retomar' | 'encerrar') => {
    setBusy(true);
    try {
      await send(action);
      onCommand();
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'O comando não chegou à mesa',
        description: failureMessage(error),
      });
    } finally {
      setBusy(false);
    }
  };
  const turnSoundOn = () => {
    setSoundBlocked(false);
    setSound(true);
  };

  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['landscape', 'portrait']}
      onRequestClose={onClose}
    >
      <StatusBar hidden />
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CutsceneFrame
          url={scene.url}
          duration={scene.duration}
          clock={clock}
          sound={sound && foreground && !soundBlocked}
          onEvent={(event) => {
            if (event === 'pronto') setReady(true);
            if (event === 'mudo') setSoundBlocked(true);
            if (event === 'falhou') setFailed(true);
            if (event === 'fim') {
              // O mestre encerra para a mesa: quem entrar agora não reabre um vídeo acabado.
              if (isGm) void send('encerrar').catch(() => undefined);
              onEnded();
            }
          }}
        />
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setControls((shown) => !shown)}
          accessibilityRole="button"
          accessibilityLabel="Mostrar ou esconder os botões do vídeo"
        />
        <View pointerEvents="box-none" style={styles.center}>
          {failed ? (
            <AppText style={styles.notice}>
              Este aparelho não conseguiu abrir o vídeo. Feche e continue na mesa; os outros seguem
              assistindo.
            </AppText>
          ) : !ready ? (
            <AppText style={styles.notice}>Começando…</AppText>
          ) : paused ? (
            <AppText style={styles.notice}>
              {isGm ? 'Pausado para todos' : 'O mestre pausou'}
            </AppText>
          ) : null}
          {soundBlocked ? (
            <Button
              label="Tocar para ligar o som"
              icon={<Volume2 size={20} color={colors.primaryFg} />}
              onPress={turnSoundOn}
            />
          ) : null}
        </View>
        {controls || paused || failed || !ready ? (
          <View
            style={[
              styles.controls,
              {
                paddingBottom: insets.bottom + spacing[3],
                paddingLeft: insets.left + spacing[3],
                paddingRight: insets.right + spacing[3],
              },
            ]}
          >
            {isGm ? (
              <>
                <Button
                  compact
                  loading={busy}
                  label={paused ? 'Continuar para todos' : 'Pausar para todos'}
                  icon={
                    paused ? (
                      <Play size={16} color={colors.primaryFg} />
                    ) : (
                      <Pause size={16} color={colors.primaryFg} />
                    )
                  }
                  onPress={() => void command(paused ? 'retomar' : 'pausar')}
                />
                <Button
                  compact
                  variant="secondary"
                  loading={busy}
                  label="Encerrar para todos"
                  icon={<Square size={16} color={colors.fg} />}
                  onPress={() => void command('encerrar')}
                />
              </>
            ) : null}
            <Button
              compact
              variant="secondary"
              label={sound && !soundBlocked ? 'Sem som' : 'Ligar som'}
              icon={
                sound && !soundBlocked ? (
                  <Volume2 size={16} color={colors.fg} />
                ) : (
                  <VolumeX size={16} color={colors.fg} />
                )
              }
              onPress={() => (sound && !soundBlocked ? setSound(false) : turnSoundOn())}
            />
            <Button
              compact
              variant="secondary"
              label="Fechar só para mim"
              icon={<X size={16} color={colors.fg} />}
              onPress={onClose}
            />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  reopen: {
    position: 'absolute',
    left: spacing[4],
    right: spacing[4],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.raised,
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[4],
    padding: spacing[6],
  },
  notice: {
    fontFamily: fonts.display,
    color: '#fff',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: radii.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
  },
  controls: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing[2],
    paddingTop: spacing[3],
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
});
