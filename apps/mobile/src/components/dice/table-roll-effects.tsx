import { getCampaign, listDiceRolls } from '@codexveil/database';
import { naturalCheck, type NaturalCheck } from '@codexveil/domain';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useCurrentCampaignId } from '@/components/campaign/table-moments';
import { AppText } from '@/components/ui/primitives';
import { useEffectsLevel } from '@/lib/effects';
import { useRealtimeRefresh } from '@/lib/hooks';
import { getSupabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import { CritGlow, CritText, critColor } from './crit-banner';

/** Mais ou menos quando os dados de quem rolou param (o mesmo do site). */
const LANDING_DELAY_MS = 1_400;
const SHOWN_MS = 2_400;
/** Um crítico logo depois do outro: o anterior sai antes de o novo entrar. */
const GAP_MS = 280;
/** Voltando do segundo plano, crítico velho não aparece. */
const RECENT_MS = 20_000;

/** Crítico e falha crítica dos outros em qualquer tela da campanha, a ficha, a sessão e o Quadro também. */
export function TableRollEffectsHost({ userId }: { userId: string }) {
  const campaignId = useCurrentCampaignId();
  const [campaign, setCampaign] = useState<{ id: string; systemId: string } | null>(null);
  useEffect(() => {
    if (!campaignId || campaign?.id === campaignId) return;
    let active = true;
    getCampaign(getSupabase(), campaignId, userId)
      .then((loaded) => {
        if (active && loaded) setCampaign({ id: loaded.id, systemId: loaded.systemId });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [campaignId, campaign?.id, userId]);
  if (!campaignId || campaign?.id !== campaignId) return null;
  return (
    <TableRollEffects
      key={campaign.id}
      campaignId={campaign.id}
      systemId={campaign.systemId}
      userId={userId}
    />
  );
}

function TableRollEffects({
  campaignId,
  systemId,
  userId,
}: {
  campaignId: string;
  systemId: string;
  userId: string;
}) {
  const level = useEffectsLevel();
  const seen = useRef<Set<string> | null>(null);
  const [shown, setShown] = useState<{
    id: string;
    name: string;
    kind: NaturalCheck['kind'];
  } | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);
  const later = (ms: number, task: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      task();
    }, ms);
    timers.current.add(timer);
  };

  const check = async () => {
    const rolls = await listDiceRolls(getSupabase(), campaignId, 8);
    const known = seen.current;
    seen.current = new Set([...(known ?? []), ...rolls.map((roll) => roll.id)]);
    // Na primeira leitura, tudo o que já estava no mural é passado.
    if (!known) return;
    for (const roll of rolls) {
      // Quem rolou já vê o resultado nos próprios dados.
      if (known.has(roll.id) || roll.userId === userId) continue;
      if (Date.now() - Date.parse(roll.createdAt) > RECENT_MS) continue;
      const natural = naturalCheck(roll, systemId);
      if (!natural) continue;
      later(LANDING_DELAY_MS - GAP_MS, () => setShown(null));
      later(LANDING_DELAY_MS, () => {
        setShown({ id: roll.id, name: roll.rollerName, kind: natural.kind });
        later(SHOWN_MS, () => setShown((now) => (now?.id === roll.id ? null : now)));
      });
      return;
    }
  };
  useRealtimeRefresh(
    `efeitos-rolagem-app:${campaignId}`,
    [{ table: 'dice_rolls', filter: `campaign_id=eq.${campaignId}` }],
    () => void check().catch(() => undefined),
  );

  if (!shown) return null;
  return (
    <View style={styles.layer} pointerEvents="none" accessibilityLiveRegion="polite">
      <CritGlow key={`clarao-${shown.id}`} kind={shown.kind} />
      <Animated.View
        key={shown.id}
        {...(level === 'off'
          ? {}
          : { entering: FadeIn.duration(150), exiting: FadeOut.duration(250) })}
        style={[styles.card, { borderColor: critColor(shown.kind) }]}
      >
        <CritText kind={shown.kind} />
        <AppText variant="muted" numberOfLines={2} style={styles.name}>
          {shown.name}
        </AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 50, alignItems: 'center', justifyContent: 'center' },
  card: {
    alignItems: 'center',
    maxWidth: '94%',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 18,
    borderWidth: 2,
    backgroundColor: 'rgba(11, 11, 15, 0.97)',
  },
  name: { textAlign: 'center', color: colors.fgSecondary },
});
