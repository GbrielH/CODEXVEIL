import {
  getCampaign,
  listCampaignCharacters,
  listSessions,
  pickCurrentSession,
  type CampaignDetail,
  type PartyCharacter,
  type SessionSummary,
} from '@codexveil/database';
import { useGlobalSearchParams, useRouter, useSegments, type Href } from 'expo-router';
import { ArrowLeft, Ellipsis, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { SystemSymbol } from '@/components/brand/emblem';
import { IconButton } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { AppText } from '@/components/ui/primitives';
import { BottomBarContext } from '@/components/ui/screen';
import {
  SystemThemeContext,
  cyberpunkSurface,
  themeForSystem,
  useCampaignTheme,
} from '@/components/ui/system-theme';
import {
  campaignPlace,
  destinationHref,
  groupedDestinations,
  knownCampaignNav,
  mainDestinations,
  rememberCampaignNav,
  useKnownCampaignNav,
  type UnsavedWork,
  type CampaignNavInfo,
  type CampaignPlace,
  type Destination,
  type DestinationKey,
} from '@/lib/campaign-nav';
import { useOffline } from '@/lib/connection';
import { useAsyncData } from '@/lib/hooks';
import { SIDE_NAV_SIZE, useLayout } from '@/lib/layout';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, palette, radii, spacing } from '@/lib/theme';
import { FocusedWorkContext } from './campaign-drafts';
import { DestinationGroups, destinationIcons } from './destinations';

/** Resumo que a navegação guarda, a partir do que a tela já carregou. */
export function navInfoOf(
  campaign: CampaignDetail,
  party: PartyCharacter[],
  sessions: SessionSummary[],
  userId: string,
): CampaignNavInfo {
  return {
    name: campaign.name,
    systemId: campaign.systemId,
    isGm: campaign.role === 'gm',
    characterId: party.find((character) => character.ownerId === userId)?.id ?? null,
    sessionId: (pickCurrentSession(sessions) ?? sessions[0])?.id ?? null,
  };
}

/** Vai de um destino a outro; quem chama só diz para onde. */
function useGoTo(
  place: CampaignPlace | null,
  info: CampaignNavInfo | null,
  focusedWork: RefObject<UnsavedWork | null>,
) {
  const router = useRouter();
  const confirm = useConfirm();
  return async (key: DestinationKey | 'campanhas') => {
    if (!place || !info || (key === place.current && !place.detail)) return;
    if (key === 'campanhas') {
      router.dismissTo('/campanhas');
      return;
    }
    const href = destinationHref(key, place.campaignId, info) as Href;
    // Só o push mantém a tela atual. As remoções passam por usePreventRemove.
    if (key !== 'inicio' && (place.current === 'inicio' || place.current === 'jogo')) {
      const work = focusedWork.current;
      if (work && !(await work.canLeave(confirm))) return;
      if (focusedWork.current === work) router.push(href);
    } else {
      router.dismissTo(href);
    }
  };
}

/**
 * Moldura das telas da campanha: a barra do pé no celular e a lateral em tela larga, sempre à vista
 * para trocar de destino sem voltar ao início. Fora de uma campanha, não desenha nada.
 */
export function CampaignShell({ userId, children }: { userId: string; children: ReactNode }) {
  const segments = useSegments() as string[];
  const params = useGlobalSearchParams<{ id?: string; campanha?: string }>();
  const { sideNav } = useLayout();
  const insets = useSafeAreaInsets();
  const found = campaignPlace(segments, params);
  const campaignId = found?.campaignId ?? null;
  const known = useKnownCampaignNav(userId, campaignId);
  // Aberta por um endereço direto (aviso, link): busca o que o Início teria guardado.
  const { settled } = useMissingNav(userId, campaignId);
  const keyboard = useKeyboardOpen();

  // A ficha de outra pessoa não é o destino "Ficha".
  const place: CampaignPlace | null =
    found?.current === 'ficha' && params.id !== known?.characterId
      ? { ...found, current: null }
      : found;
  const focusedWork = useRef<UnsavedWork | null>(null);
  const goTo = useGoTo(place, known, focusedWork);
  // O mestre edita o registro da Biblioteca em tela inteira, sem atalho para sair no meio.
  const editing = place?.detail === true && known?.isGm !== false;
  const visible = place !== null && !editing && (known !== null || !settled);
  const bar = visible && !sideNav;
  const covered = bar && !keyboard;

  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {visible && sideNav ? (
        <CampaignSide
          key={campaignId}
          onExit={() => void goTo('campanhas')}
          campaignId={campaignId as string}
          current={place.current}
          info={known}
          onOpen={(key) => void goTo(key)}
        />
      ) : null}
      <View style={{ flex: 1 }}>
        <BottomBarContext.Provider value={covered}>
          <SafeAreaInsetsContext.Provider
            value={{
              ...insets,
              ...(covered ? { bottom: 0 } : {}),
              ...(visible && sideNav ? { left: 0 } : {}),
            }}
          >
            <FocusedWorkContext.Provider value={focusedWork}>
              <View style={{ flex: 1 }}>{children}</View>
            </FocusedWorkContext.Provider>
          </SafeAreaInsetsContext.Provider>
        </BottomBarContext.Provider>
        {covered ? (
          <CampaignBar
            campaignId={campaignId as string}
            current={place.current}
            info={known}
            onOpen={(key) => void goTo(key)}
          />
        ) : null}
      </View>
    </View>
  );
}

