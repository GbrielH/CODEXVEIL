import {
  getCampaign,
  listCampaignItems,
  listCampaignNpcSheets,
  listCreatures,
  listLibraryFolders,
  signedMediaUrls,
  type LibraryFolder,
} from '@codexveil/database';
import { itemCategoryLabels } from '@codexveil/domain';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { ListRow } from '@/components/ui/list-row';
import { AppText } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useAsyncData } from '@/lib/hooks';
import { useOpenSections } from '@/lib/open-sections';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, palette, radii, spacing } from '@/lib/theme';

type Tab = 'all' | 'npc' | 'monster' | 'items';

interface Entry {
  id: string;
  tab: Exclude<Tab, 'all'>;
  name: string;
  subtitle: string;
  imageUrl: string | null;
  open: () => void;
}

/**
 * Biblioteca para consulta durante o jogo. O jogador vê o que foi revelado; o mestre vê tudo, nos
 * mesmos grupos do site, que nascem fechados. O cadastro e a organização ficam no site.
 */
export default function LibraryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('npc');
  const { isOpen, toggle } = useOpenSections(`biblioteca:${id}`);

  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const supabase = getSupabase();
    const campaign = await getCampaign(supabase, id, userId);
    if (!campaign) return null;
    const isGm = campaign.role === 'gm';
    const [creatures, items, sheets, folders] = await Promise.all([
      listCreatures(supabase, campaign.id),
      listCampaignItems(supabase, campaign.id),
      isGm ? listCampaignNpcSheets(supabase, campaign.id).catch(() => []) : [],
      isGm ? listLibraryFolders(supabase, campaign.id).catch(() => []) : [],
    ]);
    const images = await signedMediaUrls(supabase, [
      ...creatures.map((creature) => creature.imagePath),
      ...sheets.map((sheet) => sheet.portraitPath),
    ]);
    return {
      campaign,
      creatures,
      items,
      sheets,
      groups: folders.filter((folder) => folder.kind === 'grupo'),
      images,
    };
  }, `${id}:${userId}`);

  if (loading) return <LoadingState />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) {
    return (
      <Screen theme={theme}>
        <EmptyState
          title="Campanha não encontrada"
          description="Ela não existe ou você não participa dela."
        />
      </Screen>
    );
  }
  const { campaign, creatures, items, sheets, groups, images } = data;
  const isGm = campaign.role === 'gm';
  const imageOf = (path: string | null) => (path ? (images[path] ?? null) : null);
  const entries: Entry[] = [
    ...sheets
      .filter((sheet) => !sheet.archivedAt)
      .map((sheet) => ({
        id: sheet.id,
        tab: sheet.npcKind,
        name: sheet.name,
        subtitle: 'Ficha completa',
        imageUrl: imageOf(sheet.portraitPath),
        open: () => router.push({ pathname: '/personagem/[id]', params: { id: sheet.id } }),
      })),
    ...creatures
      // Para o mestre, o cartão público de uma ficha completa já aparece como a ficha, acima.
      .filter((creature) => !creature.archivedAt && !(isGm && creature.npcCharacterId))
      .map((creature) => ({
        id: creature.id,
        tab: creature.kind,
        name: creature.name,
        subtitle: creature.subtitle,
        imageUrl: imageOf(creature.imagePath),
        open: () =>
          router.push({
            pathname: '/campanha/[id]/criatura/[creatureId]',
            params: { id: campaign.id, creatureId: creature.id },
          }),
      })),
    ...items.map((item) => ({
      id: item.id,
      tab: 'items' as const,
      name: item.name,
      subtitle: [
        itemCategoryLabels[item.category],
        item.rarity,
        item.requiresAttunement ? 'sintonia' : null,
      ]
        .filter(Boolean)
        .join(' · '),
      imageUrl: null,
      open: () =>
        router.push({
          pathname: '/campanha/[id]/item/[itemId]',
          params: { id: campaign.id, itemId: item.id },
        }),
    })),
  ];
  const shown = entries.filter((entry) => tab === 'all' || entry.tab === tab);
  const inside = (group: LibraryFolder) =>
    shown.filter((entry) =>
      group.entries.some(
        (item) => (item.creatureId ?? item.characterId ?? item.itemId) === entry.id,
      ),
    );
  const childrenOf = (group: LibraryFolder) =>
    groups.filter((entry) => entry.parentId === group.id);
  const topGroups = groups.filter(
    (group) => !groups.some((parent) => parent.id === group.parentId),
  );
  const loose = shown.filter((entry) => !groups.some((group) => inside(group).includes(entry)));

  const renderEntry = (entry: Entry) => (
    <ListRow
      key={entry.id}
      {...(entry.tab === 'items' ? {} : { leading: <Face entry={entry} /> })}
      title={entry.name}
      {...(entry.subtitle ? { subtitle: entry.subtitle } : {})}
      onPress={entry.open}
    />
  );
  const renderGroup = (group: LibraryFolder) => {
    const here = inside(group);
    const children = childrenOf(group);
    const total = children.reduce((sum, child) => sum + inside(child).length, here.length);
    const open = isOpen(group.id);
    const Arrow = open ? ChevronDown : ChevronRight;
    return (
      <View
        key={group.id}
        style={{
          gap: spacing[2],
          padding: spacing[2],
          borderWidth: 1,
          borderColor: colors.line,
          borderRadius: radii.lg,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`Grupo ${group.name}, ${total}`}
          onPress={() => toggle(group.id)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 44 }}
        >
          <Arrow size={18} color={colors.fgSecondary} />
          <AppText variant="heading" style={{ flex: 1 }}>
            {group.name}
          </AppText>
          <AppText variant="small">{total}</AppText>
        </Pressable>
        {open ? (
          <>
            {here.map(renderEntry)}
            {children.map(renderGroup)}
            {!here.length && !children.length ? (
              <AppText variant="muted">
                {group.entries.length && tab !== 'all'
                  ? 'Nada deste tipo aqui. Veja em “Todos”.'
                  : 'Vazio.'}
              </AppText>
            ) : null}
          </>
        ) : null}
      </View>
    );
  };

  return (
    <Screen
      theme={theme}
      eyebrow={campaign.name}
      title="Biblioteca"
      refreshing={refreshing}
      onRefresh={reload}
    >
      <Stack.Screen options={{ title: 'Biblioteca' }} />
      <Segmented
        value={tab}
        options={[
          { value: 'all', label: 'Todos' },
          { value: 'npc', label: theme === 'cyberpunk' ? 'Contatos' : 'NPCs' },
          { value: 'monster', label: theme === 'cyberpunk' ? 'Inimigos' : 'Monstros' },
          { value: 'items', label: 'Itens' },
        ]}
        onChange={setTab}
        accessibilityLabel="Seções da biblioteca"
      />
      <AppText variant="muted">
        {isGm
          ? 'Tudo o que você cadastrou, nos mesmos grupos do site. Toque no grupo para abrir.'
          : 'O que o mestre já revelou ao grupo.'}
      </AppText>
      {topGroups.map(renderGroup)}
      {groups.length && loose.length ? <AppText variant="heading">Sem grupo</AppText> : null}
      {loose.map(renderEntry)}
      {!shown.length && !groups.length ? (
        <EmptyState
          title={isGm ? 'Nada aqui ainda' : 'Nada revelado ainda'}
          description={
            isGm
              ? 'Cadastre NPCs, inimigos e itens no site: eles aparecem aqui.'
              : 'Quando o mestre revelar algo, aparece aqui.'
          }
        />
      ) : null}
    </Screen>
  );
}

/** Retrato do registro ou a inicial do nome. */
function Face({ entry }: { entry: Entry }) {
  const box = { width: 48, height: 48, borderRadius: 10, backgroundColor: palette.wine[900] };
  if (entry.imageUrl)
    return <Image source={{ uri: entry.imageUrl }} accessibilityIgnoresInvertColors style={box} />;
  return (
    <View style={[box, { alignItems: 'center', justifyContent: 'center' }]}>
      <AppText style={{ fontFamily: fonts.displayBold, fontSize: 20, color: colors.fgAccent }}>
        {entry.name.trim().charAt(0).toUpperCase() || '?'}
      </AppText>
    </View>
  );
}
