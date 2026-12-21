import { characterPortraitPath, setCharacterToken, signedMediaUrls } from '@codexveil/database';
import { Image, View } from 'react-native';
import { ImageUploadButtons } from '@/components/ui/image-upload';
import { AppText, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { useAsyncData } from '@/lib/hooks';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

/**
 * Imagem do token no mapa da sessão, trocada pelo app (o mesmo cartão do site). Sem imagem
 * própria, o mapa usa o retrato; sem retrato, as iniciais.
 */
export function TokenImageCard({ characterId }: { characterId: string }) {
  const toast = useToast();
  const { data, reload } = useAsyncData(async () => {
    const client = getSupabase();
    const { data: row } = await client
      .from('characters')
      .select('token_path, portrait_path')
      .eq('id', characterId)
      .maybeSingle();
    const path = row?.token_path ?? null;
    const shown = path ?? row?.portrait_path ?? null;
    const urls = shown ? await signedMediaUrls(client, [shown]) : {};
    return { path, url: shown ? (urls[shown] ?? null) : null };
  }, `token:${characterId}`);
  if (!data) return null;
  return (
    <Card>
      <AppText variant="heading">Token no mapa</AppText>
      <AppText variant="small">
        É a imagem redonda que anda pela grade da sessão. Sem uma própria, o mapa usa o retrato.
      </AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
        {data.url ? (
          <Image
            source={{ uri: data.url }}
            accessibilityLabel="Token atual"
            style={{
              width: 72,
              height: 72,
              borderRadius: 36,
              borderWidth: 2,
              borderColor: colors.lineStrong,
            }}
          />
        ) : null}
        <View style={{ flex: 1, gap: spacing[2] }}>
          <AppText variant="small">
            {data.path
              ? 'Imagem própria do token. Remover volta a usar o retrato.'
              : data.url
                ? 'Usando o retrato.'
                : 'Sem retrato: o mapa mostra as iniciais.'}
          </AppText>
          <ImageUploadButtons
            preset="portrait"
            label={data.path ? 'Trocar o token' : 'Enviar imagem do token'}
            currentPath={data.path}
            pathFor={(fileName) => characterPortraitPath(characterId, `token-${fileName}`)}
            apply={(path) => setCharacterToken(getSupabase(), characterId, path)}
            onDone={() => {
              toast({ tone: 'success', title: 'Token atualizado. O mapa já mostra o novo.' });
              reload();
            }}
          />
        </View>
      </View>
    </Card>
  );
}
