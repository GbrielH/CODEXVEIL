import {
  getCpDesk,
  setCpContact,
  type CpContactSource,
  type CpDesk,
  type CpPerson,
  type LibraryShare,
} from '@codexveil/database';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/primitives';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { spacing } from '@/lib/theme';

export function useContactRelease(campaignId: string) {
  const [desk, setDesk] = useState<CpDesk | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    getCpDesk(getSupabase(), campaignId, true)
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
        getSupabase(),
        campaignId,
        { ...source, line, everyone, recipients: selected },
        remove,
      );
      setOpen(false);
      refresh();
    } catch (cause) {
      setError(failureMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: spacing[2] }}>
      <Button
        label={source.line ? 'Editar contato liberado' : 'Liberar contato'}
        variant="secondary"
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <>
          <AppText variant="muted">
            A agenda mostra apenas nome, foto e a linha abaixo. O cartão continua com a visibilidade
            que você escolheu.
          </AppText>
          <Field label="Linha pública" value={line} maxLength={200} onChangeText={setLine} />
          <Button
            variant="secondary"
            label={everyone ? '✓ Todos os personagens da mesa' : 'Todos os personagens da mesa'}
            onPress={() => setEveryone(!everyone)}
          />
          {!everyone
            ? people.map((person) => {
                const checked = selected.includes(person.id);
                return (
                  <Button
                    key={person.id}
                    variant={checked ? 'secondary' : 'ghost'}
                    label={`${checked ? '✓ ' : ''}${person.name}`}
                    onPress={() =>
                      setSelected(
                        checked
                          ? selected.filter((id) => id !== person.id)
                          : [...selected, person.id],
                      )
                    }
                  />
                );
              })
            : null}
          {source.line ? (
            <AppText variant="muted">
              Mudar o público ou retirar o contato cancela os repasses anteriores.
            </AppText>
          ) : null}
          <Button
            label={source.line ? 'Salvar contato' : 'Confirmar liberação'}
            disabled={busy || !line.trim() || (!everyone && !selected.length)}
            onPress={() => void save(false)}
          />
          {source.line ? (
            <Button
              label="Retirar contato de todos"
              variant="secondary"
              disabled={busy}
              onPress={() => void save(true)}
            />
          ) : null}
          {error ? <AppText accessibilityLiveRegion="polite">{error}</AppText> : null}
        </>
      ) : null}
    </View>
  );
}
