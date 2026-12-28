import {
  getCampaign,
  getCampaignTurn,
  listCampaignHandouts,
  signedFileUrls,
  listCharacterResources,
  signedMediaUrls,
  type CampaignHandout,
} from '@codexveil/database';
import {
  isHpCritical,
  chapterLabel,
  startedChapter,
  type Chapter,
  type EffectsLevel,
} from '@codexveil/domain';
import { Image } from 'expo-image';
import { router, usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SpeechBalloon } from '@/components/campaign/speech-balloon';
import { Button } from '@/components/ui/button';
import { FileLink } from '@/components/ui/file-link';
import { AppText } from '@/components/ui/primitives';
import { useEffectsLevel } from '@/lib/effects';
import { useRealtimeRefresh } from '@/lib/hooks';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, radii, spacing } from '@/lib/theme';

/** Lembrete de regra quando o personagem cai, por sistema (o mesmo do site). */
const DOWN_HINT: Record<string, string> = {
  dnd5e: 'No seu turno, faça um teste de resistência contra a morte.',
  tormenta20: 'Você está sangrando: no início do seu turno, faça um teste de Constituição.',
  ordem2: 'Faça o teste de lesão (Físico + Vigor) na ficha.',
  assimilacao: 'A Saúde chegou ao fim. Fale com o mestre sobre o destino do personagem.',
  'cyberpunk-red': 'Mortalmente ferido: faça o Teste de Morte na ficha no início de cada turno.',
  'som-das-seis': 'No início do turno, role a morte na ficha: 1 ou 6 volta com 1 PV.',
};

type Moment =
  | { kind: 'turn'; name: string }
  | { kind: 'down'; name: string }
  | { kind: 'handout'; handout: CampaignHandout; imageUrl: string | null; fileUrl: string | null }
  | { kind: 'chapter'; chapter: Chapter }
  | { kind: 'scene'; name: string };

/** De que campanha é a ficha, a sessão ou a Call aberta. */
async function campaignOfRoute(kind: string, id: string): Promise<string | null> {
  const client = getSupabase();
  const { data } =
    kind === 'personagem'
      ? await client.from('characters').select('campaign_id').eq('id', id).maybeSingle()
      : kind === 'sessao'
        ? await client.from('sessions').select('campaign_id').eq('id', id).maybeSingle()
        : await client.from('call_rooms').select('campaign_id').eq('slug', id).maybeSingle();
  return data?.campaign_id ?? null;
}

