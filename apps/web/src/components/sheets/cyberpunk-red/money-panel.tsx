'use client';

import { listMoneyLog, type MoneyLogEntry } from '@codexveil/database';
import {
  CP_MONEY_KEY,
  CP_MONEY_MAX,
  CP_MONEY_TEXT_MAX,
  moveMoney,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Coins } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { TextField } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/use-confirm';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import type { CpSheetApi } from './api';

const eb = (value: number) => `${value.toLocaleString('pt-BR')}eb`;

/**
 * Edinhos da ficha: saldo, entrada e saída (sempre com descrição) e o histórico. O mestre usa o
 * mesmo quadro na ficha do jogador para enviar e retirar; as linhas dele saem marcadas.
 */
export function MoneyPanel({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, characterId, canPlay, busy } = api;
  const [value, setValue] = useState('');
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const [log, setLog] = useState<MoneyLogEntry[] | 'erro' | null>(null);
  const [confirm, dialog] = useConfirm();
  // A linha nasce no banco junto com a ficha: enquanto grava, a descrição ainda está na ficha.
  const saving = sheet.moneyNote !== undefined;
  useEffect(() => {
    if (saving) return;
    let gone = false;
    listMoneyLog(getSupabaseBrowserClient(), characterId, 100)
      .then((rows) => {
        if (!gone) setLog(rows.filter((row) => row.resourceKey === CP_MONEY_KEY));
      })
      .catch(() => {
        if (!gone) setLog((current) => (Array.isArray(current) ? current : 'erro'));
      });
    return () => {
      gone = true;
    };
  }, [characterId, sheet.money, saving]);

  const amount = Number(value) || 0;
  const locked = !canPlay || busy;
  const submit = (sign: 1 | -1) =>
    void api.run(async () => {
      setTried(true);
      if (!amount || !text.trim()) return;
      const first = moveMoney(sheet, sign * amount, text);
      if (!first.ok && first.reason !== 'sem_saldo')
        return api.notify('warning', 'Nada foi gravado', first.message);
      const allowDebt =
        !first.ok &&
        (await confirm({
          title: 'Ficar com saldo negativo?',
          description: `${first.message} O personagem fica devendo.`,
          confirmLabel: 'Tirar mesmo assim',
        }));
      if (!first.ok && !allowDebt) return;
      // A conta é refeita sobre a ficha do momento: outra entrada pode ter chegado.
      let refused = '';
      const saved = await api.update((current) => {
        const move = moveMoney(current, sign * amount, text, { allowDebt });
        refused = move.ok ? '' : move.message;
        return move.ok ? move.sheet : current;
      });
      if (!saved) return;
      if (refused) return api.notify('warning', 'Nada foi gravado', refused);
      setValue('');
      setText('');
      setTried(false);
      api.notify('success', `${sign > 0 ? 'Entrou' : 'Saiu'} ${eb(amount)}`, text.trim());
    });

  return (
    <Card ornate>
      {dialog}
      <CardHeader
        icon={<Coins className="h-5 w-5" aria-hidden="true" />}
        title={eb(sheet.money)}
        description={
          api.showHumanity
            ? 'Edinhos (eurodólares) do personagem. O que você enviar ou retirar aqui aparece no histórico do jogador.'
            : 'Edinhos (eurodólares), o dinheiro do personagem. Compras saem daqui e entram no histórico sozinhas.'
        }
      />
      {canPlay ? (
        <div className="flex flex-wrap items-start gap-3">
          <TextField
            id={`${id}-valor`}
            label="Valor (eb)"
            inputMode="numeric"
            value={value}
            error={tried && !amount ? 'Digite o valor.' : undefined}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, '').slice(0, 8);
              setValue(digits && String(Math.min(CP_MONEY_MAX, Number(digits))));
            }}
            fieldClassName="w-32"
          />
          <TextField
            id={`${id}-texto`}
            label="Descrição (obrigatória)"
            value={text}
            maxLength={CP_MONEY_TEXT_MAX}
            placeholder="Ex.: pagamento do trabalho, aluguel, roubaram na rua"
            error={tried && !text.trim() ? 'Escreva do que é este valor.' : undefined}
            onChange={(event) => setText(event.target.value)}
            fieldClassName="min-w-52 flex-1"
          />
          <div className="flex basis-full flex-wrap gap-2">
            <Button variant="secondary" disabled={locked} onClick={() => submit(1)}>
              {api.showHumanity ? 'Enviar' : 'Receber'}
            </Button>
            <Button variant="ghost" disabled={locked} onClick={() => submit(-1)}>
              {api.showHumanity ? 'Retirar' : 'Gastar'}
            </Button>
          </div>
        </div>
      ) : null}
      <details className="mt-4" open={Array.isArray(log) && log.length > 0 && log.length <= 5}>
        <summary className="cursor-pointer text-sm text-fg-secondary">
          Histórico{Array.isArray(log) && log.length ? ` (${log.length})` : ''}
        </summary>
        <MoneyHistory log={log} />
      </details>
    </Card>
  );
}

/** Linhas do histórico: descrição, data, valor e saldo depois. */
export function MoneyHistory({ log }: { log: MoneyLogEntry[] | 'erro' | null }) {
  if (log === null) return <p className="mt-2 text-sm text-fg-muted">Carregando…</p>;
  if (log === 'erro')
    return (
      <p className="mt-2 text-sm text-fg-muted">
        Não foi possível ler o histórico. Recarregue a página.
      </p>
    );
  if (!log.length)
    return (
      <p className="mt-2 text-sm text-fg-muted">
        Nenhum movimento ainda. A próxima entrada, saída ou compra aparece aqui.
      </p>
    );
  return (
    <ul className="mt-2 divide-y divide-line text-sm">
      {log.map((entry) => (
        <li key={entry.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
          <span className="min-w-40 flex-1 text-fg">
            {entry.description} {entry.byGm ? <Badge tone="info">Mestre</Badge> : null}
            <span className="block text-xs text-fg-muted" suppressHydrationWarning>
              {new Date(entry.createdAt).toLocaleString('pt-BR', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </span>
          </span>
          <span className="text-right">
            <span
              className={`tabular block font-medium ${entry.amount > 0 ? 'text-success' : 'text-ember-300'}`}
            >
              {entry.amount > 0 ? '+' : '−'}
              {eb(Math.abs(entry.amount))}
            </span>
            <span className="tabular text-xs text-fg-muted">saldo {eb(entry.balance)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
