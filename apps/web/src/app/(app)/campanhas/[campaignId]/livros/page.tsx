import { sourcebookCategoryLabels, type SourcebookCategory } from '@codexveil/rpg-systems/dnd5e';
import { BookOpen } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { SystemBadge } from '@/components/books/system-badge';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { describeBookCountDifference, describeBookCounts } from '@/lib/book-counts';
import {
  campaignBookPacks,
  countsOfKinds,
  ownReadyBookPacks,
  readableBookKinds,
} from '@/lib/books';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { bookPath, campaignPath } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Livros da campanha' };

export default async function CampaignBooksPage({
  params,
}: PageProps<'/campanhas/[campaignId]/livros'>) {
  const { campaignId } = await params;
  const { user, campaign } = await loadCampaignOrNotFound(campaignId);
  const client = await createSupabaseServerClient();
  const [released, ownPacks] = await Promise.all([
    campaignBookPacks(client, campaign),
    ownReadyBookPacks(client, user.id),
  ]);
  const isGm = campaign.role === 'gm';
  const books = released.map((pack) => {
    const kinds = readableBookKinds(pack, isGm || pack.ownerId === user.id);
    return { pack, kinds, counts: countsOfKinds(pack.entryCounts, kinds) };
  });
  // Livro sem nada que o jogador leia (só ameaças ou aventura) nem aparece: o nome já entregaria.
  const packs = isGm ? books : books.filter(({ counts }) => Object.keys(counts).length > 0);
  // Cada conta tem o próprio exemplar: a campanha usa o do dono dela. Quando o exemplar da pessoa
  // é de outra importação (versão do pacote), as contagens diferem e o aviso diz quanto.
  const ownByKey = new Map(ownPacks.map((pack) => [pack.bookKey, pack]));

  if (packs.length === 0) {
    return (
      <EmptyState
        icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
        title="Nenhum livro liberado"
        description={
          isGm
            ? 'Importe livros em "Meus livros" e libere-os em Configurações → Conteúdo do sistema.'
            : `O mestre ainda não liberou livros para esta campanha.${
                campaign.systemId === 'dnd5e'
                  ? ' Por enquanto, valem as regras gratuitas de D&D (o SRD), que já vêm no Codexveil.'
                  : ''
              }`
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-fg-muted">
        {isGm ? (
          <>
            Aqui você lê cada livro liberado nesta campanha por inteiro.
            {campaign.systemId === 'dnd5e' ? (
              ' Ao abrir um monstro ou item, dá para copiá-lo para a Biblioteca.'
            ) : (
              <>
                {' '}
                Para procurar uma ameaça ou um item em todos os livros de uma vez e usar na mesa, vá
                em{' '}
                <Link
                  href={campaignPath(campaign.id, '/biblioteca/livros') as Route}
                  className="text-fg-brand underline underline-offset-2"
                >
                  Biblioteca → Ameaças e itens dos livros
                </Link>
                .
              </>
            )}
          </>
        ) : (
          'Livros que o mestre liberou para você ler e usar na sua ficha.'
        )}
      </p>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {packs.map(({ pack, kinds, counts }) => {
          const own = pack.ownerId === user.id ? undefined : ownByKey.get(pack.bookKey);
          const difference = own
            ? describeBookCountDifference(
                counts,
                countsOfKinds(own.entryCounts, kinds),
                pack.systemId,
              )
            : null;
          return (
            <li key={pack.id}>
              <Link href={bookPath(pack.id, '', campaign.id) as Route} className="block h-full">
                <Card className="flex h-full flex-col gap-2 transition-colors hover:border-line-strong">
                  <div className="flex flex-wrap gap-2">
                    <Badge tone="parchment">
                      {sourcebookCategoryLabels[pack.category as SourcebookCategory]?.name ??
                        pack.category}
                    </Badge>
                    <SystemBadge systemId={pack.systemId} edition={pack.edition} />
                  </div>
                  <span className="font-display text-xl text-fg-accent">{pack.name}</span>
                  <span className="text-sm text-fg-muted">
                    {describeBookCounts(counts, pack.systemId)}
                  </span>
                  {difference ? (
                    <span className="text-xs text-amber-300">
                      Esta mesa usa o livro da conta do dono da campanha, importado de outra versão
                      do arquivo: ele tem {difference} que o seu em Meus livros. Para igualar, o
                      dono importa de novo o arquivo atual.
                    </span>
                  ) : null}
                </Card>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href={campaignPath(campaign.id) as Route} className="sr-only">
        Voltar à campanha
      </Link>
    </div>
  );
}
