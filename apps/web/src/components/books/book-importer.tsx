'use client';

import { bookSourceFile, importBookPack, uploadBookAssets } from '@codexveil/database';
import {
  BOOK_PARSER_VERSIONS,
  readBookPack,
  type ReadBook,
  type ReadBookIssue,
} from '@codexveil/rpg-systems/book-reader';
import { FileUp, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { bookKindLabel } from '@/lib/books';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

type State =
  | { step: 'idle' }
  | {
      step: 'ready';
      fileName: string;
      bytes: ArrayBuffer;
      pack: ReadBook;
      issues: ReadBookIssue[];
      replaces: boolean;
    }
  | { step: 'importing'; fileName: string; done: number; total: number }
  | { step: 'error'; message: string };

function counts(pack: ReadBook): [string, number][] {
  const map = new Map<string, number>();
  for (const entry of pack.entries) map.set(entry.kind, (map.get(entry.kind) ?? 0) + 1);
  return [...map];
}

/**
 * Importa um pacote de livro (JSON gerado do exemplar do próprio usuário). O arquivo é lido e
 * validado no navegador e enviado em lotes direto ao banco, com a sessão do usuário (RLS). O
 * original fica na área privada do usuário, para o livro ser atualizado sem importar de novo.
 */
export function BookImporter({ userId, existingKeys }: { userId: string; existingKeys: string[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ step: 'idle' });

  const [dragging, setDragging] = useState(false);
  const read = async (file: File) => {
    try {
      const bytes = await file.arrayBuffer();
      const parsed = readBookPack(JSON.parse(new TextDecoder().decode(bytes)) as unknown);
      setState({
        step: 'ready',
        fileName: file.name,
        bytes,
        pack: parsed.pack,
        issues: parsed.issues,
        replaces: existingKeys.includes(parsed.pack.book.id),
      });
    } catch (error) {
      setState({
        step: 'error',
        message:
          error instanceof SyntaxError
            ? 'Não consegui ler este arquivo. Escolha o arquivo do livro que termina em .json (o PDF não serve).'
            : failureMessage(error, 'Este arquivo não é um livro preparado para o Codexveil.'),
      });
    } finally {
      if (input.current) input.current.value = '';
    }
  };

  const start = async () => {
    if (state.step !== 'ready') return;
    const { pack, fileName, bytes } = state;
    setState({ step: 'importing', fileName, done: 0, total: pack.entries.length });
    try {
      await importBookPack(
        getSupabaseBrowserClient(),
        userId,
        {
          systemId: pack.systemId,
          book: pack.book,
          entries: pack.entries,
          parserVersion: BOOK_PARSER_VERSIONS[pack.systemId],
          source: bookSourceFile(fileName, bytes),
        },
        (done, total) => setState({ step: 'importing', fileName, done, total }),
      );
      if (pack.assets?.length) {
        const entries = pack.entries.length;
        await uploadBookAssets(
          getSupabaseBrowserClient(),
          pack.systemId,
          pack.book.id,
          pack.assets,
          (done, total) =>
            setState({ step: 'importing', fileName, done: entries + done, total: entries + total }),
        );
      }
      setState({ step: 'idle' });
      router.refresh();
    } catch (error) {
      setState({
        step: 'error',
        message: failureMessage(
          error,
          'A importação não terminou. Importe o arquivo de novo: o livro incompleto é substituído.',
        ),
      });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label="Escolher arquivo do livro"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void read(file);
        }}
      />
      {state.step === 'idle' || state.step === 'error' ? (
        // Arraste o arquivo para a área ou clique no botão.
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files?.[0];
            if (file) void read(file);
          }}
          className={`flex flex-col items-center gap-3 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors ${dragging ? 'border-wine-400 bg-wine-900/30' : 'border-line'}`}
        >
          <p className="text-sm text-fg-muted">Arraste o arquivo do livro (.json) para cá ou</p>
          <Button
            icon={<FileUp className="h-4 w-4" aria-hidden="true" />}
            onClick={() => input.current?.click()}
          >
            Escolher arquivo do livro (.json)
          </Button>
        </div>
      ) : null}
      {state.step === 'error' ? <Alert tone="danger">{state.message}</Alert> : null}

      {state.step === 'ready' ? (
        <div className="flex flex-col gap-3 rounded-md border border-line bg-sunken p-4">
          <p className="font-display text-lg text-fg">{state.pack.book.name}</p>
          <p className="text-xs text-fg-muted">{state.fileName}</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-secondary">
            {counts(state.pack).map(([kind, total]) => (
              <li key={kind}>
                {bookKindLabel(state.pack.systemId, kind)}:{' '}
                <strong className="text-fg">{total}</strong>
              </li>
            ))}
            {state.pack.assets?.length ? (
              <li>
                Imagens: <strong className="text-fg">{state.pack.assets.length}</strong>
              </li>
            ) : null}
          </ul>
          {state.issues.length > 0 ? (
            <Alert
              tone="warning"
              title={`${state.issues.length} entrada(s) com problema ficam de fora`}
            >
              <ul className="list-disc pl-4 text-xs">
                {state.issues.slice(0, 8).map((issue) => (
                  <li key={issue.index}>
                    {issue.key ? `${issue.kind} ${issue.key}: ` : `Entrada ${issue.index + 1}: `}
                    {issue.message}
                  </li>
                ))}
              </ul>
            </Alert>
          ) : null}
          {state.replaces ? (
            <Alert tone="info">Você já importou este livro: a versão atual será substituída.</Alert>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              icon={<Upload className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void start()}
            >
              Importar {state.pack.entries.length} entradas
            </Button>
            <Button variant="ghost" onClick={() => setState({ step: 'idle' })}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : null}

      {state.step === 'importing' ? (
        <div className="flex flex-col gap-2" role="status" aria-live="polite">
          <p className="text-sm text-fg-secondary">
            Importando {state.fileName}… {state.done} de {state.total}
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-sunken">
            <div
              className="h-full bg-wine-500 transition-[width]"
              style={{
                width: `${state.total ? Math.round((state.done / state.total) * 100) : 0}%`,
              }}
            />
          </div>
          <p className="text-xs text-fg-muted">Não feche a página até terminar.</p>
        </div>
      ) : null}
    </div>
  );
}
