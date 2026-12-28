import { getCampaign, getCampaignItem } from '@codexveil/database';
import { itemCategoryLabels } from '@codexveil/domain';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { ItemForm } from '@/components/library/item-form';
import { AppText, Badge } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';

/** Item da Biblioteca: o jogador consulta o que foi liberado; o mestre cria (`novo`) e edita. */
export default function ItemScreen() {
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  const router = useRouter();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const supabase = getSupabase();
    const campaign = await getCampaign(supabase, id, userId);
    if (!campaign) return null;
    if (itemId === 'novo')
      return campaign.role === 'gm' && campaign.status === 'active'
        ? { campaign, item: null }
        : null;
    const item = await getCampaignItem(supabase, itemId);
    return item && item.campaignId === campaign.id ? { campaign, item } : null;
  }, `${id}:${itemId}:${userId}`);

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
          title="Item não encontrado"
          description="Ele não existe ou ainda não foi revelado."
        />
      </Screen>
    );
  }
  const { campaign, item } = data;
  if (!item)
    return (
      <Screen theme={theme}>
        <CampaignHeader title="Novo item" campaign={campaign.name} theme={theme} />
        <ItemForm
          campaignId={campaign.id}
          systemId={campaign.systemId}
          item={null}
          onSaved={(created) =>
            router.replace({
              pathname: '/campanha/[id]/item/[itemId]',
              params: { id: campaign.id, itemId: created },
            })
          }
        />
      </Screen>
    );
  return (
    <Screen
      theme={theme}
      eyebrow={itemCategoryLabels[item.category]}
      title={item.name}
      subtitle={
        [item.rarity, item.value ? `Valor: ${item.value}` : null].filter(Boolean).join(' · ') ||
        undefined
      }
      refreshing={refreshing}
      onRefresh={reload}
    >
      <CampaignHeader title="Biblioteca" campaign={campaign.name} theme={theme} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {item.requiresAttunement ? <Badge label="Exige sintonia" tone="brand" /> : null}
        {item.srdName ? <Badge label="Das regras gratuitas de D&D" tone="parchment" /> : null}
      </View>
      {item.description ? (
        <AppText variant="serif">{item.description}</AppText>
      ) : (
        <AppText variant="muted">Sem descrição.</AppText>
      )}
      {campaign.role === 'gm' && campaign.status === 'active' ? (
        <ItemForm
          key={JSON.stringify(item)}
          campaignId={campaign.id}
          systemId={campaign.systemId}
          item={item}
          onSaved={reload}
          onDeleted={() => router.back()}
        />
      ) : null}
    </Screen>
  );
}
