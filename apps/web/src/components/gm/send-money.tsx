'use client';

import {
  listMoneyLog,
  moveCpMoney,
  type MoneyLogEntry,
  type PartyCharacter,
} from '@codexveil/database';
import {
  CP_MONEY_KEY,
  CP_MONEY_MAX,
  CP_MONEY_TEXT_MAX,
  cyberpunkSheetSchema,
  moveMoney,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useEffect, useId, useState } from 'react';
import { MoneyHistory } from '@/components/sheets/cyberpunk-red/money-panel';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/use-confirm';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

const eb = (value: number) => `${value.toLocaleString('pt-BR')}eb`;

/**
 * O mestre envia ou retira edinhos: escolhe quem, escreve o motivo e o valor. A soma é feita no
 * banco sobre o saldo do momento, e a linha entra no histórico da ficha do jogador.
 */
export function SendMoney({
  characters,
  canManage,
  onSaved,
}: {
  characters: { character: PartyCharacter; npc: boolean }[];
  canManage: boolean;
  onSaved: () => Promise<void>;
}) {
  const id = useId();
  const { toast } = useToast();
  const [confirm, dialog] = useConfirm();
  const [who, setWho] = useState('');
  const [value, setValue] = useState('');
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<{ who: string; rows: MoneyLogEntry[] | 'erro' } | null>(null);
  // Só quem tem ficha de Cyberpunk legível: o saldo sai dela.
  const options = characters.flatMap(({ character, npc }) => {
    const sheet = cyberpunkSheetSchema.safeParse(character.sheet).data;
    return sheet ? [{ id: character.id, name: character.name, npc, sheet }] : [];
  });
  const target = options.find((option) => option.id === who);
  const money = target?.sheet.money;
  const amount = Number(value) || 0;

  useEffect(() => {
    if (!who) return;
    let gone = false;
    listMoneyLog(getSupabaseBrowserClient(), who, 20)
      .then((rows) => {
        if (!gone) setLog({ who, rows: rows.filter((row) => row.resourceKey === CP_MONEY_KEY) });
      })
      .catch(() => {
        if (!gone) setLog({ who, rows: 'erro' });
      });
    return () => {
      gone = true;
    };
  }, [who, money]);

  const submit = async (sign: 1 | -1) => {
    setTried(true);
    if (!target || !amount || !text.trim()) return;
    const move = moveMoney(target.sheet, sign * amount, text);
    if (!move.ok && move.reason !== 'sem_saldo') {
      toast({ tone: 'warning', title: 'Nada foi gravado', description: move.message });
      return;
    }
    if (
      !move.ok &&
      !(await confirm({
        title: `Deixar ${target.name} devendo?`,
        description: move.message,
        confirmLabel: 'Retirar mesmo assim',
      }))
    )
      return;
    setBusy(true);
    try {
      const saved = await moveCpMoney(
        getSupabaseBrowserClient(),
        target.id,
        sign * amount,
        text,
        !move.ok,
      );
      toast({
        tone: 'success',
        title: `${eb(amount)} ${sign > 0 ? 'para' : 'a menos para'} ${target.name}`,
        description: `Saldo agora: ${eb(saved.money)}.`,
      });
      setValue('');
      setText('');
      setTried(false);
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'Nada foi gravado',
        description: failureMessage(error, 'Tente de novo.'),
      });
    } finally {
      setBusy(false);
      await onSaved();
    }
  };

  if (!options.length)
    return (
      <p className="text-sm text-fg-muted">
        Nenhum personagem na campanha ainda. Cada jogador vincula o dele em Convites.
      </p>
    );
  return (
    <div className="flex flex-col gap-3">
      {dialog}
      <p className="text-xs text-fg-secondary">
        O valor cai na hora na ficha, e o jogador vê a descrição no histórico dele, marcada como
        “Mestre”.
      </p>
      <SelectField
        id={`${id}-quem`}
        label="Personagem"
        value={who}
        searchThreshold={3}
        placeholder="Escolha quem"
        error={tried && !target ? 'Escolha o personagem.' : undefined}
        hint={target ? `Saldo: ${eb(target.sheet.money)}` : undefined}
        onChange={(event) => setWho(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
            {option.npc ? ' (NPC)' : ''}
          </option>
        ))}
      </SelectField>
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
          placeholder="Ex.: pagamento do trabalho no porto"
          error={tried && !text.trim() ? 'Escreva do que é este valor.' : undefined}
          onChange={(event) => setText(event.target.value)}
          fieldClassName="min-w-48 flex-1"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!canManage || busy} onClick={() => void submit(1)}>
          Enviar
        </Button>
        <Button variant="secondary" disabled={!canManage || busy} onClick={() => void submit(-1)}>
          Retirar
        </Button>
      </div>
      {target ? (
        <section aria-label={`Histórico de ${target.name}`}>
          <h4 className="text-sm font-medium">Histórico de {target.name}</h4>
          <MoneyHistory log={log?.who === who ? log.rows : null} />
        </section>
      ) : null}
    </div>
  );
}
