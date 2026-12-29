import {
  CP_THERAPY_GM_HELP,
  gmSetHumanity,
  humanityAccount,
  type CyberpunkSheet,
  type HumanityChange,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/primitives';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { colors, fonts, spacing } from '@/lib/theme';
import { NeonCard, Row, SavedNumberField, Stepper, type CpMobileApi } from './ui';

const signed = (value: number) => (value < 0 ? `−${-value}` : `+${value}`);

function Line({
  label,
  source,
  value,
  strong = false,
}: {
  label: string;
  source?: string;
  value: string | number;
  strong?: boolean;
}) {
  const font = strong ? { fontFamily: fonts.sansSemiBold } : null;
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: spacing[3],
        paddingVertical: spacing[1],
        borderTopWidth: 1,
        borderTopColor: colors.line,
      }}
    >
      <View style={{ flex: 1 }}>
        <AppText style={[{ fontSize: 14 }, font]}>{label}</AppText>
        {source ? <AppText variant="small">{source}</AppText> : null}
      </View>
      <AppText style={[{ fontSize: 14 }, font]}>{value}</AppText>
    </View>
  );
}

/** A conta da máxima, parcela por parcela, e o que a terapia devolve. Só para a vista do mestre. */
export function HumanityAccountView({ sheet }: { sheet: CyberpunkSheet }) {
  const account = humanityAccount(sheet);
  return (
    <View style={{ gap: spacing[2] }}>
      <AppText variant="small">Como a máxima é calculada</AppText>
      <View>
        {account.parts.map((part, index) => (
          <Line
            key={part.key}
            label={part.label}
            source={part.source}
            value={index ? signed(part.value) : part.value}
          />
        ))}
        <Line label="Máxima pelo livro" value={account.book} strong />
        {account.manual ? (
          <Line label="Máxima que vale: a sua (manual)" value={account.max} strong />
        ) : null}
      </View>
      {account.free.length ? (
        <AppText variant="small">
          Não baixam a máxima, porque não custaram Humanidade: {account.free.join(', ')}.
        </AppText>
      ) : null}
      <AppText variant="small">
        Terapia:{' '}
        {account.therapy
          ? `ainda devolve até ${account.therapy} (de ${account.current} a ${account.max}).`
          : 'não tem o que devolver agora.'}{' '}
        {account.locked ? `Outros ${account.locked} ela não devolve. ` : ''}
        {CP_THERAPY_GM_HELP}
      </AppText>
    </View>
  );
}

/** Humanidade em números na ficha, com a conta, a máxima editável e o registro. Só o mestre vê. */
export function HumanityCard({ api }: { api: CpMobileApi }) {
  const { sheet, derived, canPlay, busy } = api;
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState('');
  useUnsavedWork(reason.trim() !== '');
  const account = humanityAccount(sheet);
  const locked = !canPlay || busy || !reason.trim();
  // Todo ajuste passa pelo registro com motivo, para o mestre lembrar por que mudou.
  const adjust = (change: HumanityChange) =>
    void api.run(async () => {
      if (await api.update((current) => gmSetHumanity(current, change, reason))) setReason('');
    });
  return (
    <NeonCard
      title={`Humanidade ${account.current} de ${account.max} (só o mestre vê)`}
      description="O jogador nunca vê estes números, só a frase no topo da ficha. O painel com o grupo inteiro fica na aba Jogo da campanha."
    >
      <HumanityAccountView sheet={sheet} />
      <Field
        label="Motivo do ajuste (obrigatório, vai para o registro)"
        value={reason}
        maxLength={200}
        placeholder="Ex.: trauma na cena do porto"
        hint={reason.trim() ? undefined : 'Escreva o motivo para liberar os ajustes abaixo.'}
        onChangeText={setReason}
        editable={canPlay}
      />
      <SavedNumberField
        label="Humanidade máxima"
        value={account.max}
        max={200}
        disabled={locked}
        onSave={(value) => adjust({ max: value })}
      />
      <AppText variant="small">{account.origin}</AppText>
      <Row>
        {account.manual ? (
          <Button
            compact
            variant="secondary"
            label={`Voltar ao cálculo do livro (${account.book})`}
            disabled={locked}
            onPress={() => adjust({ max: null })}
          />
        ) : null}
        {sheet.humanity.permanentLoss ? (
          <Button
            compact
            variant="ghost"
            label={`Devolver a perda permanente (${sheet.humanity.permanentLoss})`}
            disabled={locked}
            onPress={() => adjust({ clearPermanent: true })}
          />
        ) : null}
      </Row>
      <SavedNumberField
        label="Atual (valor exato)"
        value={sheet.humanity.current}
        min={-200}
        max={account.max}
        disabled={locked}
        onSave={(value) => adjust({ current: value })}
      />
      <Stepper
        label="Quantidade"
        value={amount}
        min={1}
        max={100}
        disabled={!canPlay}
        onChange={setAmount}
      />
      <Row>
        <Button
          compact
          variant="secondary"
          label="Perder"
          disabled={locked}
          onPress={() => adjust({ current: account.current - amount })}
        />
        <Button
          compact
          variant="ghost"
          label="Recuperar"
          disabled={locked || account.therapy === 0}
          onPress={() => adjust({ current: account.current + amount })}
        />
      </Row>
      <AppText variant="small">
        Perder: trauma, algo horrível, drogas. Recuperar: correção sua; a terapia fica na aba Jogo.
        EMP atual {derived.stats.emp} de {sheet.stats.emp}.
      </AppText>
      {sheet.humanity.log.length ? (
        <View style={{ gap: 2 }}>
          <AppText style={{ fontFamily: fonts.sansSemiBold }}>
            Registro de ajustes ({sheet.humanity.log.length})
          </AppText>
          {sheet.humanity.log.slice(0, 10).map((entry, index) => (
            <AppText key={`${entry.at}-${index}`} variant="small">
              {new Date(entry.at).toLocaleString('pt-BR', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}{' '}
              · {entry.text}
            </AppText>
          ))}
        </View>
      ) : null}
    </NeonCard>
  );
}
