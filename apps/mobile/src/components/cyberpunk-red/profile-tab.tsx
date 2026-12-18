import {
  CP_MEDTECH_OPTIONS,
  CP_ROLES,
  CP_SKILLS,
  CP_SOLO_OPTIONS,
  CP_STATS,
  CP_TECH_OPTIONS,
  cpRoleLabels,
  cpSoloLabels,
  cpSpecialtyLabels,
  cpStatLabels,
  findCpSkill,
  improveRole,
  improveSkill,
  roleAbilityIssues,
  roleRank,
  roleUpgradeCost,
  skillUpgradeCost,
  type CpRole,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { Box, NeonCard, Row, SavedField, SavedNumberField, Stepper, type CpMobileApi } from './ui';

type PointField = 'solo' | 'tech' | 'medtech';
const specialtyName = (key: string) => cpSpecialtyLabels[key as keyof typeof cpSpecialtyLabels];

export function ProfileTab({ api }: { api: CpMobileApi }) {
  const { sheet, canPlay, canEdit, busy } = api;
  const issues = roleAbilityIssues(sheet);
  const points = (field: PointField, options: readonly string[], label: (key: string) => string) =>
    roleRank(sheet, field)
      ? options.map((key) => (
          <Stepper
            key={`${field}-${key}`}
            label={label(key)}
            value={(sheet.abilities[field] as Record<string, number>)[key] ?? 0}
            max={10}
            disabled={!canPlay || busy}
            onChange={(value) =>
              void api.update((current) => ({
                ...current,
                abilities: {
                  ...current.abilities,
                  [field]: { ...current.abilities[field], [key]: value },
                },
              }))
            }
          />
        ))
      : null;

  return (
    <>
      <NeonCard
        title="Habilidades de papel"
        description="O Solo pode redistribuir em jogo, com uma Ação fora de combate."
      >
        <Row>
          {sheet.roles.map((item) => (
            <Badge
              key={item.role}
              tone="parchment"
              label={`${cpRoleLabels[item.role].name}: ${cpRoleLabels[item.role].ability} ${item.rank}`}
            />
          ))}
        </Row>
        {points(
          'solo',
          CP_SOLO_OPTIONS,
          (key) => cpSoloLabels[key as keyof typeof cpSoloLabels].name,
        )}
        {points('tech', CP_TECH_OPTIONS, specialtyName)}
        {points('medtech', CP_MEDTECH_OPTIONS, specialtyName)}
        {issues.length ? <Notice tone="warning" message={issues.join(' ')} /> : null}
        <SavedField
          label="Equipe, reforços, contatos, veículos da família"
          multiline
          value={sheet.abilities.notes}
          max={8000}
          disabled={!canPlay}
          onSave={(notes) =>
            void api.update((current) => ({
              ...current,
              abilities: { ...current.abilities, notes },
            }))
          }
        />
      </NeonCard>

      <ImprovementCard api={api} />

      <NeonCard
        title="STATs e reputação"
        description="Valores de base; armadura, cyberware e Humanidade entram sozinhos. Mudar um STAT é decisão da mesa."
      >
        {CP_STATS.map((stat) => (
          <Stepper
            key={stat}
            label={cpStatLabels[stat].name}
            value={sheet.stats[stat]}
            max={14}
            disabled={!canEdit || busy}
            onChange={(value) =>
              void api.update((current) => ({
                ...current,
                stats: { ...current.stats, [stat]: value },
              }))
            }
          />
        ))}
        <Stepper
          label="Reputação"
          value={sheet.reputation}
          max={10}
          disabled={!canPlay || busy}
          onChange={(reputation) => void api.update((current) => ({ ...current, reputation }))}
        />
      </NeonCard>

      <NeonCard title="Vida em Night City">
        <SavedField
          label="Estilo de vida"
          value={sheet.lifestyle}
          max={200}
          disabled={!canPlay}
          onSave={(lifestyle) => void api.update((current) => ({ ...current, lifestyle }))}
        />
        <SavedField
          label="Moradia"
          value={sheet.housing}
          max={200}
          disabled={!canPlay}
          onSave={(housing) => void api.update((current) => ({ ...current, housing }))}
        />
        {(
          [
            ['origin', 'Origem cultural', 200, false],
            ['age', 'Idade', 40, false],
            ['appearance', 'Aparência', 8000, true],
            ['personality', 'Personalidade', 8000, true],
            ['backstory', 'História', 20000, true],
          ] as const
        ).map(([key, label, max, multiline]) => (
          <SavedField
            key={key}
            label={label}
            value={sheet.identity[key]}
            max={max}
            multiline={multiline}
            disabled={!canEdit}
            onSave={(value) =>
              void api.update((current) => ({
                ...current,
                identity: { ...current.identity, [key]: value },
              }))
            }
          />
        ))}
        <SavedField
          label="Anotações"
          multiline
          value={sheet.notes}
          max={20000}
          disabled={!canPlay}
          onSave={(notes) => void api.update((current) => ({ ...current, notes }))}
        />
        {sheet.lifepath.length ? <AppText variant="eyebrow">Lifepath</AppText> : null}
        {sheet.lifepath.map((item, index) => (
          <Box key={index}>
            <AppText variant="small">{item.title}</AppText>
            <AppText>{item.text}</AppText>
          </Box>
        ))}
      </NeonCard>
    </>
  );
}

function ImprovementCard({ api }: { api: CpMobileApi }) {
  const { sheet, canEdit, busy } = api;
  const [skill, setSkill] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [role, setRole] = useState<CpRole>(sheet.roles[0]!.role);
  const definition = findCpSkill(skill);
  const level =
    sheet.skills.find((item) => item.skill === skill && item.specialty === specialty.trim())
      ?.level ?? 0;
  const skillCost = definition ? skillUpgradeCost(skill, level + 1) : 0;
  const rank = roleRank(sheet, role);
  const raiseSkill = () => {
    if (definition?.specialty && !specialty.trim()) {
      api.notify('warning', 'Diga a especialidade', `${definition.label} exige uma.`);
      return;
    }
    void api.update((current) => improveSkill(current, skill, specialty.trim()) ?? current);
  };
  return (
    <NeonCard
      title={`${sheet.improvementPoints} Pontos de Melhoria`}
      description="Perícia: 20 × o novo nível (40 nas ×2). Papel: 60 × o novo posto; um papel novo exige posto 4 em algum."
    >
      <SavedNumberField
        label="PM guardados"
        value={sheet.improvementPoints}
        max={1_000_000}
        disabled={!canEdit}
        onSave={(improvementPoints) =>
          void api.update((current) => ({ ...current, improvementPoints }))
        }
      />
      <PickerField
        label="Perícia"
        value={skill}
        options={CP_SKILLS.map((item) => ({
          value: item.key,
          label: `${item.label}${item.double ? ' (×2)' : ''}`,
        }))}
        onChange={(value) => {
          setSkill(value);
          setSpecialty(sheet.skills.find((item) => item.skill === value)?.specialty ?? '');
        }}
      />
      {definition?.specialty ? (
        <Field label="Especialidade" value={specialty} maxLength={80} onChangeText={setSpecialty} />
      ) : null}
      <Button
        compact
        variant="secondary"
        label={definition ? `Nível ${level + 1} por ${skillCost}` : 'Melhorar perícia'}
        disabled={
          !canEdit || busy || !definition || level >= 10 || skillCost > sheet.improvementPoints
        }
        onPress={raiseSkill}
      />
      <PickerField
        label="Papel"
        value={role}
        options={CP_ROLES.map((item) => ({
          value: item,
          label: `${cpRoleLabels[item].name}${
            roleRank(sheet, item) ? ` (posto ${roleRank(sheet, item)})` : ''
          }`,
        }))}
        onChange={(value) => setRole(value as CpRole)}
      />
      <Button
        compact
        variant="secondary"
        label={rank >= 10 ? 'Posto máximo' : `Posto ${rank + 1} por ${roleUpgradeCost(rank + 1)}`}
        disabled={!canEdit || busy || !improveRole(sheet, role)}
        onPress={() => void api.update((current) => improveRole(current, role) ?? current)}
      />
    </NeonCard>
  );
}
