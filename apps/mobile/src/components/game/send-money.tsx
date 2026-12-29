import { listMoneyLog, moveCpMoney, type MoneyLogEntry } from '@codexveil/database';
import {
  CP_MONEY_KEY,
  CP_MONEY_TEXT_MAX,
  cyberpunkSheetSchema,
  moveMoney,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useEffect, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { MoneyHistory, moneyDigits } from '@/components/cyberpunk-red/money-panel';
import { eb } from '@/components/cyberpunk-red/ui';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Card, CardTitle } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { getSupabase } from '@/lib/supabase';
import { fonts, spacing } from '@/lib/theme';
import { useGmTable } from './gm-table';

/**
 * O mestre envia ou retira edinhos (igual ao site): escolhe quem, escreve o motivo e o valor. A
 * soma é feita no banco sobre o saldo do momento, e a linha entra no histórico do jogador.
 */
export function SendMoney() {
  const { party, npcSheets, canManage, refresh, fail } = useGmTable();
  const toast = useToast();
  const confirm = useConfirm();
  const [who, setWho] = useState('');
  const [value, setValue] = useState('');
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<{ who: string; rows: MoneyLogEntry[] | 'erro' } | null>(null);
  useUnsavedWork(text.trim() !== '' || value !== '');
  // Só quem tem ficha de Cyberpunk legível: o saldo sai dela.
  const options = [
    ...party.map((character) => ({ character, npc: false })),
    ...npcSheets
      .filter((character) => !character.archivedAt)
      .map((character) => ({ character, npc: true })),
  ].flatMap(({ character, npc }) => {
    const sheet = cyberpunkSheetSchema.safeParse(character.sheet).data;
    return sheet ? [{ id: character.id, name: character.name, npc, sheet }] : [];
  });
  const target = options.find((option) => option.id === who);
  const money = target?.sheet.money;
  const amount = Number(value) || 0;

  useEffect(() => {
    if (!who) return;
    let gone = false;
    listMoneyLog(getSupabase(), who, 20)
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
    Keyboard.dismiss();
    const move = moveMoney(target.sheet, sign * amount, text);
    if (!move.ok && move.reason !== 'sem_saldo') {
      toast({ tone: 'warning', title: 'Nada foi gravado', description: move.message });
      return;
    }
    if (
      !move.ok &&
      !(await confirm({
        title: `Deixar ${target.name} devendo?`,
        message: move.message,
        confirmLabel: 'Retirar mesmo assim',
      }))
    )
      return;
    setBusy(true);
    try {
      const saved = await moveCpMoney(getSupabase(), target.id, sign * amount, text, !move.ok);
      toast({
        tone: 'success',
        title: `${eb(amount)} ${sign > 0 ? 'para' : 'a menos para'} ${target.name}`,
        description: `Saldo agora: ${eb(saved.money)}.`,
      });
      setValue('');
      setText('');
      setTried(false);
    } catch (error) {
      fail('Nada foi gravado', error);
    } finally {
      setBusy(false);
      await refresh();
    }
  };

  return (
    <Card>
      <CardTitle
        title="Edinhos"
        description="O valor cai na hora na ficha, e o jogador vê a descrição no histórico dele, marcada como “Mestre”."
      />
      {options.length ? (
        <>
          <PickerField
            label="Personagem"
            placeholder="Escolha quem"
            value={who}
            options={options.map((option) => ({
              value: option.id,
              label: option.npc ? `${option.name} (NPC)` : option.name,
              description: `Saldo: ${eb(option.sheet.money)}`,
            }))}
            onChange={setWho}
          />
          {target ? <AppText variant="small">Saldo: {eb(target.sheet.money)}</AppText> : null}
          {tried && !target ? <AppText variant="small">Escolha o personagem.</AppText> : null}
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
            placeholder="Ex.: pagamento do trabalho no porto"
            error={tried && !text.trim() ? 'Escreva do que é este valor.' : undefined}
            onChangeText={setText}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
            <Button label="Enviar" disabled={!canManage || busy} onPress={() => void submit(1)} />
            <Button
              label="Retirar"
              variant="secondary"
              disabled={!canManage || busy}
              onPress={() => void submit(-1)}
            />
          </View>
          {target ? (
            <>
              <AppText style={{ fontFamily: fonts.sansSemiBold }}>
                Histórico de {target.name}
              </AppText>
              <MoneyHistory log={log?.who === who ? log.rows : null} />
            </>
          ) : null}
        </>
      ) : (
        <AppText variant="muted">
          Nenhum personagem na campanha ainda. Cada jogador vincula o dele em Convites.
        </AppText>
      )}
    </Card>
  );
}
