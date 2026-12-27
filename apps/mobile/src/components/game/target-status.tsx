import { conditionRoundsLabel, findSystem } from '@codexveil/rpg-systems';
import { signed, type CpCombatState } from '@codexveil/rpg-systems/cyberpunk-red';
import { Heart, HeartCrack, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { PickerSheet } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { colors, minTouchTarget, radii, spacing } from '@/lib/theme';
import { useGmTable } from './gm-table';
import { NumberInput } from './number-input';
import { targetConditions, type Target, type TargetCondition } from './roster';

const CUSTOM = 'outra';

const targetName = (target: Target) =>
  target.type === 'character' ? target.character.name : target.entity.name;

/** Dano e cura sem sair da mesa: escreve o número e escolhe. */
export function HpAdjust({ target }: { target: Target }) {
  const { adjustHp } = useGmTable();
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);
  const name = targetName(target);
  const apply = (operation: 'damage' | 'heal') => {
    const amount = Number(text.trim());
    if (!text.trim() || !Number.isInteger(amount) || amount < 0 || amount > 1_000_000) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setText('');
    void adjustHp(target, operation, amount);
  };
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.row}>
        <NumberInput
          label={`Quantidade de dano ou cura em ${name}`}
          value={text}
          onChangeText={setText}
          invalid={invalid}
        />
        <Button
          label="Dano"
          variant="danger"
          accessibilityLabel={`Aplicar dano em ${name}`}
          icon={<HeartCrack size={16} color="#EC9384" />}
          onPress={() => apply('damage')}
          style={styles.grow}
        />
        <Button
          label="Cura"
          variant="secondary"
          accessibilityLabel={`Curar ${name}`}
          icon={<Heart size={16} color={colors.success} />}
          onPress={() => apply('heal')}
          style={styles.grow}
        />
      </View>
      {invalid ? (
        <AppText variant="small" style={{ color: '#EC9384' }} accessibilityLiveRegion="polite">
          Escreva um número inteiro, como 5.
        </AppText>
      ) : null}
    </View>
  );
}

