import { listMoneyLog, type MoneyLogEntry } from '@codexveil/database';
import {
  CP_MONEY_KEY,
  CP_MONEY_MAX,
  CP_MONEY_TEXT_MAX,
  moveMoney,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useEffect, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { AppText, Badge } from '@/components/ui/primitives';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import { NeonCard, Row, eb, type CpMobileApi } from './ui';

/** Só dígitos, até o teto aceito: o campo nunca guarda um valor que a gravação recusaria. */
export function moneyDigits(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return digits && String(Math.min(CP_MONEY_MAX, Number(digits)));
}

/**
 * Edinhos da ficha: saldo, entrada e saída (sempre com descrição) e o histórico. O mestre usa o
 * mesmo quadro na ficha do jogador para enviar e retirar; as linhas dele saem marcadas.
 */
export function MoneyPanel({ api }: { api: CpMobileApi }) {
  const { sheet, characterId, canPlay, busy } = api;
  const [value, setValue] = useState('');
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState<MoneyLogEntry[] | 'erro' | null>(null);
  const confirm = useConfirm();
  useUnsavedWork(text.trim() !== '' || value !== '');
  // A linha nasce no banco junto com a ficha: enquanto grava, a descrição ainda está na ficha.
  const saving = sheet.moneyNote !== undefined;
  useEffect(() => {
    if (saving) return;
    let gone = false;
    listMoneyLog(getSupabase(), characterId, 100)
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
      Keyboard.dismiss();
      const first = moveMoney(sheet, sign * amount, text);
      if (!first.ok && first.reason !== 'sem_saldo')
        return api.notify('warning', 'Nada foi gravado', first.message);
      const allowDebt =
        !first.ok &&
        (await confirm({
          title: 'Ficar com saldo negativo?',
          message: `${first.message} O personagem fica devendo.`,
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
    <NeonCard
      title={eb(sheet.money)}
      description={
        api.showHumanity
          ? 'Edinhos (eurodólares) do personagem. O que você enviar ou retirar aqui aparece no histórico do jogador.'
          : 'Edinhos (eurodólares), o dinheiro do personagem. Compras saem daqui e entram no histórico sozinhas.'
      }
    >
      {canPlay ? (
        <>
          <Field
            label="Valor (eb)"
            keyboardType="number-pad"
            value={value}
            error={tried && !amount ? 'Digite o valor.' : undefined}
            onChangeText={(next) => setValue(moneyDigits(next))}
          />
          <Field
            label="Descrição (obrigatória)"
            value={text}
            maxLength={CP_MONEY_TEXT_MAX}
            placeholder="Ex.: pagamento do trabalho, aluguel, roubaram na rua"
            error={tried && !text.trim() ? 'Escreva do que é este valor.' : undefined}
            onChangeText={setText}
          />
          <Row>
            <Button
              compact
              variant="secondary"
              label={api.showHumanity ? 'Enviar' : 'Receber'}
              disabled={locked}
              onPress={() => submit(1)}
            />
            <Button
              compact
              variant="ghost"
              label={api.showHumanity ? 'Retirar' : 'Gastar'}
              disabled={locked}
              onPress={() => submit(-1)}
            />
          </Row>
        </>
      ) : null}
      <Button
        compact
        variant="ghost"
        label={`${open ? 'Fechar o histórico' : 'Histórico'}${Array.isArray(log) && log.length ? ` (${log.length})` : ''}`}
        onPress={() => setOpen(!open)}
      />
      {open ? <MoneyHistory log={log} /> : null}
    </NeonCard>
  );
}

/** Linhas do histórico: descrição, data, valor e saldo depois. */
export function MoneyHistory({ log }: { log: MoneyLogEntry[] | 'erro' | null }) {
  if (log === null) return <AppText variant="muted">Carregando…</AppText>;
  if (log === 'erro')
    return (
      <AppText variant="muted">
        Não foi possível ler o histórico. Feche e abra esta tela de novo.
      </AppText>
    );
  if (!log.length)
    return (
      <AppText variant="muted">
        Nenhum movimento ainda. A próxima entrada, saída ou compra aparece aqui.
      </AppText>
    );
  return (
    <View>
      {log.map((entry) => (
        <View
          key={entry.id}
          style={{
            flexDirection: 'row',
            gap: spacing[3],
            paddingVertical: spacing[2],
            borderTopWidth: 1,
            borderTopColor: colors.line,
          }}
        >
          <View style={{ flex: 1, gap: 2, alignItems: 'flex-start' }}>
            <AppText style={{ fontSize: 14 }}>{entry.description}</AppText>
            {entry.byGm ? <Badge label="Mestre" tone="brand" /> : null}
            <AppText variant="small">
              {new Date(entry.createdAt).toLocaleString('pt-BR', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </AppText>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <AppText
              style={{
                fontFamily: fonts.sansSemiBold,
                color: entry.amount > 0 ? colors.success : colors.fgAccent,
              }}
            >
              {entry.amount > 0 ? '+' : '−'}
              {eb(Math.abs(entry.amount))}
            </AppText>
            <AppText variant="small">saldo {eb(entry.balance)}</AppText>
          </View>
        </View>
      ))}
    </View>
  );
}
