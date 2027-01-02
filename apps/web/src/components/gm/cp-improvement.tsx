'use client';

import {
  CP_IP_HELP,
  awardCpIp,
  cpAwardValues,
  cpIpAmount,
  getCpDesk,
  type CpDesk,
  type CpPerson,
} from '@codexveil/database';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';

export function CpQuickAward({ campaignId, party }: { campaignId: string; party: CpPerson[] }) {
  const [selected, setSelected] = useState('');
  const person = party.find((entry) => entry.id === selected);
  return (
    <section className="space-y-3">
      <h3 className="font-semibold">Conceder PM</h3>
      <p className="text-sm text-fg-muted">{CP_IP_HELP}</p>
      <div className="flex flex-wrap gap-2">
        {party.map((entry) => (
          <Button
            key={entry.id}
            className="min-h-11 min-w-0 max-w-full h-auto! py-2 whitespace-normal! [overflow-wrap:anywhere]"
            variant={selected === entry.id ? 'primary' : 'secondary'}
            onClick={() => setSelected(entry.id)}
          >
            Conceder PM a {entry.name}
          </Button>
        ))}
      </div>
      {!party.length ? <p>Nenhum personagem de jogador nesta campanha.</p> : null}
      {person ? (
        <CpImprovement key={person.id} campaignId={campaignId} characterId={person.id} canManage />
      ) : null}
    </section>
  );
}

export function CpImprovement({
  campaignId,
  characterId,
  canManage,
  onSaved,
}: {
  campaignId: string;
  characterId?: string;
  canManage: boolean;
  onSaved?: () => Promise<void>;
}) {
  const [desk, setDesk] = useState<CpDesk | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [all, setAll] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const lock = useRef(false);

  useRealtimeRefresh(
    `pm-mestre:${campaignId}:${characterId ?? 'grupo'}`,
    [
      {
        table: 'characters',
        filter: characterId ? `id=eq.${characterId}` : `campaign_id=eq.${campaignId}`,
      },
    ],
    () => setRevision((value) => value + 1),
  );

  useEffect(() => {
    let active = true;
    getCpDesk(getSupabaseBrowserClient(), campaignId)
      .then((next) => {
        if (active) setDesk(next);
      })
      .catch((error: unknown) => {
        if (active) setNotice(failureMessage(error, 'Não deu certo agora. Tente de novo.'));
      });
    return () => {
      active = false;
    };
  }, [campaignId, revision]);

  const people = (desk?.people ?? []).filter((person) => !characterId || person.id === characterId);
  const awards = cpAwardValues(people, values);
  const submit = async () => {
    if (!awards || !reason.trim() || lock.current || !canManage) return;
    lock.current = true;
    setBusy(true);
    try {
      await awardCpIp(getSupabaseBrowserClient(), campaignId, awards, reason);
      setValues({});
      setReason('');
      setAll('');
      setNotice('PM concedidos e registrados.');
      setRevision((value) => value + 1);
      void onSaved?.().catch(() =>
        setNotice('PM concedidos. Atualize o grupo para ver os saldos.'),
      );
    } catch (error) {
      setNotice(failureMessage(error, 'Não deu certo agora. Tente de novo.'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const input = 'min-w-0 rounded-md border border-border bg-surface p-2';

  return (
    <section className="my-4 flex flex-col gap-3 rounded-lg border border-border p-4">
      <h3 className="font-semibold">Conceder PM</h3>
      <p className="text-sm text-fg-muted">
        {CP_IP_HELP} {characterId ? '' : 'Deixe em branco quem não recebe.'}
      </p>
      {canManage && people.length ? (
        <>
          <div className={characterId ? 'hidden' : 'flex flex-wrap items-end gap-2'}>
            <label className="flex flex-col gap-1 text-sm">
              Mesmo valor para todos
              <input
                className={input}
                inputMode="numeric"
                value={all}
                maxLength={7}
                onChange={(event) => setAll(event.target.value)}
              />
            </label>
            <Button
              variant="secondary"
              disabled={busy || !/^\d+$/.test(all) || Number(all) < 1 || Number(all) > 1_000_000}
              onClick={() => setValues(Object.fromEntries(people.map((p) => [p.id, all])))}
            >
              Preencher todos
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {people.map((person) => (
              <label key={person.id} className="flex flex-col gap-1 text-sm">
                {person.name} · {person.points} PM guardados
                <input
                  className={input}
                  inputMode="numeric"
                  placeholder="PM a conceder"
                  maxLength={7}
                  disabled={busy}
                  value={values[person.id] ?? ''}
                  onChange={(event) => setValues({ ...values, [person.id]: event.target.value })}
                />
              </label>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-sm">
            Motivo
            <input
              className={input}
              maxLength={200}
              value={reason}
              disabled={busy}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <Button disabled={busy || !awards || !reason.trim()} onClick={() => void submit()}>
            {busy
              ? 'Concedendo…'
              : characterId
                ? 'Conceder PM'
                : `Conceder PM (${Object.keys(awards ?? {}).length})`}
          </Button>
        </>
      ) : desk && !people.length ? (
        <p>Nenhum personagem de jogador nesta campanha.</p>
      ) : null}
      {notice ? <p role="status">{notice}</p> : null}
      {!characterId ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-medium">Histórico de PM</h4>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => setRevision((value) => value + 1)}
            >
              Atualizar
            </Button>
          </div>
          <ul className="max-h-80 space-y-2 overflow-auto text-sm">
            {desk?.history.map((entry) => (
              <li key={entry.id} className="break-words border-b border-border pb-2">
                <strong>
                  {entry.name} · {cpIpAmount(entry.amount)}
                </strong>
                <p>{entry.reason}</p>
                <p className="text-xs text-fg-muted">
                  {new Date(entry.at).toLocaleString('pt-BR')} · Saldo de {entry.balance} PM
                </p>
              </li>
            ))}
          </ul>
          {desk && !desk.history.length ? <p>Ainda não houve ganhos ou gastos de PM.</p> : null}
        </>
      ) : null}
    </section>
  );
}
