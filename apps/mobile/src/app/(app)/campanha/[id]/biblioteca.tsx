import {
  getCampaign,
  libraryEntryId,
  libraryShares,
  listCampaignHandouts,
  listCampaignItems,
  listCampaignMaps,
  listCampaignNpcSheets,
  listCreatures,
  listLibraryFolders,
  signedMediaUrls,
  type LibraryFolder,
  type LibraryShares,
} from '@codexveil/database';
import { itemCategoryLabels } from '@codexveil/domain';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useQuickShare } from '@/components/library/quick-share';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { ZoomImage } from '@/components/board/zoom-image';
import { GroupTools, NewGroup, type GroupItem } from '@/components/library/group-tools';
import { libraryTerms } from '@/components/library/terms';
import { CampaignNetSystems } from '@/components/library/net-systems';
import { CampaignVideos } from '@/components/library/videos';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/list-row';
import { AppText } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useAsyncData, useHiddenRows } from '@/lib/hooks';
import { useOpenSections } from '@/lib/open-sections';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, palette, radii, spacing } from '@/lib/theme';

type Tab = 'all' | 'npc' | 'monster' | 'items' | 'videos' | 'systems';

interface Entry {
  id: string;
  tab: 'npc' | 'monster' | 'items';
  ref: GroupItem['ref'];
  name: string;
  subtitle: string;
  imageUrl: string | null;
  open: () => void;
}

/**
 * Biblioteca. O jogador recebe só o que foi revelado; o mestre cria, edita, agrupa e libera, nos
 * mesmos grupos do site, que nascem fechados.
 */