/** Condições de alguém (envenenado, caído…): tocar tira, o botão aplica com a duração. */
export function Conditions({ target }: { target: Target }) {
  const { systemId, canManage, addCondition, removeCondition } = useGmTable();
  const system = findSystem(systemId);
  const [step, setStep] = useState<'condition' | 'duration' | 'custom' | null>(null);
  const [custom, setCustom] = useState('');
  const [chosen, setChosen] = useState('');
  const [open, setOpen] = useState<TargetCondition | null>(null);
  const name = targetName(target);
  const applied = targetConditions(systemId, target);
  const definitions = system?.conditions ?? [];
  const summary = (key: string) => definitions.find((entry) => entry.key === key)?.summary;
  // Condições graduais (Exaustão) podem ser aplicadas de novo para subir de nível, só em fichas.
  const available = definitions.filter(
    (entry) =>
      (target.type === 'character' && entry.maxLevel) ||
      !applied.some((condition) => condition.key === entry.key),
  );
  const label = definitions.find((entry) => entry.key === chosen)?.label ?? '';
  const full = target.type === 'entity' && applied.length >= 20;
  const customValue = Number(custom.trim());
  const customRounds =
    Number.isInteger(customValue) && customValue >= 1 && customValue <= 10_000 ? customValue : null;
  const apply = (rounds: number | null) => {
    setStep(null);
    void addCondition(target, chosen, rounds);
  };

  if (!applied.length && (!canManage || !available.length)) return null;
  return (
    <View style={{ gap: spacing[2] }}>
      <View style={styles.chips}>
        {applied.map((condition) => (
          <Pressable
            key={condition.id}
            onPress={() => setOpen(open?.id === condition.id ? null : condition)}
            accessibilityRole="button"
            accessibilityState={{ expanded: open?.id === condition.id }}
            accessibilityLabel={`${condition.label}, ${conditionRoundsLabel(systemId, condition.rounds)}. Ver o efeito`}
            hitSlop={4}
            style={({ pressed }) => [styles.chip, pressed && { backgroundColor: colors.hover }]}
          >
            <AppText variant="small" style={{ color: '#E6BE74' }}>
              {condition.label}
              {condition.rounds === null ? '' : ` · ${condition.rounds} rod.`}
            </AppText>
          </Pressable>
        ))}
        {canManage && available.length && !full ? (
          <Pressable
            onPress={() => setStep('condition')}
            accessibilityRole="button"
            accessibilityLabel={`Aplicar condição em ${name}`}
            hitSlop={4}
            style={({ pressed }) => [styles.add, pressed && { backgroundColor: colors.hover }]}
          >
            <Plus size={14} color={colors.fgSecondary} />
            <AppText variant="small">Condição</AppText>
          </Pressable>
        ) : null}
      </View>
      {open && applied.some((condition) => condition.id === open.id) ? (
        <View style={styles.detail}>
          <AppText variant="small">
            {summary(open.key) ?? open.label} Duração: {conditionRoundsLabel(systemId, open.rounds)}
            .
          </AppText>
          {canManage ? (
            <Button
              label={`Tirar ${open.label}`}
              variant="secondary"
              icon={<X size={16} color={colors.fgSecondary} />}
              accessibilityLabel={`Tirar ${open.label} de ${name}`}
              onPress={() => {
                setOpen(null);
                void removeCondition(target, open);
              }}
            />
          ) : null}
        </View>
      ) : null}
      {step === 'custom' ? (
        <View style={styles.detail}>
          <AppText variant="small">{label}: quantas rodadas dura?</AppText>
          <View style={styles.row}>
            <NumberInput label="Rodadas" value={custom} onChangeText={setCustom} placeholder="3" />
            <Button
              label="Aplicar"
              disabled={customRounds === null}
              onPress={() => apply(customRounds)}
              style={styles.grow}
            />
            <Button label="Cancelar" variant="ghost" onPress={() => setStep(null)} />
          </View>
        </View>
      ) : null}
      {/* Um painel só para as duas perguntas: fechar um e abrir outro no mesmo toque falha no iOS. */}
      <PickerSheet
        visible={step === 'condition' || step === 'duration'}
        title={step === 'duration' ? `${label}: por quanto tempo?` : `Condição em ${name}`}
        hint={
          step === 'duration'
            ? 'No combate, a contagem desce sozinha no fim do turno de quem tem a condição.'
            : undefined
        }
        options={
          step === 'duration'
            ? [
                ...(system?.conditionDurations ?? []).map((preset) => ({
                  value: preset.rounds === null ? '' : String(preset.rounds),
                  label: preset.label,
                })),
                { value: CUSTOM, label: 'Outra (em rodadas)' },
              ]
            : available.map((entry) => ({
                value: entry.key,
                label: applied.some((condition) => condition.key === entry.key)
                  ? `${entry.label} (+1 nível)`
                  : entry.label,
                description: entry.summary,
              }))
        }
        onSelect={(value) => {
          if (step === 'condition') {
            setChosen(value);
            setStep('duration');
          } else if (value === CUSTOM) {
            setCustom('');
            setStep('custom');
          } else apply(value ? Number(value) : null);
        }}
        onClose={() => setStep(null)}
      />
    </View>
  );
}

/** Cyberpunk RED: ferimento, penalidade e movimento de agora, com a origem de cada número. */
export function WoundLine({ status }: { status: CpCombatState }) {
  if (!status.parts.length && !status.move.reduced) return null;
  return (
    <View style={styles.chips}>
      {status.parts.map((part) => (
        <Badge
          key={part.label}
          tone="danger"
          label={`${part.label}: ${signed(part.value)} em tudo`}
        />
      ))}
      {status.move.reduced ? (
        <Badge tone="warning" label={`Movimento ${status.move.move} (${status.move.meters} m)`} />
      ) : null}
    </View>
  );
}

/** Lembrete no início do turno de quem está com menos de 1 PV. */
export function DeathSaveNote({ status }: { status: CpCombatState }) {
  const save = status.deathSave;
  if (!save) return null;
  return (
    <Notice
      tone="danger"
      title="Teste de Morte no início do turno"
      message={`${
        save.target
          ? `Rola 1d10${save.penalty ? ` + ${save.penalty}` : ''} e precisa ficar abaixo de ${save.target} (CORPO).`
          : 'Rola 1d10 e precisa ficar abaixo do CORPO.'
      } 10 no dado sempre falha. Cada dano sofrido assim causa uma Lesão Crítica e deixa o próximo teste 1 ponto mais difícil.`}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  grow: { flex: 1, paddingHorizontal: spacing[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'rgba(217, 165, 74, 0.4)',
    backgroundColor: colors.warningBg,
  },
  add: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
  },
  detail: {
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sunken,
    minHeight: minTouchTarget,
  },
});