/** Campanha do momento: da rota da campanha ou da ficha, sessão ou Call aberta. */
export function useCurrentCampaignId(): string | null {
  const pathname = usePathname();
  const campaignMatch = /^\/campanha\/([0-9a-f-]{36})/.exec(pathname);
  const route = /^\/(personagem|sessao|call)\/([^/]+)/.exec(pathname);
  const kind = route?.[1] ?? null;
  const id = route?.[2] ?? null;
  const key = kind && id && id !== 'novo' ? `${kind}/${id}` : null;
  const [found, setFound] = useState<{ key: string; campaign: string | null }>({
    key: '',
    campaign: null,
  });

  useEffect(() => {
    if (!key || !kind || !id || found.key === key) return;
    let active = true;
    campaignOfRoute(kind, id)
      .then((campaign) => {
        if (active) setFound({ key, campaign });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [key, kind, id, found.key]);

  if (campaignMatch) return campaignMatch[1]!;
  return key && found.key === key ? found.campaign : null;
}

/**
 * Momentos da mesa no app, montados uma vez na raiz: valem nas telas da campanha e na ficha de
 * um personagem dela. Só para jogadores, em campanha ativa (como no site).
 */
export function TableMomentsHost({ userId }: { userId: string }) {
  const campaignId = useCurrentCampaignId();
  const [campaign, setCampaign] = useState<{
    id: string;
    systemId: string;
    player: boolean;
  } | null>(null);

  useEffect(() => {
    if (!campaignId || campaign?.id === campaignId) return;
    let active = true;
    getCampaign(getSupabase(), campaignId, userId)
      .then((loaded) => {
        if (!active || !loaded) return;
        setCampaign({
          id: loaded.id,
          systemId: loaded.systemId,
          player: loaded.role !== 'gm' && loaded.status === 'active',
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [campaignId, campaign?.id, userId]);

  if (!campaignId || campaign?.id !== campaignId || !campaign.player) return null;
  return (
    <TableMoments
      key={campaign.id}
      campaignId={campaign.id}
      userId={userId}
      systemId={campaign.systemId}
    />
  );
}

/**
 * "Sua vez!" quando o turno chega ao personagem, a revelação nova do mestre, o aviso quando o
 * personagem cai a 0 PV, o capítulo quando o mestre começa uma sessão e o nome do lugar quando o
 * mestre troca o mapa ativo. Cada um aparece uma vez, na mudança (não ao abrir). Também a borda
 * vermelha enquanto o personagem está com PV crítico.
 */
function TableMoments({
  campaignId,
  userId,
  systemId,
}: {
  campaignId: string;
  userId: string;
  systemId: string;
}) {
  const level = useEffectsLevel();
  const [moment, setMoment] = useState<Moment | null>(null);
  const characters = useRef<{ id: string; name: string }[] | null>(null);
  const lastTurn = useRef<string | null | undefined>(undefined);
  const downBefore = useRef<Map<string, boolean>>(new Map());
  const seenHandouts = useRef<Set<string> | null>(null);
  const sessionStatus = useRef<Map<string, string> | null>(null);
  const activeMap = useRef<string | null | undefined>(undefined);
  const [critical, setCritical] = useState(false);

  const loadCharacters = useCallback(async () => {
    if (characters.current) return characters.current;
    const { data } = await getSupabase()
      .from('characters')
      .select('id, name')
      .eq('campaign_id', campaignId)
      .eq('owner_id', userId);
    characters.current = data ?? [];
    return characters.current;
  }, [campaignId, userId]);

  const checkTurn = useCallback(async () => {
    const own = await loadCharacters();
    const turn = await getCampaignTurn(getSupabase(), campaignId).catch(() => null);
    const active = turn?.status === 'active' ? (turn.activeCharacterId ?? null) : null;
    const previous = lastTurn.current;
    lastTurn.current = active;
    if (previous === undefined || active === previous || !active) return;
    const mine = own.find((entry) => entry.id === active);
    if (mine) setMoment({ kind: 'turn', name: mine.name });
  }, [campaignId, loadCharacters]);

  const checkHealth = useCallback(async () => {
    const own = await loadCharacters();
    let low = false;
    for (const character of own) {
      const resources = await listCharacterResources(getSupabase(), character.id).catch(() => []);
      const health = resources.find((resource) => resource.display === 'health');
      const down = Boolean(health && (health.max ?? 0) > 0 && health.current <= 0);
      if (health && isHpCritical(health.current, health.max)) low = true;
      const before = downBefore.current.get(character.id);
      downBefore.current.set(character.id, down);
      if (before === false && down) setMoment({ kind: 'down', name: character.name });
    }
    setCritical(low);
  }, [loadCharacters]);

  const checkSessions = useCallback(async () => {
    const { data } = await getSupabase()
      .from('sessions')
      .select('id, number, title, status, recap')
      .eq('campaign_id', campaignId);
    const sessions = data ?? [];
    const chapter = startedChapter(sessionStatus.current, sessions);
    sessionStatus.current = new Map(sessions.map((session) => [session.id, session.status]));
    if (chapter) setMoment({ kind: 'chapter', chapter });
  }, [campaignId]);

  const checkScene = useCallback(async () => {
    const { data } = await getSupabase()
      .from('session_maps')
      .select('id, name')
      .eq('campaign_id', campaignId)
      .eq('is_active', true)
      .maybeSingle();
    const previous = activeMap.current;
    activeMap.current = data?.id ?? null;
    if (previous === undefined || !data || data.id === previous) return;
    setMoment((current) =>
      current && current.kind !== 'turn' ? current : { kind: 'scene', name: data.name },
    );
  }, [campaignId]);

  const checkHandouts = useCallback(async () => {
    const client = getSupabase();
    const handouts = (await listCampaignHandouts(client, campaignId).catch(() => [])).filter(
      (handout) => handout.isRevealed,
    );
    if (!seenHandouts.current) {
      seenHandouts.current = new Set(handouts.map((handout) => handout.id));
      return;
    }
    const fresh = handouts.find((handout) => !seenHandouts.current!.has(handout.id));
    for (const handout of handouts) seenHandouts.current.add(handout.id);
    if (!fresh) return;
    const urls = fresh.imagePath
      ? await signedMediaUrls(client, [fresh.imagePath]).catch(() => ({}))
      : {};
    const files: Record<string, string> = fresh.filePath
      ? await signedFileUrls(client, [fresh.filePath]).catch(() => ({}))
      : {};
    setMoment({
      kind: 'handout',
      handout: fresh,
      imageUrl: fresh.imagePath
        ? ((urls as Record<string, string>)[fresh.imagePath] ?? null)
        : null,
      fileUrl: fresh.filePath ? (files[fresh.filePath] ?? null) : null,
    });
  }, [campaignId]);

  useEffect(() => {
    void checkTurn();
    void checkHealth();
    void checkHandouts();
    void checkSessions();
    void checkScene();
  }, [checkTurn, checkHealth, checkHandouts, checkSessions, checkScene]);

  useRealtimeRefresh(
    `app-momentos-turno:${campaignId}`,
    [{ table: 'campaign_turns', filter: `campaign_id=eq.${campaignId}` }],
    () => void checkTurn(),
  );
  useRealtimeRefresh(
    `app-momentos-vida:${campaignId}`,
    [{ table: 'character_resources' }],
    () => void checkHealth(),
  );
  useRealtimeRefresh(
    `app-momentos-revelacoes:${campaignId}`,
    [{ table: 'campaign_handouts', filter: `campaign_id=eq.${campaignId}` }],
    () => void checkHandouts(),
  );
  useRealtimeRefresh(
    `app-momentos-sessoes:${campaignId}`,
    [{ table: 'sessions', filter: `campaign_id=eq.${campaignId}` }],
    () => void checkSessions(),
  );
  useRealtimeRefresh(
    `app-momentos-cena:${campaignId}`,
    [{ table: 'session_maps', filter: `campaign_id=eq.${campaignId}` }],
    () => void checkScene(),
  );

  // "Sua vez" e a troca de cena somem sozinhos; os outros esperam a pessoa fechar.
  useEffect(() => {
    if (moment?.kind !== 'turn' && moment?.kind !== 'scene') return;
    const timer = setTimeout(() => setMoment(null), moment.kind === 'turn' ? 2600 : 3200);
    return () => clearTimeout(timer);
  }, [moment]);

  return (
    <>
      {critical && moment?.kind !== 'down' ? <CriticalVignette level={level} /> : null}
      {moment ? (
        <MomentView
          moment={moment}
          level={level}
          close={() => setMoment(null)}
          campaignId={campaignId}
          systemId={systemId}
        />
      ) : null}
    </>
  );
}

/** Entrada do momento: aparece com escala e esmaecimento (parado com efeitos desligados). */
function useEntrance(level: EffectsLevel) {
  const [value] = useState(() => new Animated.Value(level === 'off' ? 1 : 0));
  useEffect(() => {
    if (level === 'off') return;
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: level === 'full' ? 420 : 220,
      easing: Easing.out(Easing.back(1.4)),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [value, level]);
  return {
    opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
  };
}

/** Borda vermelha que pulsa enquanto o personagem está com até 25% do PV. */
function CriticalVignette({ level }: { level: EffectsLevel }) {
  const [pulse] = useState(() => new Animated.Value(0.6));
  useEffect(() => {
    if (level === 'off') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, level]);
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.vignette, { opacity: pulse }]}
    />
  );
}

function MomentView({
  moment,
  level,
  close,
  campaignId,
  systemId,
}: {
  moment: Moment;
  level: EffectsLevel;
  close: () => void;
  campaignId: string;
  systemId: string;
}) {
  const entrance = useEntrance(level);

  if (moment.kind === 'scene' || moment.kind === 'turn')
    return (
      <View pointerEvents="none" style={styles.bannerLayer}>
        <Animated.View
          style={[styles.banner, entrance]}
          accessibilityLiveRegion={moment.kind === 'turn' ? 'assertive' : 'polite'}
        >
          <AppText style={styles.bannerTitle}>
            {moment.kind === 'turn' ? '⚔ Sua vez!' : `⌖ ${moment.name}`}
          </AppText>
          {moment.kind === 'turn' ? (
            <AppText variant="small">{moment.name}</AppText>
          ) : (
            <AppText variant="small">O mestre trocou a cena</AppText>
          )}
        </Animated.View>
      </View>
    );

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={close}
        accessibilityLabel="Fechar"
        accessibilityRole="button"
      />
      <Animated.View style={[styles.card, entrance]} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={{ gap: spacing[3] }}>
          {moment.kind === 'chapter' ? (
            <>
              <AppText variant="eyebrow">{chapterLabel(moment.chapter)}</AppText>
              <AppText variant="display">{moment.chapter.title}</AppText>
              {moment.chapter.previousRecap ? (
                <>
                  <AppText variant="eyebrow">Anteriormente…</AppText>
                  <AppText variant="muted" numberOfLines={8}>
                    {moment.chapter.previousRecap}
                  </AppText>
                </>
              ) : null}
              <Button label="Começar" onPress={close} />
            </>
          ) : null}

          {moment.kind === 'down' ? (
            <>
              <AppText style={styles.downIcon} accessibilityElementsHidden>
                ♥
              </AppText>
              <AppText variant="title">{moment.name} caiu</AppText>
              {DOWN_HINT[systemId] ? (
                <AppText variant="muted">{DOWN_HINT[systemId]}</AppText>
              ) : null}
              <Button label="Entendi" variant="secondary" onPress={close} />
            </>
          ) : null}

          {moment.kind === 'handout' ? (
            <>
              <AppText variant="eyebrow">
                {moment.handout.speechColor ? 'Alguém fala com você' : 'O mestre revelou'}
              </AppText>
              {moment.handout.speechColor ? null : (
                <AppText variant="title">{moment.handout.title}</AppText>
              )}
              {moment.imageUrl ? (
                <Image
                  source={{ uri: moment.imageUrl }}
                  contentFit="contain"
                  style={styles.image}
                  accessibilityIgnoresInvertColors
                />
              ) : null}
              {moment.handout.filePath ? (
                <FileLink
                  name={moment.handout.fileName ?? moment.handout.title}
                  url={moment.fileUrl ?? undefined}
                />
              ) : null}
              {moment.handout.speechColor ? (
                <SpeechBalloon speaker={moment.handout.title} color={moment.handout.speechColor}>
                  {moment.handout.body}
                </SpeechBalloon>
              ) : moment.handout.body && moment.handout.body !== moment.handout.title ? (
                <AppText variant="muted" numberOfLines={8}>
                  {moment.handout.body}
                </AppText>
              ) : null}
              <Button
                label="Abrir revelações"
                onPress={() => {
                  close();
                  router.push({
                    pathname: '/campanha/[id]/revelacoes',
                    params: { id: campaignId },
                  });
                }}
              />
              <Button label="Fechar" variant="ghost" onPress={close} />
            </>
          ) : null}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  vignette: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 6,
    borderColor: colors.danger,
    borderRadius: 4,
  },
  bannerLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    alignItems: 'center',
    marginHorizontal: spacing[4],
    gap: 4,
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[4],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.fgAccent,
    backgroundColor: colors.raised,
  },
  bannerTitle: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 36,
    textAlign: 'center',
    color: colors.fgAccent,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing[4],
  },
  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '85%',
    padding: spacing[5],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  downIcon: { fontSize: 44, color: colors.danger, textAlign: 'center' },
  image: { width: '100%', height: 240, borderRadius: radii.md },
});
