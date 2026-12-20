import {
  cyberpunkImagePrompt,
  CP_IMPROVEMENT_HELP,
  CP_LIFEPATH_INTRO,
  CP_MEDTECH_OPTIONS,
  CP_NO_LEVEL,
  CP_STAT_SCALE,
  CP_ROLES,
  CP_SKILLS,
  CP_SOLO_OPTIONS,
  CP_STATS,
  CP_TECH_OPTIONS,
  answerLifepath,
  cpCultures,
  cpRoleHelp,
  cpRoleLabels,
  cpSoloHelp,
  cpSoloLabels,
  cpSpecialtyHelp,
  cpSpecialtyLabels,
  cpStatLabels,
  findCpSkill,
  improveRole,
  improveSkill,
  lifepathLabel,
  missingLifepath,
  roleAbilityIssues,
  roleRank,
  roleUpgradeCost,
  skillUpgradeCost,
  soloLevel,
  type CpRole,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { ImagePromptCard } from '@/components/creation/image-prompt-card';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { Box, NeonCard, SavedField, SavedNumberField, Stepper, type CpMobileApi } from './ui';

type PointField = 'solo' | 'tech' | 'medtech';
const specialtyName = (key: string) => cpSpecialtyLabels[key as keyof typeof cpSpecialtyLabels];

/** Personagem: quem é (STATs de base, origem, história, aparência) e a habilidade do papel. */
export function CharacterTab({ api }: { api: CpMobileApi }) {
  const { sheet, derived, book, canPlay, canEdit, busy } = api;
  const cultures = cpCultures(book.lifepath);
  const origin = sheet.identity.origin;
  const legacyOrigin = origin && !cultures.some((item) => item.region === origin);
  const languages = sheet.skills
    .filter((item) => item.skill === 'language' && item.specialty)
    .map((item) => `${item.specialty} ${item.level}`);
  const missing = missingLifepath(sheet, book);
  const issues = roleAbilityIssues(sheet);
  const points = (field: PointField, options: readonly string[], label: (key: string) => string) =>
    roleRank(sheet, field)
      ? options.map((key) => {
          const value = (sheet.abilities[field] as Record<string, number>)[key] ?? 0;
          return (
            <Box key={`${field}-${key}`}>
              <Stepper
                label={
                  field === 'solo'
                    ? `${label(key)}: pontos (grau ${soloLevel(key as keyof typeof cpSoloHelp, value)})`
                    : label(key)
                }
                value={value}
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
              <AppText variant="small">
                {field === 'solo'
                  ? cpSoloHelp[key as keyof typeof cpSoloHelp]
                  : cpSpecialtyHelp[key]}
              </AppText>
            </Box>
          );
        })
      : null;

  return (
    <>
      <NeonCard
        title="Habilidade do papel"
        description="O posto é a força da habilidade: sobe com Pontos de Melhoria, na aba Evolução. O Solo pode redistribuir os pontos em jogo, com uma Ação fora de combate."
      >
        {sheet.roles.map((item) => (
          <Box key={item.role}>
            <Badge
              tone="parchment"
              label={`${cpRoleLabels[item.role].name}: ${cpRoleLabels[item.role].ability}, posto ${item.rank}`}
            />
            <AppText variant="small">{cpRoleHelp[item.role].ability}</AppText>
          </Box>
        ))}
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

      <NeonCard
        title="STATs"
        description={`Valores de base; armadura, cyberware e ferimentos mudam o valor atual sozinhos. ${CP_STAT_SCALE} Mudar um STAT de base é decisão da mesa.`}
      >
        {CP_STATS.map((stat) => (
          <Stepper
            key={stat}
            label={`${cpStatLabels[stat].name} (${cpStatLabels[stat].short})${
              derived.stats[stat] !== sheet.stats[stat] ? `, agora ${derived.stats[stat]}` : ''
            }`}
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
      </NeonCard>

      <NeonCard
        title="Quem é"
        description="Origem, aparência, personalidade e a vida em Night City, a cidade onde a campanha acontece."
      >
        <PickerField
          label="Origem cultural"
          placeholder="Escolha uma região"
          value={origin}
          options={[
            ...(legacyOrigin
              ? [{ value: origin, label: `${origin} (escrita antes da lista)` }]
              : []),
            ...cultures.map((item) => ({ value: item.region, label: item.region })),
          ]}
          onChange={(value) => {
            if (!canEdit) return;
            void api.update((current) => ({
              ...current,
              identity: { ...current.identity, origin: value },
            }));
          }}
        />
        {languages.length ? (
          <AppText variant="small">Idiomas: {languages.join(', ')}.</AppText>
        ) : null}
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
        {sheet.lifepath.length || missing.length ? (
          <>
            <AppText variant="eyebrow">História (Lifepath)</AppText>
            <AppText variant="small">
              {CP_LIFEPATH_INTRO} Cada resposta pode ser reescrita aqui.
            </AppText>
          </>
        ) : null}
        {missing.length ? (
          <Notice
            tone="warning"
            title={`Faltam ${missing.length} pergunta(s) da história`}
            message="Escolha uma resposta para cada uma abaixo."
          />
        ) : null}
        {missing.map((table) => (
          <PickerField
            key={table.key}
            label={`${lifepathLabel(table)} *`}
            placeholder="Escolha uma resposta"
            value=""
            options={table.data.options.map((option, index) => ({
              value: String(index),
              label: option.text,
            }))}
            onChange={(value) => {
              const text = table.data.options[Number(value)]?.text;
              if (text && canEdit)
                void api.update((current) => answerLifepath(current, table.name, text));
            }}
          />
        ))}
        {sheet.lifepath.map((item, index) => (
          <SavedField
            key={index}
            label={item.title}
            multiline
            value={item.text}
            max={2000}
            disabled={!canEdit}
            onSave={(text) =>
              void api.update((current) => ({
                ...current,
                lifepath: current.lifepath.map((entry, position) =>
                  position === index ? { ...entry, text } : entry,
                ),
              }))
            }
          />
        ))}
      </NeonCard>
      <ImagePromptCard prompt={cyberpunkImagePrompt(sheet, api.name)} />
      <AppText variant="small">
        Já tem foto? Para pôr ou tirar um implante sem mudar o rosto, use o prompt rápido de cada
        peça na aba Cromo.
      </AppText>
    </>
  );
}

/** Evolução: Pontos de Melhoria, posto, perícias e reputação. */
export function EvolutionTab({ api }: { api: CpMobileApi }) {
  const { sheet, canPlay, busy } = api;
  return (
    <>
      <Notice title="Não existe nível" message={CP_NO_LEVEL} />
      <ImprovementCard api={api} />
      <NeonCard
        title="Reputação"
        description="De 0 a 10: o quanto as ruas conhecem você. O mestre diz quando sobe ou cai."
      >
        <Stepper
          label="Reputação"
          value={sheet.reputation}
          max={10}
          disabled={!canPlay || busy}
          onChange={(reputation) => void api.update((current) => ({ ...current, reputation }))}
        />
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
      description={`${CP_IMPROVEMENT_HELP} Um papel novo exige posto 4 em algum.`}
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
        label={definition ? `Perícia para ${level + 1} por ${skillCost} PM` : 'Melhorar perícia'}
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
        label={
          rank >= 10 ? 'Posto máximo' : `Posto ${rank + 1} por ${roleUpgradeCost(rank + 1)} PM`
        }
        disabled={!canEdit || busy || !improveRole(sheet, role)}
        onPress={() => void api.update((current) => improveRole(current, role) ?? current)}
      />
    </NeonCard>
  );
}