export default function LibraryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('all');
  const { isOpen, toggle } = useOpenSections(`biblioteca:${id}`);

  const { data, error, loading, refreshing, reload, mutate } = useAsyncData(async () => {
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
    const custom = folders.filter((folder) => folder.kind === 'pasta');
    const contents = custom.flatMap((folder) => folder.entries);
    const hasMaps = contents.some((entry) => entry.mapId);
    const hasPhotos = hasMaps || contents.some((entry) => entry.imagePath);
    const [maps, handouts] = await Promise.all([
      isGm && hasMaps ? listCampaignMaps(supabase, campaign.id) : [],
      isGm && hasPhotos ? listCampaignHandouts(supabase, campaign.id) : [],
    ]);
    const images = await signedMediaUrls(supabase, [
      ...creatures.map((creature) => creature.imagePath),
      ...sheets.map((sheet) => sheet.portraitPath),
      ...contents.map((entry) => entry.imagePath),
      ...maps.map((map) => map.imagePath),
    ]);
    const shares: LibraryShares = isGm
      ? libraryShares(campaign.id, creatures, sheets, items, custom, maps, handouts)
      : {};
    return {
      campaign,
      creatures,
      items,
      sheets,
      groups: folders.filter((folder) => folder.kind === 'grupo'),
      custom,
      maps,
      shares,
      images,
    };
  }, `${id}:${userId}`);
  const sharing = useQuickShare(
    id,
    (saved) =>
      mutate((current) =>
        current ? { ...current, shares: { ...current.shares, ...saved } } : current,
      ),
    reload,
  );
  useHiddenRows(
    { table: 'creatures', column: 'campaign_id', value: id },
    reload,
    data?.campaign.role === 'player',
  );
  useHiddenRows(
    { table: 'campaign_items', column: 'campaign_id', value: id },
    reload,
    data?.campaign.role === 'player',
  );
  // Voltando do editor, a lista mostra o que mudou.
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) reload();
      opened.current = true;
    }, [reload]),
  );

  if (loading) return <LoadingState />;
  if (error && !data)
    return (
      <Screen theme={theme}>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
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
  const { campaign, creatures, items, sheets, groups, images, custom, maps, shares } = data;
  const isGm = campaign.role === 'gm';
  const canManage = isGm && campaign.status === 'active';
  const terms = libraryTerms(campaign.systemId);
  const imageOf = (path: string | null) => (path ? (images[path] ?? null) : null);
  const entries: Entry[] = [
    ...sheets
      .filter((sheet) => !sheet.archivedAt)
      .map((sheet) => ({
        id: sheet.id,
        tab: sheet.npcKind,
        ref: 'characterId' as const,
        name: sheet.name,
        subtitle: 'Ficha completa',
        imageUrl: imageOf(sheet.portraitPath),
        open: () =>
          router.push({
            pathname: '/personagem/[id]',
            params: { id: sheet.id, campanha: campaign.id },
          }),
      })),
    ...creatures
      // Para o mestre, o cartão público de uma ficha completa já aparece como a ficha, acima.
      .filter((creature) => !creature.archivedAt && !(isGm && creature.npcCharacterId))
      .map((creature) => ({
        id: creature.id,
        tab: creature.kind,
        ref: 'creatureId' as const,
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
      ref: 'itemId' as const,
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
    <View key={entry.id} style={{ gap: spacing[1] }}>
      <ListRow
        {...(entry.tab === 'items' ? {} : { leading: <Face entry={entry} /> })}
        title={entry.name}
        {...(entry.subtitle ? { subtitle: entry.subtitle } : {})}
        onPress={entry.open}
      />
      {canManage ? sharing.control(shares[entry.id], entry.name) : null}
    </View>
  );

  const renderFolder = (folder: LibraryFolder) => {
    const open = isOpen(folder.id);
    const Arrow = open ? ChevronDown : ChevronRight;
    const parent = custom.find((candidate) => candidate.id === folder.parentId);
    const title = parent ? `${parent.name} › ${folder.name}` : folder.name;
    return (
      <View
        key={folder.id}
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
          accessibilityLabel={`Pasta ${title}, ${folder.entries.length}`}
          onPress={() => toggle(folder.id)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 44 }}
        >
          <Arrow size={18} color={colors.fgSecondary} />
          <View style={{ flex: 1 }}>
            <AppText variant="heading">{title}</AppText>
          </View>
          <AppText variant="muted">{folder.entries.length}</AppText>
        </Pressable>
        {open ? (
          <>
            {canManage
              ? sharing.batch(folder.entries.map((entry) => shares[libraryEntryId(entry)]))
              : null}
            {folder.entries.map((entry) => {
              const key = libraryEntryId(entry);
              const source = entries.find((candidate) => candidate.id === key);
              const map = maps.find((candidate) => candidate.id === entry.mapId);
              const sheet = sheets.find((candidate) => candidate.id === entry.characterId);
              const creature = creatures.find((candidate) => candidate.id === entry.creatureId);
              const name =
                entry.title ||
                source?.name ||
                map?.name ||
                sheet?.name ||
                creature?.name ||
                (entry.imagePath ? 'Imagem' : entry.characterId ? 'Ficha do grupo' : 'Anotação');
              const path =
                entry.imagePath ?? map?.imagePath ?? sheet?.portraitPath ?? creature?.imagePath;
              const imageUrl = source?.imageUrl ?? imageOf(path ?? null);
              return (
                <View key={entry.id} style={{ gap: spacing[1] }}>
                  <ListRow
                    title={name}
                    {...(imageUrl ? { leading: <Face entry={{ name, imageUrl }} /> } : {})}
                    {...(entry.body ? { subtitle: entry.body } : {})}
                    {...(source ? { onPress: source.open } : {})}
                  />
                  {canManage ? sharing.control(shares[key], name) : null}
                </View>
              );
            })}
            {!folder.entries.length ? <AppText variant="muted">Pasta vazia.</AppText> : null}
          </>
        ) : null}
      </View>
    );
  };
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
            {canManage ? <GroupTools group={group} items={entries} onChanged={reload} /> : null}
            {canManage ? sharing.batch(here.map((entry) => shares[entry.id])) : null}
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
    <Screen theme={theme} refreshing={refreshing} onRefresh={reload}>
      <CampaignHeader title="Biblioteca" campaign={campaign.name} theme={theme} />
      <Segmented
        wrap
        value={tab}
        options={[
          { value: 'all', label: 'Todos' },
          { value: 'npc', label: theme === 'cyberpunk' ? 'Contatos' : 'NPCs' },
          { value: 'monster', label: terms.monsters },
          { value: 'items', label: 'Itens' },
          ...(isGm ? [{ value: 'videos' as const, label: 'Vídeos' }] : []),
          ...(isGm && campaign.systemId === 'cyberpunk-red'
            ? [{ value: 'systems' as const, label: 'Sistemas' }]
            : []),
        ]}
        onChange={setTab}
        accessibilityLabel="Seções da biblioteca"
      />
      {tab === 'videos' ? (
        <CampaignVideos campaignId={campaign.id} readOnly={!canManage} />
      ) : tab === 'systems' && isGm ? (
        <CampaignNetSystems campaign={campaign} readOnly={!canManage} />
      ) : (
        <>
          <AppText variant="muted">
            {isGm
              ? 'Toque no nome para editar. Use o botão de cada cartão para mostrar ou esconder.'
              : 'O que o mestre já revelou ao grupo.'}
          </AppText>
          {canManage ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              {tab === 'items' ? null : (
                <Button
                  label={tab === 'monster' ? `Novo ${terms.monster.toLowerCase()}` : 'Novo NPC'}
                  icon={<Plus size={16} color={colors.primaryFg} />}
                  onPress={() =>
                    router.push({
                      pathname: '/campanha/[id]/criatura/[creatureId]',
                      params: {
                        id: campaign.id,
                        creatureId: 'nova',
                        tipo: tab === 'monster' ? 'monster' : 'npc',
                      },
                    })
                  }
                />
              )}
              {tab === 'items' || tab === 'all' ? (
                <Button
                  label="Novo item"
                  icon={<Plus size={16} color={colors.primaryFg} />}
                  onPress={() =>
                    router.push({
                      pathname: '/campanha/[id]/item/[itemId]',
                      params: { id: campaign.id, itemId: 'novo' },
                    })
                  }
                />
              ) : null}
              <NewGroup campaignId={campaign.id} onChanged={reload} />
            </View>
          ) : null}
          {isGm && tab === 'all' && custom.length ? (
            <>
              <AppText variant="heading">Pastas personalizadas</AppText>
              <AppText variant="muted">
                As imagens e os mapas liberados aparecem em Revelações. Só você vê as pastas e
                anotações.
              </AppText>
              {custom.map(renderFolder)}
              <AppText variant="heading">Cartões da Biblioteca</AppText>
            </>
          ) : null}
          {topGroups.map(renderGroup)}
          {groups.length && loose.length ? <AppText variant="heading">Sem grupo</AppText> : null}
          {loose.map(renderEntry)}
          {!shown.length && !groups.length && !(tab === 'all' && custom.length) ? (
            <EmptyState
              title={isGm ? 'Nada aqui ainda' : 'Nada revelado ainda'}
              description={
                isGm
                  ? 'Crie o primeiro acima. Ele nasce oculto: só você vê até liberar.'
                  : 'Quando o mestre revelar algo, aparece aqui.'
              }
            />
          ) : null}
          {canManage ? (
            <AppText variant="small">
              Crie fichas completas, importe criaturas e itens dos livros e organize mapas e pastas
              personalizadas na Biblioteca do site.
            </AppText>
          ) : null}
        </>
      )}
    </Screen>
  );
}

/** Retrato do registro, que abre em tela cheia ao tocar, ou a inicial do nome. */
function Face({ entry }: { entry: Pick<Entry, 'name' | 'imageUrl'> }) {
  const box = { width: 48, height: 48, borderRadius: 10, backgroundColor: palette.wine[900] };
  if (entry.imageUrl)
    return (
      <ZoomImage
        url={entry.imageUrl}
        label={entry.name}
        fit="cover"
        style={{ ...box, aspectRatio: 1 }}
      />
    );
  return (
    <View style={[box, { alignItems: 'center', justifyContent: 'center' }]}>
      <AppText style={{ fontFamily: fonts.displayBold, fontSize: 20, color: colors.fgAccent }}>
        {entry.name.trim().charAt(0).toUpperCase() || '?'}
      </AppText>
    </View>
  );
}
