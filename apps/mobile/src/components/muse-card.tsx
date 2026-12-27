import { listApiKeys } from '@codexveil/database';
import { Linking, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { AppText, Badge, Card } from '@/components/ui/primitives';
import { isoToBrasilia } from '@/lib/dates';
import { useAsyncData } from '@/lib/hooks';
import { museKeyStatus } from '@/lib/muse-key';
import { useUserId } from '@/lib/session';
import { getSupabase, siteUrl } from '@/lib/supabase';
import { spacing } from '@/lib/theme';

const day = (iso: string) => isoToBrasilia(iso).date;

/** Situação das chaves do Muse. Gerar e revogar fica no site, onde a chave é copiada para o Muse. */
export function MuseCard() {
  const userId = useUserId();
  const { data, error, reload } = useAsyncData(
    () => listApiKeys(getSupabase()),
    `muse-chaves:${userId}`,
  );
  const active = data?.filter((key) => museKeyStatus(key).label === 'Ativa') ?? [];
  // Sem chave ativa, a mais recente explica por que o Muse parou.
  const shown = active.length ? active : (data?.slice(0, 1) ?? []);

  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Conectar o Muse
      </AppText>
      <AppText variant="small">
        O Muse é o seu assistente de IA: com uma chave só sua, ele monta campanhas, sessões, NPCs e
        mapas na sua conta.
      </AppText>
      {error && !data ? (
        <>
          <AppText variant="small">Não deu para ver as suas chaves agora.</AppText>
          <Button label="Tentar de novo" variant="secondary" onPress={reload} />
        </>
      ) : !data ? (
        <AppText variant="small">Vendo as suas chaves…</AppText>
      ) : !shown.length ? (
        <AppText>Você ainda não tem chave: o Muse não está conectado.</AppText>
      ) : (
        shown.map((key) => {
          const status = museKeyStatus(key);
          return (
            <View key={key.id} style={{ gap: spacing[1] }}>
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: spacing[2],
                }}
              >
                <AppText style={{ flexShrink: 1 }}>{key.name}</AppText>
                <Badge label={status.label} tone={status.tone} />
              </View>
              <AppText variant="small">
                {key.lastUsedAt ? `Usada em ${day(key.lastUsedAt)}` : 'Ainda não foi usada'}
                {' · '}
                {!key.expiresAt
                  ? 'não vence'
                  : `${status.label === 'Expirada' ? 'venceu' : 'vence'} em ${day(key.expiresAt)}`}
              </AppText>
              {status.label === 'Ativa' ? (
                <AppText variant="small">
                  {key.scopes.includes('imagens')
                    ? 'Pode enviar imagens (capas, retratos e mapas).'
                    : 'Não envia imagens. No site, um toque soma essa permissão à mesma chave.'}
                </AppText>
              ) : null}
            </View>
          );
        })
      )}
      <AppText variant="small">
        Gerar, mudar permissões e revogar chaves fica no site, porque a chave aparece uma vez só e
        precisa ser colada no Muse.
      </AppText>
      <Button
        label="Abrir no site"
        accessibilityLabel="Abrir as chaves do Muse no site"
        variant="secondary"
        onPress={() => void Linking.openURL(`${siteUrl}/perfil/muse`)}
      />
    </Card>
  );
}
