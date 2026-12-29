import { awardCpIp, cpAwardValues, getCpDesk, type CpDesk } from '@codexveil/database';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { AppText, Card, CardTitle } from '@/components/ui/primitives';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { spacing } from '@/lib/theme';
import { useGmTable } from './gm-table';

export function CpImprovement() {
  const { campaign, canManage, refresh } = useGmTable();
  const [desk, setDesk] = useState<CpDesk | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [all, setAll] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    getCpDesk(getSupabase(), campaign.id)
      .then((next) => {
        if (active) setDesk(next);
      })
      .catch((error: unknown) => {
        if (active) setNotice(failureMessage(error));
      });
    return () => {
      active = false;
    };
  }, [campaign.id, revision]);

  const people = desk?.people ?? [];
  const awards = cpAwardValues(people, values);
  const submit = async () => {
    if (!awards || !reason.trim() || lock.current || !canManage) return;
    lock.current = true;
    setBusy(true);
    try {
      await awardCpIp(getSupabase(), campaign.id, awards, reason);
      setValues({});
      setReason('');
      setAll('');
      setNotice('PM concedidos e registrados.');
      setRevision((value) => value + 1);
      void refresh().catch(() => setNotice('PM concedidos. Atualize o grupo para ver os saldos.'));
    } catch (error) {
      setNotice(failureMessage(error));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardTitle
        title="Pontos de Melhoria"
        description="No fim da sessão, preencha os ganhos de cada personagem. Deixe em branco quem não recebe."
      />
      {canManage && people.length ? (
        <>
          <Field
            label="Mesmo valor para todos"
            keyboardType="number-pad"
            maxLength={7}
            value={all}
            onChangeText={setAll}
          />
          <Button
            variant="secondary"
            label="Preencher todos"
            disabled={busy || !/^\d+$/.test(all) || Number(all) < 1 || Number(all) > 1_000_000}
            onPress={() => setValues(Object.fromEntries(people.map((p) => [p.id, all])))}
          />
          {people.map((person) => (
            <Field
              key={person.id}
              label={`${person.name} · ${person.points} PM guardados`}
              keyboardType="number-pad"
              placeholder="PM a conceder"
              maxLength={7}
              editable={!busy}
              value={values[person.id] ?? ''}
              onChangeText={(value) => setValues({ ...values, [person.id]: value })}
            />
          ))}
          <Field
            label="Motivo"
            maxLength={200}
            editable={!busy}
            value={reason}
            onChangeText={setReason}
          />
          <Button
            label={busy ? 'Concedendo…' : `Conceder PM (${Object.keys(awards ?? {}).length})`}
            disabled={busy || !awards || !reason.trim()}
            onPress={() => void submit()}
          />
        </>
      ) : desk && !people.length ? (
        <AppText>Nenhum personagem de jogador nesta campanha.</AppText>
      ) : null}
      {notice ? <AppText accessibilityLiveRegion="polite">{notice}</AppText> : null}
      <CardTitle title="Histórico de concessões" />
      <Button
        variant="secondary"
        label="Atualizar"
        disabled={busy}
        onPress={() => setRevision((value) => value + 1)}
      />
      {desk?.history.map((entry) => (
        <View key={entry.id} style={{ gap: spacing[1] }}>
          <AppText>
            {entry.name} · +{entry.amount} PM
          </AppText>
          <AppText>{entry.reason}</AppText>
          <AppText variant="muted">
            {new Date(entry.at).toLocaleString('pt-BR')} · Saldo após a concessão de {entry.balance}{' '}
            PM
          </AppText>
        </View>
      ))}
      {desk && !desk.history.length ? <AppText>Nenhuma concessão registrada.</AppText> : null}
    </Card>
  );
}