function useMissingNav(userId: string, campaignId: string | null) {
  const { loading, error } = useAsyncData(
    async () => {
      if (!campaignId || knownCampaignNav(userId, campaignId)) return null;
      const client = getSupabase();
      const campaign = await getCampaign(client, campaignId, userId);
      if (!campaign) return null;
      const [party, sessions] = await Promise.all([
        listCampaignCharacters(client, campaignId),
        listSessions(client, campaignId),
      ]);
      rememberCampaignNav(userId, campaignId, navInfoOf(campaign, party, sessions, userId));
      return null;
    },
    `navegacao:${userId}:${campaignId ?? ''}`,
  );
  return { settled: !loading || error !== null };
}

/** Com o teclado aberto a barra sai: o espaço fica para o campo. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const shown = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
}

/** Cores da navegação no tema do sistema da campanha. */
const tone = (cyberpunk: boolean) =>
  cyberpunk
    ? {
        background: cyberpunkSurface.canvas,
        line: cyberpunkSurface.line,
        active: cyberpunkSurface.cyan,
        activeFill: 'rgba(255, 92, 120, 0.20)',
        idle: '#93A8B3',
        radius: radii.sm,
      }
    : {
        background: colors.raised,
        line: colors.line,
        active: colors.fgAccent,
        activeFill: 'rgba(107, 59, 198, 0.38)',
        idle: colors.fgMuted,
        radius: radii.md,
      };

interface NavProps {
  campaignId: string;
  current: DestinationKey | null;
  info: CampaignNavInfo | null;
  onOpen: (key: DestinationKey) => void;
}

function CampaignBar({ campaignId, current, info, onOpen }: NavProps) {
  const insets = useSafeAreaInsets();
  const offline = useOffline();
  const theme = useCampaignTheme(campaignId);
  const look = tone(theme === 'cyberpunk');
  const [more, setMore] = useState(false);
  const main = info ? mainDestinations(info) : [];
  const inMore = current !== null && info !== null && !main.some((item) => item.key === current);
  return (
    <SystemThemeContext.Provider value={theme}>
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Partes da campanha"
        style={[
          styles.bar,
          {
            backgroundColor: look.background,
            borderTopColor: look.line,
            // Sem conexão, a faixa de aviso fica embaixo e já respeita a área segura.
            paddingBottom: (offline ? 0 : insets.bottom) + 6,
          },
        ]}
      >
        <View style={styles.barInner}>
          {main.map((item) => (
            <BarItem
              key={item.key}
              item={item}
              selected={item.key === current}
              look={look}
              onPress={() => onOpen(item.key)}
            />
          ))}
          {info ? (
            <BarItem
              item={{ key: 'inicio', label: 'Mais', hint: 'Todas as partes da campanha' }}
              icon={Ellipsis}
              selected={inMore}
              look={look}
              onPress={() => setMore(true)}
            />
          ) : null}
        </View>
      </View>
      {more && info ? (
        <MoreSheet
          info={info}
          onClose={() => setMore(false)}
          onOpen={(key) => {
            setMore(false);
            onOpen(key);
          }}
        />
      ) : null}
    </SystemThemeContext.Provider>
  );
}

