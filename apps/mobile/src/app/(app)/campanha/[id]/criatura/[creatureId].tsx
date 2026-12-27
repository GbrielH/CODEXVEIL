import {
  creatureImagePath,
  getCampaign,
  getCreature,
  getCreatureRevealedStats,
  setCreatureImage,
  signedMediaUrls,
} from '@codexveil/database';
import { parseDnd5eStatBlock, type Dnd5eStatBlock } from '@codexveil/rpg-systems/dnd5e';
import { parseOrdem2CampaignRules } from '@codexveil/rpg-systems/ordem2';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'react-native';
import { CreatureEditor, NewCreature } from '@/components/library/creature-form';
import { StatParts } from '@/components/library/stat-parts';
import { libraryTerms } from '@/components/library/terms';
import { StatBlockView } from '@/components/library/stat-block';
import { ImageUploadButtons } from '@/components/ui/image-upload';
import { AppText, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { radii } from '@/lib/theme';

/** NPC ou inimigo: o jogador consulta o que foi liberado; o mestre cria (`nova`), edita e libera. */
export default function CreatureScreen() {
  const { id, creatureId, tipo } = useLocalSearchParams<{
    id: string;
    creatureId: string;
    tipo?: string;
  }>();
  const isNew = creatureId === 'nova';
  const router = useRouter();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const supabase = getSupabase();
    const campaign = await getCampaign(supabase, id, userId);
    if (!campaign) return null;
    const isGm = campaign.role === 'gm';
    if (isNew)
      return isGm && campaign.status === 'active'
        ? { campaign, creature: null, revealed: {}, imageUrl: null }
        : null;
    const creature = await getCreature(supabase, creatureId, isGm);
    if (!creature || creature.campaignId !== campaign.id) return null;
    // Jogador: só as partes que o mestre liberou, já filtradas pelo banco.
    const revealed =
      !isGm && creature.revealedStats.length
        ? await getCreatureRevealedStats(supabase, creature.id)
        : {};
    const images = await signedMediaUrls(supabase, [creature.imagePath]);
    return {
      campaign,
      creature,
      revealed,
      imageUrl: creature.imagePath ? (images[creature.imagePath] ?? null) : null,
    };
  }, `${id}:${creatureId}:${userId}`);

  if (loading) return <LoadingState />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) {
    return (
      <Screen theme={theme}>
        <EmptyState
          title="Registro não encontrado"
          description="Ele não existe ou ainda não foi revelado."
        />
      </Screen>
    );
  }
  const { campaign, creature, imageUrl, revealed } = data;
  const terms = libraryTerms(campaign.systemId);
  if (!creature)
    return (
      <Screen theme={theme} eyebrow={campaign.name} title="Novo registro">
        <Stack.Screen options={{ title: 'Novo registro' }} />
        <NewCreature
          campaignId={campaign.id}
          systemId={campaign.systemId}
          kind={tipo === 'monster' ? 'monster' : 'npc'}
          onCreated={(created) =>
            router.replace({
              pathname: '/campanha/[id]/criatura/[creatureId]',
              params: { id: campaign.id, creatureId: created },
            })
          }
        />
      </Screen>
    );
  const canManage = campaign.role === 'gm' && campaign.status === 'active';
  let statBlock: Dnd5eStatBlock | null = null;
  if (creature.gm && campaign.systemId === 'dnd5e') {
    try {
      statBlock = parseDnd5eStatBlock(creature.gm.stats);
    } catch {
      statBlock = null;
    }
  }

  return (
    <Screen
      theme={theme}
      eyebrow={creature.kind === 'npc' ? 'NPC' : terms.monster}
      title={creature.name}
      subtitle={creature.subtitle || undefined}
      refreshing={refreshing}
      onRefresh={reload}
    >
      <Stack.Screen options={{ title: creature.name }} />
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          accessibilityLabel={`Imagem de ${creature.name}`}
          style={{ width: '100%', aspectRatio: 1, borderRadius: radii.lg }}
          resizeMode="cover"
        />
      ) : null}
      {/* Só o mestre envia a imagem (o Storage e o RLS conferem); jogadores a veem quando o registro é revelado. */}
      {canManage ? (
        <Card>
          <AppText variant="eyebrow">Imagem</AppText>
          <AppText variant="small">
            Os jogadores veem a imagem quando o registro é revelado.
          </AppText>
          <ImageUploadButtons
            preset="creature"
            label={creature.imagePath ? 'Trocar imagem' : 'Enviar imagem'}
            currentPath={creature.imagePath}
            pathFor={(fileName) => creatureImagePath(campaign.id, fileName)}
            apply={(path) => setCreatureImage(getSupabase(), creature.id, path)}
            onDone={() => void reload()}
          />
        </Card>
      ) : null}
      {creature.description ? <AppText variant="serif">{creature.description}</AppText> : null}
      {statBlock ? <StatBlockView name={creature.name} statBlock={statBlock} /> : null}
      {statBlock ? null : (
        <StatParts
          title={creature.gm ? 'Ficha' : 'O que vocês descobriram'}
          systemId={campaign.systemId}
          stats={creature.gm ? creature.gm.stats : revealed}
          setting={
            campaign.systemId === 'ordem2'
              ? parseOrdem2CampaignRules(campaign.characterRules).setting
              : undefined
          }
        />
      )}
      {canManage ? (
        <>
          <CreatureEditor
            key={JSON.stringify([
              creature.name,
              creature.updatedAt,
              creature.visibility,
              creature.gm,
            ])}
            systemId={campaign.systemId}
            creature={creature}
            onSaved={reload}
            onDeleted={() => router.back()}
          />
          {campaign.systemId === 'dnd5e' ? null : (
            <AppText variant="small">
              Os números da ficha deste sistema são editados no site, com as listas do livro. Aqui
              você muda o perfil, as notas, os segredos e o que os jogadores veem.
            </AppText>
          )}
        </>
      ) : null}
    </Screen>
  );
}
