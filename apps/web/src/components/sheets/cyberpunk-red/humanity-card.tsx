'use client';

import {
  CP_THERAPY_GM_HELP,
  gmSetHumanity,
  humanityAccount,
  type CyberpunkSheet,
  type HumanityChange,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useId, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { TextField } from '@/components/ui/field';
import { SavedNumber, type CpSheetApi } from './api';

const signed = (value: number) => (value < 0 ? `−${-value}` : `+${value}`);

/** A conta da máxima, parcela por parcela, e o que a terapia devolve. Só para a vista do mestre. */
export function HumanityAccountView({ sheet }: { sheet: CyberpunkSheet }) {
  const account = humanityAccount(sheet);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <table className="w-full">
        <caption className="mb-1 text-left text-xs text-fg-muted">
          Como a máxima é calculada
        </caption>
        <tbody>
          {account.parts.map((part, index) => (
            <tr key={part.key} className="border-t border-line align-top">
              <th scope="row" className="py-1.5 pr-3 text-left font-normal text-fg">
                {part.label}
                <span className="block text-xs text-fg-muted">{part.source}</span>
              </th>
              <td className="tabular py-1.5 text-right text-fg">
                {index ? signed(part.value) : part.value}
              </td>
            </tr>
          ))}
          <tr className="border-t border-line-strong">
            <th scope="row" className="py-1.5 pr-3 text-left font-medium">
              Máxima pelo livro
            </th>
            <td className="tabular py-1.5 text-right font-medium">{account.book}</td>
          </tr>
          {account.manual ? (
            <tr className="border-t border-line">
              <th scope="row" className="py-1.5 pr-3 text-left font-medium">
                Máxima que vale: a sua <Badge tone="warning">Manual</Badge>
              </th>
              <td className="tabular py-1.5 text-right font-medium">{account.max}</td>
            </tr>
          ) : null}
        </tbody>
      </table>
      {account.free.length ? (
        <p className="text-xs text-fg-muted">
          Não baixam a máxima, porque não custaram Humanidade: {account.free.join(', ')}.
        </p>
      ) : null}
      <p className="text-xs text-fg-secondary">
        <strong className="text-fg">Terapia:</strong>{' '}
        {account.therapy
          ? `ainda devolve até ${account.therapy} (de ${account.current} a ${account.max}).`
          : 'não tem o que devolver agora.'}{' '}
        {account.locked ? `Outros ${account.locked} ela não devolve. ` : ''}
        {CP_THERAPY_GM_HELP}
      </p>
    </div>
  );
}

/** Humanidade em números na ficha, com a conta, a máxima editável e o registro. Só o mestre vê. */
export function HumanityCard({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, derived, canPlay, busy } = api;
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState('');
  const account = humanityAccount(sheet);
  const locked = !canPlay || busy || !reason.trim();
  // Todo ajuste passa pelo registro com motivo, para o mestre lembrar por que mudou.
  const adjust = (change: HumanityChange) =>
    void api.run(async () => {
      if (await api.update((current) => gmSetHumanity(current, change, reason))) setReason('');
    });
  return (
    <Card>
      <CardHeader
        title={`Humanidade ${account.current} de ${account.max} (só o mestre vê)`}
        description="O jogador nunca vê estes números, só a frase no topo da ficha. O painel com o grupo inteiro fica na aba Jogo da campanha, no botão Humanidade."
      />
      <HumanityAccountView sheet={sheet} />
      <TextField
        id={`${id}-reason`}
        label="Motivo do ajuste (obrigatório, vai para o registro)"
        value={reason}
        maxLength={200}
        placeholder="Ex.: trauma na cena do porto"
        hint={reason.trim() ? undefined : 'Escreva o motivo para liberar os ajustes abaixo.'}
        onChange={(event) => setReason(event.target.value)}
        disabled={!canPlay}
        fieldClassName="my-4"
      />
      <div className="flex flex-wrap items-end gap-3">
        <SavedNumber
          id={`${id}-max`}
          label="Humanidade máxima"
          value={account.max}
          min={0}
          max={200}
          disabled={locked}
          onSave={(value) => adjust({ max: value })}
          className="w-40"
        />
        {account.manual ? (
          <Button variant="secondary" disabled={locked} onClick={() => adjust({ max: null })}>
            Voltar ao cálculo do livro ({account.book})
          </Button>
        ) : null}
        {sheet.humanity.permanentLoss ? (
          <Button
            variant="ghost"
            disabled={locked}
            onClick={() => adjust({ clearPermanent: true })}
          >
            Devolver a perda permanente ({sheet.humanity.permanentLoss})
          </Button>
        ) : null}
        <p className="basis-full text-xs text-fg-muted">{account.origin}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
        <SavedNumber
          id={`${id}-current`}
          label="Atual (valor exato)"
          value={sheet.humanity.current}
          min={-200}
          max={account.max}
          disabled={locked}
          onSave={(value) => adjust({ current: value })}
          className="w-36"
        />
        <SavedNumber
          id={`${id}-amount`}
          label="Quantidade"
          value={amount}
          min={1}
          max={100}
          disabled={!canPlay}
          onSave={setAmount}
          className="w-28"
        />
        <Button
          variant="secondary"
          disabled={locked}
          onClick={() => adjust({ current: account.current - amount })}
        >
          Perder
        </Button>
        <Button
          variant="ghost"
          disabled={locked || account.therapy === 0}
          onClick={() => adjust({ current: account.current + amount })}
        >
          Recuperar
        </Button>
        <p className="basis-full text-xs text-fg-muted">
          Perder: trauma, algo horrível, drogas. Recuperar: correção sua; a terapia fica na aba
          Jogo. EMP atual {derived.stats.emp} de {sheet.stats.emp}.
        </p>
      </div>
      {sheet.humanity.log.length ? (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm text-fg-secondary">
            Registro de ajustes ({sheet.humanity.log.length})
          </summary>
          <ul className="mt-2 flex flex-col gap-1 text-xs text-fg-muted">
            {sheet.humanity.log.map((entry, index) => (
              <li key={`${entry.at}-${index}`}>
                <span className="tabular">
                  {new Date(entry.at).toLocaleString('pt-BR', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </span>
                {' · '}
                {entry.text}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Card>
  );
}
