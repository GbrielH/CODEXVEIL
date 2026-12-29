import { describeBookRevision, listMyBookPacks, listMyBookRevisions } from '@codexveil/database';
import { findSystem } from '@codexveil/rpg-systems';
import { Stack } from 'expo-router';
import { BookOpen, ExternalLink } from 'lucide-react-native';
import { Linking } from 'react-native';
import { useBookUpdateFailures } from '@/components/book-updater';
import { MyBooksButton } from '@/components/ui/my-books-link';
import { ListRow } from '@/components/ui/list-row';
import { AppText, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase, siteUrl } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import { describeBookCounts } from '../../../../web/src/lib/book-counts';

/** Livros importados pela pessoa: o que cada um tem e a versão. Ler e importar abrem o site. */
export default function MyBooksScreen() {
  const userId = useUserId();
  const failed = useBookUpdateFailures();
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const client = getSupabase();
    const [packs, revisions] = await Promise.all([
      listMyBookPacks(client, userId),
      listMyBookRevisions(client).catch(() => []),
    ]);
    return { packs, revisions };
  }, userId);

  if (loading) return <LoadingState />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  return (
    <Screen
      title="Meus livros"
      subtitle="Só você e as mesas em que você liberar cada livro veem o conteúdo."
      refreshing={refreshing}
      onRefresh={reload}
    >
      <Stack.Screen options={{ title: 'Meus livros' }} />
      {failed > 0 ? (
        <Card>
          <AppText variant="heading">Algumas atualizações ficaram pendentes</AppText>
          <AppText variant="small">
            Você pode continuar usando seus livros. Vamos tentar de novo ao abrir o app.
          </AppText>
        </Card>
      ) : null}
      {data?.packs.length ? null : (
        <EmptyState
          icon={<BookOpen size={28} color={colors.fgSecondary} />}
          title="Nenhum livro importado"
          description="Sem livro você já joga: as regras gratuitas de D&D e o Som das Seis vêm prontos."
        />
      )}
      {data?.packs.map((pack) => {
        const last = data.revisions.find(
          (revision) => revision.packId === pack.id && !revision.undone,
        );
        return (
          <Card key={pack.id}>
            <ListRow
              title={pack.name}
              subtitle={`${findSystem(pack.systemId)?.shortName ?? pack.systemId} · versão ${pack.dataVersion}${pack.isReady ? '' : ' · importação pela metade'}`}
              trailing={<ExternalLink size={16} color={colors.fgMuted} />}
              accessibilityHint="Abre o livro no site, no navegador"
              onPress={() => void Linking.openURL(`${siteUrl}/livros/${pack.id}`)}
            />
            <AppText variant="small">
              {describeBookCounts(pack.entryCounts, pack.systemId) || 'Sem conteúdo ainda.'}
            </AppText>
            {last ? (
              <AppText variant="small">Última atualização: {describeBookRevision(last)}</AppText>
            ) : null}
          </Card>
        );
      })}
      <AppText variant="small">
        O livro abre no site porque lá estão a busca, as tabelas e as imagens. Importar, baixar
        cópia, voltar versão e excluir também ficam lá: o arquivo do livro é grande para o celular.
      </AppText>
      <MyBooksButton label="Importar ou cuidar dos livros no site" />
    </Screen>
  );
}
