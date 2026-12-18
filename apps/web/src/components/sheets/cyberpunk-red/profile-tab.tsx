'use client';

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
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useId, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField, TextField } from '@/components/ui/field';
import { SavedNumber, SavedText, type CpSheetApi } from './api';

type PointField = 'solo' | 'tech' | 'medtech';

export function ProfileTab({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, canPlay, canEdit, busy } = api;
  const issues = roleAbilityIssues(sheet);
  const setPoints = (field: PointField, key: string, value: number) =>
    void api.update((current) => ({
      ...current,
      abilities: {
        ...current.abilities,
        [field]: { ...current.abilities[field], [key]: value },
      },
    }));
  const points = (field: PointField, options: readonly string[], label: (key: string) => string) =>
    roleRank(sheet, field) ? (
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {options.map((key) => (
          <SavedNumber
            key={key}
            id={`${id}-${field}-${key}`}
            label={label(key)}
            value={(sheet.abilities[field] as Record<string, number>)[key] ?? 0}
            max={10}
            disabled={!canPlay}
            onSave={(value) => setPoints(field, key, value)}
          />
        ))}
      </div>
    ) : null;
  const identity = (key: keyof CyberpunkSheet['identity'], value: string) =>
    void api.update((current) => ({
      ...current,
      identity: { ...current.identity, [key]: value },
    }));

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title="Habilidades de papel"
          description="O Solo pode redistribuir em jogo, com uma Ação fora de combate."
        />
        <div className="flex flex-wrap gap-2">
          {sheet.roles.map((item) => (
            <Badge key={item.role} tone="parchment">
              {cpRoleLabels[item.role].name}: {cpRoleLabels[item.role].ability} {item.rank}
            </Badge>
          ))}
        </div>
        {points(
          'solo',
          CP_SOLO_OPTIONS,
          (key) => cpSoloLabels[key as keyof typeof cpSoloLabels].name,
        )}
        {points(
          'tech',
          CP_TECH_OPTIONS,
          (key) => cpSpecialtyLabels[key as keyof typeof cpSpecialtyLabels],
        )}
        {points(
          'medtech',
          CP_MEDTECH_OPTIONS,
          (key) => cpSpecialtyLabels[key as keyof typeof cpSpecialtyLabels],
        )}
        {issues.length ? (
          <Alert tone="warning" className="mt-3">
            {issues.join(' ')}
          </Alert>
        ) : null}
        <div className="mt-4">
          <SavedText
            id={`${id}-ability-notes`}
            label="Equipe, reforços, contatos, veículos da família"
            area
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
        </div>
      </Card>

      <ImprovementCard api={api} />

      <Card>
        <CardHeader
          title="STATs e reputação"
          description="Valores de base; armadura, cyberware e Humanidade entram sozinhos. Mudar um STAT é decisão da mesa."
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {CP_STATS.map((stat) => (
            <SavedNumber
              key={stat}
              id={`${id}-stat-${stat}`}
              label={cpStatLabels[stat].short}
              value={sheet.stats[stat]}
              max={14}
              disabled={!canEdit || busy}
              onSave={(value) =>
                void api.update((current) => ({
                  ...current,
                  stats: { ...current.stats, [stat]: value },
                }))
              }
            />
          ))}
          <SavedNumber
            id={`${id}-reputation`}
            label="Reputação"
            value={sheet.reputation}
            max={10}
            disabled={!canPlay}
            onSave={(reputation) => void api.update((current) => ({ ...current, reputation }))}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Vida em Night City" />
        <div className="grid gap-4 sm:grid-cols-2">
          <SavedText
            id={`${id}-lifestyle`}
            label="Estilo de vida"
            value={sheet.lifestyle}
            max={200}
            disabled={!canPlay}
            onSave={(lifestyle) => void api.update((current) => ({ ...current, lifestyle }))}
          />
          <SavedText
            id={`${id}-housing`}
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
          ).map(([key, label, max, area]) => (
            <SavedText
              key={key}
              id={`${id}-${key}`}
              label={label}
              value={sheet.identity[key]}
              max={max}
              area={area}
              disabled={!canEdit}
              onSave={(value) => identity(key, value)}
            />
          ))}
          <SavedText
            id={`${id}-notes`}
            label="Anotações"
            area
            value={sheet.notes}
            max={20000}
            disabled={!canPlay}
            onSave={(notes) => void api.update((current) => ({ ...current, notes }))}
          />
        </div>
        {sheet.lifepath.length ? (
          <>
            <h3 className="eyebrow mt-5 mb-2">Lifepath</h3>
            <dl className="grid gap-3 sm:grid-cols-2">
              {sheet.lifepath.map((item, index) => (
                <div key={index} className="rounded-md border border-line p-3 text-sm">
                  <dt className="text-fg-muted">{item.title}</dt>
                  <dd className="text-fg">{item.text}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : null}
      </Card>
    </div>
  );
}

function ImprovementCard({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, canEdit, busy } = api;
  const [skill, setSkill] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [role, setRole] = useState<CpRole>(sheet.roles[0]!.role);
  const definition = findCpSkill(skill);
  const learned = sheet.skills.find(
    (item) => item.skill === skill && item.specialty === specialty.trim(),
  );
  const skillCost = definition ? skillUpgradeCost(skill, (learned?.level ?? 0) + 1) : 0;
  const rank = roleRank(sheet, role);
  const raiseSkill = () => {
    if (definition?.specialty && !specialty.trim()) {
      api.notify('warning', 'Diga a especialidade', `${definition.label} exige uma.`);
      return;
    }
    void api.update((current) => improveSkill(current, skill, specialty.trim()) ?? current);
  };
  return (
    <Card>
      <CardHeader
        title={`${sheet.improvementPoints} Pontos de Melhoria`}
        description="Perícia: 20 × o novo nível (40 nas ×2). Papel: 60 × o novo posto; um papel novo exige posto 4 em algum."
      />
      <div className="grid items-end gap-3 sm:grid-cols-[10rem_1fr_12rem_auto]">
        <SavedNumber
          id={`${id}-points`}
          label="PM guardados"
          value={sheet.improvementPoints}
          max={1_000_000}
          disabled={!canEdit}
          onSave={(improvementPoints) =>
            void api.update((current) => ({ ...current, improvementPoints }))
          }
        />
        <SelectField
          id={`${id}-skill`}
          label="Perícia"
          value={skill}
          onChange={(event) => {
            setSkill(event.target.value);
            const own = sheet.skills.find((item) => item.skill === event.target.value);
            setSpecialty(own?.specialty ?? '');
          }}
        >
          <option value="">Escolha…</option>
          {CP_SKILLS.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
              {item.double ? ' (×2)' : ''}
            </option>
          ))}
        </SelectField>
        {definition?.specialty ? (
          <TextField
            id={`${id}-specialty`}
            label="Especialidade"
            value={specialty}
            maxLength={80}
            onChange={(event) => setSpecialty(event.target.value)}
          />
        ) : (
          <span />
        )}
        <Button
          variant="secondary"
          disabled={
            !canEdit ||
            busy ||
            !definition ||
            (learned?.level ?? 0) >= 10 ||
            skillCost > sheet.improvementPoints
          }
          onClick={raiseSkill}
        >
          {definition ? `Nível ${(learned?.level ?? 0) + 1} por ${skillCost}` : 'Melhorar'}
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <SelectField
          id={`${id}-role`}
          label="Papel"
          value={role}
          onChange={(event) => setRole(event.target.value as CpRole)}
          fieldClassName="w-60"
        >
          {CP_ROLES.map((item) => (
            <option key={item} value={item}>
              {cpRoleLabels[item].name}
              {roleRank(sheet, item) ? ` (posto ${roleRank(sheet, item)})` : ''}
            </option>
          ))}
        </SelectField>
        <Button
          variant="secondary"
          disabled={!canEdit || busy || !improveRole(sheet, role)}
          onClick={() => void api.update((current) => improveRole(current, role) ?? current)}
        >
          {rank >= 10 ? 'Posto máximo' : `Posto ${rank + 1} por ${roleUpgradeCost(rank + 1)}`}
        </Button>
      </div>
    </Card>
  );
}
