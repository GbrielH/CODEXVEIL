import {
  getCampaign,
  listCampaignItems,
  listCampaignNpcSheets,
  listCreatures,
  listLibraryFolders,
  setCampaignItemVisibility,
  signedMediaUrls,
  type LibraryFolder,
} from '@codexveil/database';
import { itemCategoryLabels } from '@codexveil/domain';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronRight, Eye, EyeOff, Plus } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { loadBoardPeople, setPersonReleased } from '@/components/board/people';
import { GroupTools, NewGroup, type GroupItem } from '@/components/library/group-tools';
import { libraryTerms } from '@/components/library/terms';
import { CampaignVideos } from '@/components/library/videos';
import { Button, IconButton } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { ListRow } from '@/components/ui/list-row';
import { AppText } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useAsyncData } from '@/lib/hooks';
import { useOpenSections } from '@/lib/open-sections';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, palette, radii, spacing } from '@/lib/theme';

type Tab = 'all' | 'npc' | 'monster' | 'items' | 'videos';

interface Entry {
  id: string;
  tab: 'npc' | 'monster' | 'items';
  ref: GroupItem['ref'];
  /** Os jogadores já veem. */
  released: boolean;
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
  const [tab, setTab] = useState<Tab>('npc');
  const toast = useToast();
  const confirm = useConfirm();
  const [releasing, setReleasing] = useState<string | null>(null);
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
  // Voltando do editor, a lista mostra o que mudou.
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) reload();
      opened.current = true;
    }, [reload]),
  );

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
        released: creatures.some(
          (card) => card.npcCharacterId === sheet.id && card.visibility === 'members',
        ),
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
        ref: 'creatureId' as const,
        released: creature.visibility === 'members',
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
      released: item.visibility === 'members',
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

  const setReleased = async (entry: Entry, visible: boolean) => {
    if (visible) {
      const sure = await confirm({
        title: `Liberar ${entry.name} para os jogadores?`,
        message:
          entry.ref === 'characterId'
            ? 'Aparece na hora na Biblioteca deles, só com nome e linha curta. A ficha e os segredos continuam só seus.'
            : entry.ref === 'itemId'
              ? 'O item aparece inteiro na hora na Biblioteca deles, com a descrição.'
              : 'Aparece na hora na Biblioteca deles, com nome, foto e descrição, e as partes da ficha que você já marcou. Notas e segredos continuam só seus.',
        confirmLabel: 'Liberar',
      });
      if (!sure) return;
    }
    setReleasing(entry.id);
    try {
      const client = getSupabase();
      if (entry.ref === 'itemId')
        await setCampaignItemVisibility(client, entry.id, visible ? 'members' : 'gm');
      else {
        const person = (await loadBoardPeople(client, campaign)).get(entry.id);
        if (person) await setPersonReleased(client, campaign.id, person, visible);
      }
      toast({
        tone: 'success',
        title: visible ? `${entry.name} foi liberado.` : `${entry.name} está oculto de novo.`,
      });
    } catch (cause) {
      toast({
        tone: 'danger',
        title: visible ? 'Não foi possível liberar' : 'Não foi possível ocultar',
        description: failureMessage(cause),
      });
    } finally {
      setReleasing(null);
      reload();
    }
  };

  const renderEntry = (entry: Entry) => (
    <View key={entry.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[1] }}>
      <View style={{ flex: 1 }}>
        <ListRow
          {...(entry.tab === 'items' ? {} : { leading: <Face entry={entry} /> })}
          title={entry.name}
          {...(entry.subtitle ? { subtitle: entry.subtitle } : {})}
          {...(isGm ? { meta: entry.released ? 'Os jogadores veem' : 'Só você vê' } : {})}
          onPress={entry.open}
        />
      </View>
      {canManage ? (
        <IconButton
          icon={
            entry.released ? (
              <Eye size={20} color={colors.fgAccent} />
            ) : (
              <EyeOff size={20} color={colors.fgMuted} />
            )
          }
          accessibilityLabel={
            entry.released
              ? `Ocultar ${entry.name} dos jogadores`
              : `Liberar ${entry.name} aos jogadores`
          }
          disabled={releasing !== null}
          onPress={() => void setReleased(entry, !entry.released)}
        />
      ) : null}
    </View>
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
            {canManage ? <GroupTools group={group} items={entries} onChanged={reload} /> : null}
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
          { value: 'monster', label: terms.monsters },
          { value: 'items', label: 'Itens' },
          ...(isGm ? [{ value: 'videos' as const, label: 'Vídeos' }] : []),
        ]}
        onChange={setTab}
        accessibilityLabel="Seções da biblioteca"
      />
      {tab === 'videos' ? (
        <CampaignVideos campaignId={campaign.id} readOnly={!canManage} />
      ) : (
        <>
          <AppText variant="muted">
            {isGm
              ? 'Toque no nome para abrir e editar. O olho libera ou oculta dos jogadores.'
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
          {topGroups.map(renderGroup)}
          {groups.length && loose.length ? <AppText variant="heading">Sem grupo</AppText> : null}
          {loose.map(renderEntry)}
          {!shown.length && !groups.length ? (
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
              Ficha completa que sobe de nível, criaturas e itens prontos dos livros, mapas e pastas
              livres ficam na Biblioteca do site.
            </AppText>
          ) : null}
        </>
      )}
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
