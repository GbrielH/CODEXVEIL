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
  t20RaceWithChoices,
  t20RaceChoiceForm,
  t20SheetRaceChoices,
  type T20Attribute,
  type T20Content,
  type T20RaceChoices,
  type T20Sheet,
} from '@codexveil/rpg-systems/tormenta20';
import { useState } from 'react';
import { useUnsavedWork } from '@/lib/campaign-nav';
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

/** Escolhas da raça: Golem desperto, Moreau, Kallyanach (igual ao site). */
export function T20RaceChoicesCard(props: Props) {
  const { content, sheet, version, abilities, hitPointsMax, characterId } = props;
  const toast = useToast();
  const [draft, setDraft] = useState<T20RaceChoices | null>(null);
  const [busy, setBusy] = useState(false);
  const race = t20RaceWithChoices(content, sheet);
  const current = t20SheetRaceChoices(sheet);
  useUnsavedWork(Boolean(race && draft && JSON.stringify(draft) !== JSON.stringify(current)));
  if (!race) return null;

  const missing = race.choices.some(
    (group) => (current.choices[group.name]?.length ?? 0) < group.pick,
  );
  const { groups, attributeChoice } = t20RaceChoiceForm(race, draft ?? current);
  const plan = draft ? planT20RaceChoices(content, sheet, abilities, hitPointsMax, draft) : null;

  // Grupo com mais de uma escolha (bênçãos do Kallyanach: 2) vira um campo para cada.
  type Group = (typeof groups)[number];
  const slots = groups.flatMap((group) =>
    Array.from({ length: group.pick }, (_, index) => ({
      group,
      index,
      label: group.pick > 1 ? `${group.name} (${index + 1} de ${group.pick})` : group.name,
    })),
  );
  const pickedIn = (group: Group) => draft?.choices[group.name] ?? [];
  const available = (group: Group, index: number) =>
    group.options.filter(
      (option) => option.name === pickedIn(group)[index] || !pickedIn(group).includes(option.name),
    );
  const choose = (group: Group, index: number, name: string) => {
    if (!draft) return;
    const names = [...pickedIn(group)];
    names[index] = name;
    setDraft({
      choices: { ...draft.choices, [group.name]: names.filter(Boolean) },
      // Outra opção pode pedir outros atributos.
      attributes: group.options.some((option) => option.attributeChoice) ? [] : draft.attributes,
    });
  };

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
        title={`${race.name}: escolhas da raça`}
        description={
          missing && !draft
            ? 'Esta ficha ainda não tem todas as escolhas. Escolha para os bônus entrarem nos números.'
            : groups
                .map((group) => `${group.name}: ${current.choices[group.name]?.join(' e ') ?? '—'}`)
                .join(' · ')
        }
      />
      {draft ? (
        <View style={{ gap: spacing[3] }}>
          {slots.map(({ group, index, label }) => {
            const chosen = draft.choices[group.name]?.[index] ?? '';
            const text = group.options.find((option) => option.name === chosen)?.text;
            return (
              <View key={label} style={{ gap: spacing[1] }}>
                <PickerField
                  label={label}
                  value={chosen}
                  onChange={(name) => choose(group, index, name)}
                  options={available(group, index).map((option) => ({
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
