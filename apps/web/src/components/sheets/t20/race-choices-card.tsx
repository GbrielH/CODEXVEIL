'use client';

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
import { Bot } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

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

/** Escolhas da raça (Golem desperto, Moreau, Kallyanach): mostra o que foi escolhido e troca. */
export function T20RaceChoicesCard(props: Props) {
  const { content, sheet, version, abilities, hitPointsMax, characterId } = props;
  const { toast } = useToast();
  const [draft, setDraft] = useState<T20RaceChoices | null>(null);
  const [busy, setBusy] = useState(false);
  const race = t20RaceWithChoices(content, sheet);
  if (!race) return null;

  const current = t20SheetRaceChoices(sheet);
  const missing = race.choices.some(
    (group) => (current.choices[group.name]?.length ?? 0) < group.pick,
  );
  const value = draft ?? current;
  const { groups, attributeChoice } = t20RaceChoiceForm(race, value);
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
      const client = getSupabaseBrowserClient();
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
      toast({ tone: 'danger', title: failureMessage(cause, 'As escolhas não foram salvas.') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader
        icon={<Bot className="h-5 w-5" aria-hidden="true" />}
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
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {slots.map(({ group, index, label }) => {
              const chosen = draft.choices[group.name]?.[index] ?? '';
              return (
                <SelectField
                  key={label}
                  id={`t20-raca-${label}`}
                  label={label}
                  value={chosen}
                  hint={group.options.find((option) => option.name === chosen)?.text}
                  onChange={(event) => choose(group, index, event.target.value)}
                >
                  <option value="">Escolha</option>
                  {available(group, index).map((option) => (
                    <option key={option.name} value={option.name}>
                      {option.name}
                    </option>
                  ))}
                </SelectField>
              );
            })}
            {attributeChoice
              ? Array.from({ length: attributeChoice.count }, (_, index) => (
                  <SelectField
                    key={index}
                    id={`t20-raca-atributo-${index}`}
                    label={`Atributo com +${attributeChoice.value} (${index + 1} de ${attributeChoice.count})`}
                    value={draft.attributes[index] ?? ''}
                    onChange={(event) => {
                      const attributes = [...draft.attributes];
                      attributes[index] = event.target.value as T20Attribute;
                      setDraft({ ...draft, attributes: attributes.filter(Boolean) });
                    }}
                  >
                    <option value="">Escolha</option>
                    {T20_ATTRIBUTES.filter(
                      (key) => key === draft.attributes[index] || !draft.attributes.includes(key),
                    ).map((key) => (
                      <option key={key} value={key}>
                        {t20AttributeLabels[key].name}
                      </option>
                    ))}
                  </SelectField>
                ))
              : null}
          </div>
          {plan && 'error' in plan ? <Alert tone="warning">{plan.error}</Alert> : null}
          {plan && 'changes' in plan ? (
            <Alert tone="info" title="O que muda na ficha">
              {plan.changes.length ? plan.changes.join(' · ') : 'Nenhum número muda.'}
              <br />
              Se você já tinha ajustado esses números à mão, confira depois em “Ajustar números”.
            </Alert>
          ) : null}
          <div className="flex gap-2">
            <Button
              size="sm"
              loading={busy}
              disabled={!plan || 'error' in plan}
              onClick={() => void save()}
            >
              Confirmar
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setDraft(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <Button
          size="sm"
          variant={missing ? 'primary' : 'secondary'}
          className="self-start"
          onClick={() => setDraft(current)}
        >
          {missing ? 'Escolher' : 'Trocar'}
        </Button>
      )}
    </Card>
  );
}
