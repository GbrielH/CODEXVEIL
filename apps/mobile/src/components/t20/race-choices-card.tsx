import {
  createCharacterAbility,
  deleteCharacterAbility,
  saveCharacterSheet,
  type CharacterAbility,
} from '@codexveil/database';
import {
  T20_ATTRIBUTES,
  planT20RaceChoices,
  t20AttributeLabels,
  t20ChassisRace,
  t20RaceChoiceForm,
  t20SheetRaceChoices,
  type T20Attribute,
  type T20Content,
  type T20RaceChoices,
  type T20Sheet,
} from '@codexveil/rpg-systems/tormenta20';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { PickerField } from '@/components/ui/picker';
import { AppText, Card, CardTitle } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

interface Props {
  characterId: string;
  content: T20Content;
  sheet: T20Sheet;
  version: number;
  abilities: CharacterAbility[];
  hitPointsMax: number;
  onSheet: (sheet: T20Sheet, version: number) => void;
  onHitPointsMax: (value: number) => Promise<unknown>;
  onAbilities: (change: { removed?: string; created?: CharacterAbility }) => void;
}

/** Chassi, fonte de energia e tamanho do Golem desperto (igual ao site). */
export function T20RaceChoicesCard(props: Props) {
  const { content, sheet, version, abilities, hitPointsMax, characterId } = props;
  const toast = useToast();
  const [draft, setDraft] = useState<T20RaceChoices | null>(null);
  const [busy, setBusy] = useState(false);
  const race = t20ChassisRace(content, sheet);
  if (!race) return null;

  const current = t20SheetRaceChoices(sheet);
  const missing = race.choices.some((group) => !current.choices[group.name]?.length);
  const { groups, attributeChoice } = t20RaceChoiceForm(race, draft ?? current);
  const plan = draft ? planT20RaceChoices(content, sheet, abilities, hitPointsMax, draft) : null;

  const save = async () => {
    if (!plan || 'error' in plan) return;
    setBusy(true);
    try {
      const client = getSupabase();
      const saved = await saveCharacterSheet(client, characterId, version, { sheet: plan.sheet });
      props.onSheet(plan.sheet, saved.version);
      if (plan.hitPointsMax !== hitPointsMax) await props.onHitPointsMax(plan.hitPointsMax);
      for (const id of plan.removed) {
        await deleteCharacterAbility(client, id);
        props.onAbilities({ removed: id });
      }
      for (const { kind, name, source, description } of plan.added)
        props.onAbilities({
          created: await createCharacterAbility(client, characterId, {
            kind,
            name,
            source,
            description,
            data: {},
            resourceId: null,
          }),
        });
      setDraft(null);
      toast({ tone: 'success', title: 'Escolhas da raça gravadas na ficha.' });
    } catch (cause) {
      toast({ tone: 'danger', title: failureMessage(cause) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardTitle
        title={`${race.name}: corpo e energia`}
        description={
          missing && !draft
            ? 'Esta ficha ainda não tem todas as escolhas. Escolha para os bônus entrarem nos números.'
            : groups
                .map((group) => `${group.name}: ${current.choices[group.name]?.[0] ?? '—'}`)
                .join(' · ')
        }
      />
      {draft ? (
        <View style={{ gap: spacing[3] }}>
          {groups.map((group) => {
            const chosen = draft.choices[group.name]?.[0] ?? '';
            const text = group.options.find((option) => option.name === chosen)?.text;
            return (
              <View key={group.name} style={{ gap: spacing[1] }}>
                <PickerField
                  label={group.name}
                  value={chosen}
                  onChange={(name) =>
                    setDraft({
                      choices: { ...draft.choices, [group.name]: name ? [name] : [] },
                      attributes: group.name === 'Chassi' ? [] : draft.attributes,
                    })
                  }
                  options={group.options.map((option) => ({
                    value: option.name,
                    label: option.name,
                  }))}
                />
                {text ? <AppText variant="small">{text}</AppText> : null}
              </View>
            );
          })}
          {attributeChoice
            ? Array.from({ length: attributeChoice.count }, (_, index) => (
                <PickerField
                  key={index}
                  label={`Atributo com +${attributeChoice.value} (${index + 1} de ${attributeChoice.count})`}
                  value={draft.attributes[index] ?? ''}
                  onChange={(key) => {
                    const attributes = [...draft.attributes];
                    attributes[index] = key as T20Attribute;
                    setDraft({ ...draft, attributes: attributes.filter(Boolean) });
                  }}
                  options={T20_ATTRIBUTES.filter(
                    (key) => key === draft.attributes[index] || !draft.attributes.includes(key),
                  ).map((key) => ({ value: key, label: t20AttributeLabels[key].name }))}
                />
              ))
            : null}
          {plan && 'error' in plan ? (
            <AppText style={{ color: colors.fgAccent }}>{plan.error}</AppText>
          ) : null}
          {plan && 'changes' in plan ? (
            <AppText variant="small">
              {plan.changes.length
                ? `O que muda: ${plan.changes.join(' · ')}. `
                : 'Nenhum número muda. '}
              Se você já tinha ajustado esses números à mão, confira depois em “Ajustar números da
              ficha”.
            </AppText>
          ) : null}
          <Button
            label="Confirmar"
            loading={busy}
            disabled={!plan || 'error' in plan}
            onPress={() => void save()}
          />
          <Button variant="ghost" label="Cancelar" disabled={busy} onPress={() => setDraft(null)} />
        </View>
      ) : (
        <Button
          variant={missing ? 'primary' : 'secondary'}
          label={missing ? 'Escolher' : 'Trocar'}
          onPress={() => setDraft(current)}
        />
      )}
    </Card>
  );
}