function BarItem({
  item,
  icon,
  selected,
  look,
  onPress,
}: {
  item: Destination;
  icon?: typeof Ellipsis;
  selected: boolean;
  look: ReturnType<typeof tone>;
  onPress: () => void;
}) {
  const Icon = icon ?? destinationIcons[item.key];
  const color = selected ? look.active : look.idle;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={icon ? 'button' : 'tab'}
      accessibilityState={{ selected }}
      accessibilityLabel={item.label}
      accessibilityHint={item.hint}
      style={styles.barItem}
    >
      {({ pressed }) => (
        <>
          <View
            style={[
              styles.barIcon,
              { borderRadius: look.radius },
              (selected || pressed) && { backgroundColor: look.activeFill },
            ]}
          >
            <Icon size={21} color={color} />
          </View>
          <AppText
            style={[styles.barLabel, { color }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {item.label}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

/** Folha com os destinos que não cabem na barra, nos mesmos grupos do Início. */
function MoreSheet({
  info,
  onClose,
  onOpen,
}: {
  info: CampaignNavInfo;
  onClose: () => void;
  onOpen: (key: DestinationKey) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { roomy } = useLayout();
  const look = tone(themeForSystem(info.systemId) === 'cyberpunk');
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.sheetBack}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fechar"
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              maxHeight: height * 0.88 - insets.top,
              maxWidth: roomy ? 720 : undefined,
              backgroundColor: look.background,
              borderColor: look.line,
            },
          ]}
        >
          <View style={styles.sheetTop}>
            <AppText variant="title" accessibilityRole="header" style={{ flex: 1 }}>
              Mais
            </AppText>
            <IconButton
              icon={<X size={20} color={colors.fg} />}
              accessibilityLabel="Fechar"
              onPress={onClose}
            />
          </View>
          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: spacing[4],
              paddingBottom: insets.bottom + spacing[5],
            }}
          >
            <DestinationGroups
              groups={groupedDestinations(info)}
              columns={roomy ? 2 : 1}
              onOpen={onOpen}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Lateral da campanha em tela larga: cabe tudo, então nada fica escondido em "Mais". */
function CampaignSide({
  campaignId,
  current,
  info,
  onOpen,
  onExit,
}: NavProps & { onExit: () => void }) {
  const insets = useSafeAreaInsets();
  const theme = useCampaignTheme(campaignId);
  const look = tone(theme === 'cyberpunk');
  const row = (item: Destination) => {
    const Icon = destinationIcons[item.key];
    const selected = item.key === current;
    const color = selected ? look.active : look.idle;
    return (
      <Pressable
        key={item.key}
        onPress={() => onOpen(item.key)}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={item.label}
        accessibilityHint={item.hint}
        style={({ pressed }) => [
          styles.sideRow,
          { borderRadius: look.radius },
          (selected || pressed) && { backgroundColor: look.activeFill },
        ]}
      >
        <Icon size={18} color={color} />
        <AppText
          style={[styles.sideLabel, { color: selected ? look.active : colors.fgSecondary }]}
          numberOfLines={1}
        >
          {item.label}
        </AppText>
      </Pressable>
    );
  };
  return (
    <SystemThemeContext.Provider value={theme}>
      <View
        style={[
          styles.side,
          {
            width: SIDE_NAV_SIZE + insets.left,
            paddingTop: insets.top,
            paddingLeft: insets.left,
            backgroundColor: look.background,
            borderRightColor: look.line,
          },
        ]}
      >
        {info ? (
          <>
            <View style={styles.sideTop}>
              <SystemSymbol systemId={info.systemId} size={28} />
              <AppText variant="heading" numberOfLines={2} style={styles.sideName}>
                {info.name}
              </AppText>
            </View>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={styles.sideList}
              accessibilityRole="tablist"
              accessibilityLabel="Partes da campanha"
            >
              {mainDestinations(info).map(row)}
              {groupedDestinations(info).map((group) => (
                <View key={group.title} style={{ marginTop: spacing[3], gap: 2 }}>
                  <AppText variant="small" style={styles.sideGroup}>
                    {group.title}
                  </AppText>
                  {group.items.map(row)}
                </View>
              ))}
            </ScrollView>
            <Pressable
              onPress={onExit}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.sideRow,
                styles.sideExit,
                { borderTopColor: look.line, marginBottom: insets.bottom },
                pressed && { backgroundColor: colors.hover },
              ]}
            >
              <ArrowLeft size={18} color={look.idle} />
              <AppText style={[styles.sideLabel, { color: colors.fgSecondary }]}>
                Todas as campanhas
              </AppText>
            </Pressable>
          </>
        ) : null}
      </View>
    </SystemThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, paddingTop: 6, minHeight: 62 },
  barInner: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: spacing[1],
  },
  barItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
  barIcon: { width: 52, height: 28, alignItems: 'center', justifyContent: 'center' },
  barLabel: { fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 16 },
  sheetBack: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(8, 8, 10, 0.72)',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  sheetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing[4],
    paddingRight: spacing[2],
    paddingVertical: spacing[2],
  },
  side: { borderRightWidth: 1 },
  sideTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 64,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
  },
  sideName: { flex: 1, fontSize: 16, lineHeight: 20 },
  sideList: { paddingHorizontal: spacing[2], paddingBottom: spacing[4], gap: 2 },
  sideGroup: { paddingHorizontal: spacing[3], paddingBottom: 2, color: palette.silver[400] },
  sideRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[3],
  },
  sideLabel: { flex: 1, fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: 20 },
  sideExit: { borderTopWidth: 1, minHeight: 52, paddingHorizontal: spacing[5] },
});
