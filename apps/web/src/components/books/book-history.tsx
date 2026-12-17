'use client';

import {
  describeBookRevision,
  getBookPack,
  outdatedBookPacks,
  reprocessBookPack,
  resumeBookUpdates,
  rollbackBookUpdate,
  type BookRevision,
  type BookRevisionItem,
} from '@codexveil/database';
import { BOOK_PARSER_VERSIONS } from '@codexveil/rpg-systems/book-versions';
import { History, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { failureMessage } from '@/lib/client-errors';
import { bookKindLabel } from '@/lib/books';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

const FIELD_LABELS: Record<string, string> = {
  name: 'nome',
  hp: 'pontos de vida',
  hitPoints: 'pontos de vida',
  hpFormula: 'dados de vida',
  manaPoints: 'pontos de mana',
  pvInitial: 'PV iniciais',
  pvPerLevel: 'PV por nível',
  pmPerLevel: 'PM por nível',
  ac: 'classe de armadura',
  defense: 'defesa',
  cr: 'nível de desafio',
  challenge: 'nível de desafio',
  speed: 'deslocamento',
  size: 'tamanho',
  attributes: 'atributos',
  abilities: 'atributos e habilidades',
  skills: 'perícias',
  price: 'preço',
  level: 'círculo',
  circle: 'círculo',
};

function describeFields(item: BookRevisionItem): string {
  if (item.isNew) return 'novo';
  return item.fields
    .map(({ field, from, to }) => {
      const label = FIELD_LABELS[field] ?? 'outros dados';
      return to === undefined ? label : `${label}: ${from ?? 'vazio'} → ${to ?? 'vazio'}`;
    })
    .filter((text, index, all) => all.indexOf(text) === index)
    .join(', ');
}

/** Histórico das atualizações automáticas de um livro, com a opção de voltar a última. */
export function BookHistory({
  packId,
  systemId,
  dataVersion,
  updatesHeld,
  revisions,
}: {
  packId: string;
  systemId: string;
  dataVersion: number;
  updatesHeld: boolean;
  revisions: BookRevision[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (revisions.length === 0) return null;
  const current = revisions.find((revision) => !revision.undone);

  const resume = async () => {
    setBusy(true);
    setError(null);
    try {
      const client = getSupabaseBrowserClient();
      await resumeBookUpdates(client, packId);
      const pack = await getBookPack(client, packId);
      const version = BOOK_PARSER_VERSIONS[systemId];
      if (pack && version && outdatedBookPacks([pack], BOOK_PARSER_VERSIONS).length > 0)
        await reprocessBookPack(
          client,
          pack,
          version,
          await import('@codexveil/rpg-systems/book-reader'),
        );
      router.refresh();
    } catch (failure) {
      setError(failureMessage(failure, 'Não foi possível atualizar o livro.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 text-sm">
      <details>
        <summary className="cursor-pointer text-fg-secondary">Atualizações do livro</summary>
        <ol className="mt-2 flex max-h-72 flex-col gap-3 overflow-y-auto">
          {revisions.map((revision) => (
            <li key={revision.id} className="border-l border-line pl-3">
              <p className="text-fg">
                Versão {revision.version} (
                {new Date(revision.createdAt).toLocaleDateString('pt-BR', {
                  timeZone: 'America/Sao_Paulo',
                })}
                ){revision.undone ? ', desfeita' : ''}
              </p>
              <p className="text-fg-muted">
                {describeBookRevision(revision)} {revision.notes.join(' ')}
              </p>
              <ul className="mt-1 text-xs text-fg-muted">
                {revision.items.map((item) => (
                  <li key={`${item.kind}:${item.key}`}>
                    {bookKindLabel(systemId, item.kind, 'one')} {item.name}: {describeFields(item)}
                  </li>
                ))}
                {revision.added + revision.changed > revision.items.length ? (
                  <li>E mais {revision.added + revision.changed - revision.items.length}.</li>
                ) : null}
              </ul>
              {revision.kept > 0 ? (
                <p className="mt-1 text-xs text-fg-muted">
                  {revision.kept} registro(s) que a nova leitura não trouxe foram mantidos.
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      </details>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        {current?.undoable ? (
          <ConfirmDialog
            trigger={(open) => (
              <Button
                size="sm"
                variant="ghost"
                icon={<History className="h-4 w-4" aria-hidden="true" />}
                onClick={open}
              >
                Voltar à versão {current.fromVersion}
              </Button>
            )}
            title={`Voltar da versão ${dataVersion} para a ${current.fromVersion}?`}
            description="O conteúdo do livro volta a ser o de antes desta atualização, para você e para as campanhas em que ele está liberado. As fichas não mudam. A atualização desfeita não volta sozinha: só uma versão mais nova, ou o botão de atualizar de novo."
            confirmLabel="Voltar versão"
            tone="primary"
            onConfirm={async () => {
              try {
                await rollbackBookUpdate(getSupabaseBrowserClient(), packId);
              } catch (failure) {
                throw new Error(failureMessage(failure, 'Não foi possível voltar a versão.'));
              }
              router.refresh();
            }}
          />
        ) : null}
        {updatesHeld ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void resume()}
          >
            {busy ? 'Atualizando…' : 'Atualizar de novo'}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
