'use client';

import {
  getCpDesk,
  setCpContact,
  type CpContactSource,
  type CpDesk,
  type CpPerson,
  type LibraryShare,
} from '@codexveil/database';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export function useContactRelease(campaignId: string) {
  const [desk, setDesk] = useState<CpDesk | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    getCpDesk(getSupabaseBrowserClient(), campaignId, true)
      .then((next) => {
        if (active) setDesk(next);
      })
      .catch(() => {
        if (active) setDesk(null);
      });
    return () => {
      active = false;
    };
  }, [campaignId, revision]);

  return function contactFor(share: LibraryShare) {
    if (!desk || (share.kind !== 'sheet' && share.kind !== 'creature')) return null;
    const source = desk.sources.find(
      (entry) => entry.id === share.id && entry.full === (share.kind === 'sheet'),
    );
    if (!source) return null;
    return (
      <ContactRelease
        key={`${campaignId}:${source.id}:${JSON.stringify(source)}`}
        campaignId={campaignId}
        source={source}
        people={desk.people}
        refresh={() => setRevision((value) => value + 1)}
      />
    );
  };
}

function ContactRelease({
  campaignId,
  source,
  people,
  refresh,
}: {
  campaignId: string;
  source: CpContactSource;
  people: CpPerson[];
  refresh: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [line, setLine] = useState(source.line ?? '');
  const [everyone, setEveryone] = useState(source.everyone);
  const [selected, setSelected] = useState(source.recipients);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (remove: boolean) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await setCpContact(
        getSupabaseBrowserClient(),
        campaignId,
        { ...source, line, everyone, recipients: selected },
        remove,
      );
      setOpen(false);
      refresh();
    } catch (cause) {
      setError(failureMessage(cause, 'Não deu certo agora. Tente de novo.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-2">
      <Button type="button" variant="secondary" onClick={() => setOpen(!open)}>
        {source.line ? 'Editar contato liberado' : 'Liberar contato'}
      </Button>
      {open ? (
        <>
          <p className="text-xs text-fg-secondary">
            A agenda mostra apenas nome, foto e a linha abaixo. O cartão continua com a visibilidade
            que você escolheu.
          </p>
          <label className="flex flex-col gap-1 text-sm">
            Linha pública
            <input
              value={line}
              maxLength={200}
              className="min-w-0 rounded-md border border-border bg-surface p-2"
              onChange={(event) => setLine(event.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={everyone}
              onChange={(event) => setEveryone(event.target.checked)}
            />
            Todos os personagens da mesa
          </label>
          {!everyone
            ? people.map((person) => (
                <label key={person.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selected.includes(person.id)}
                    onChange={(event) =>
                      setSelected(
                        event.target.checked
                          ? [...selected, person.id]
                          : selected.filter((id) => id !== person.id),
                      )
                    }
                  />
                  {person.name}
                </label>
              ))
            : null}
          {source.line ? (
            <p className="text-xs text-fg-muted">
              Mudar o público ou retirar o contato cancela os repasses anteriores.
            </p>
          ) : null}
          <Button
            type="button"
            disabled={busy || !line.trim() || (!everyone && !selected.length)}
            onClick={() => void save(false)}
          >
            {source.line ? 'Salvar contato' : 'Confirmar liberação'}
          </Button>
          {source.line ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void save(true)}
            >
              Retirar contato de todos
            </Button>
          ) : null}
          {error ? <p role="alert">{error}</p> : null}
        </>
      ) : null}
    </div>
  );
}
