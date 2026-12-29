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
  changeOrigin,
  cpCultures,
  cultureLanguages,
  nativeLanguage,
  originIssues,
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
  looseRoleNotes,
  missingLifepath,
  nextRankText,
  roleAbilityIssues,
  archivedRoleNotes,
  characterRoleFields,
  housingDetailLimit,
  housingOptions,
  readHousing,
  writeHousing,
  roleRank,
  roleUpgradeCost,
  roleUpgradeIssues,
  setLooseRoleNotes,
  setRoleNote,
  skillUpgradeCost,
  soloLevel,
  type CpRole,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { ImagePromptCard } from '@/components/creation/image-prompt-card';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { CollapsibleCard, useOpenSections } from './collapsible';
import { Box, NeonCard, SavedField, Stepper, type CpMobileApi } from './ui';

type PointField = 'solo' | 'tech' | 'medtech';
const specialtyName = (key: string) => cpSpecialtyLabels[key as keyof typeof cpSpecialtyLabels];

/** Personagem: quem é (STATs de base, origem, história, aparência) e a habilidade do papel. */
export function CharacterTab({ api }: { api: CpMobileApi }) {
  const { sheet, derived, book, canPlay, canEdit, busy } = api;
  const cultures = cpCultures(book.lifepath);
  const origin = sheet.identity.origin;
  const legacyOrigin = origin && !cultures.some((item) => item.region === origin);
  const spoken = cultureLanguages(cultures, origin);
  const native = nativeLanguage(sheet, cultures);
  const originProblems = origin ? originIssues(sheet, cultures) : [];
  const languages = sheet.skills
    .filter((item) => item.skill === 'language' && item.specialty)
    .map((item) => `${item.specialty} ${item.level}`);
  const missing = missingLifepath(sheet, book);
  const issues = roleAbilityIssues(sheet);
  const setNotes = (change: (notes: string) => string) =>
    void api.update((current) => ({
      ...current,
      abilities: { ...current.abilities, notes: change(current.abilities.notes).slice(0, 8000) },
    }));
  const loose = looseRoleNotes(sheet.abilities.notes);
  const archived = archivedRoleNotes(sheet.abilities.notes);
  const homes = housingOptions(book);
  const home = readHousing(sheet.housing, homes);
  const saveHousing = (change: { type?: string; detail?: string }) => {
    if (!canPlay) return;
    const value = writeHousing(change.type ?? home.type, change.detail ?? home.detail);
    if (value === null) {
      api.notify('warning', 'Encurte o detalhe da moradia para incluir esse tipo.');
      return;
    }
    void api.update((current) => {
      const saved = readHousing(current.housing, homes);
      const housing = writeHousing(change.type ?? saved.type, change.detail ?? saved.detail);
      return housing === null ? current : { ...current, housing };
    });
  };
  const [opened, setOpen] = useOpenSections(api.characterId);
  const fold = (key: string) => ({
    open: Boolean(opened[key]),
    onToggle: (value: boolean) => setOpen(key, value),
  });
  const firstLine = (text: string) => text.trim().split('\n')[0] ?? '';
  const identity = (key: keyof CyberpunkSheet['identity'], value: string) =>
    void api.update((current) => ({
      ...current,
      identity: { ...current.identity, [key]: value },
    }));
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
      <CollapsibleCard
        title="Habilidade do papel"
        description={`O posto é a força da habilidade: sobe com Pontos de Melhoria, na aba Evolução.${roleRank(sheet, 'solo') ? ' O Solo pode redistribuir os pontos em jogo, com uma Ação fora de combate.' : ''}`}
        preview={sheet.roles
          .map(
            (item) =>
              `${cpRoleLabels[item.role].name}: ${cpRoleLabels[item.role].ability}, posto ${item.rank}`,
          )
          .join(' · ')}
        incomplete={issues.length > 0}
        {...fold('papel')}
      >
        {sheet.roles.map((item) => (
          <Box key={item.role}>
            <Badge
              tone="parchment"
              label={`${cpRoleLabels[item.role].name}: ${cpRoleLabels[item.role].ability}, posto ${item.rank}`}
            />
            <AppText variant="small">{cpRoleHelp[item.role].ability}</AppText>
            <AppText variant="small">{nextRankText(sheet, item.role)}</AppText>
            {characterRoleFields(item.role, sheet.abilities.notes).map((field) => (
              <SavedField
                key={field.key}
                label={field.label}
                value={field.value}
                max={1000}
                disabled={!canPlay}
                onSave={(value) => setNotes((notes) => setRoleNote(notes, field.label, value))}
              />
            ))}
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
          label="Lore do personagem"
          multiline
          value={sheet.notes}
          max={20000}
          disabled={!canPlay}
          onSave={(notes) => void api.update((current) => ({ ...current, notes }))}
        />
        {archived ? (
          <Box>
            <AppText variant="small">Registros antigos do papel</AppText>
            <AppText>{archived}</AppText>
          </Box>
        ) : null}
        {loose ? (
          <SavedField
            label="Outras anotações da habilidade"
            multiline
            value={loose}
            max={6000}
            disabled={!canPlay}
            onSave={(text) => setNotes((notes) => setLooseRoleNotes(notes, text))}
          />
        ) : null}
      </CollapsibleCard>

      <CollapsibleCard
        title="STATs de base"
        description={`Valores de base; armadura, cyberware e ferimentos mudam o valor atual sozinhos (o atual fica no topo da ficha). ${CP_STAT_SCALE} Mudar um STAT de base é decisão da mesa.`}
        preview={CP_STATS.map((stat) => `${cpStatLabels[stat].short} ${sheet.stats[stat]}`).join(
          ' · ',
        )}
        {...fold('stats')}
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
      </CollapsibleCard>

      <CollapsibleCard
        title="Origem e vida"
        description="De onde vem, a idade e como vive em Night City, a cidade onde a campanha acontece."
        preview={[
          origin,
          sheet.identity.age && `${sheet.identity.age} anos`,
          sheet.lifestyle,
          sheet.housing,
        ]
          .filter(Boolean)
          .join(' · ')}
        incomplete={!origin}
        {...fold('origem')}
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
            // Troca o idioma nativo e a resposta da história junto (changeOrigin).
            void api.update((current) => changeOrigin(current, cultures, value));
          }}
        />
        {spoken.length ? (
          <PickerField
            label="Idioma da origem (4 níveis de graça)"
            placeholder="Escolha um idioma"
            value={native}
            options={spoken.map((language) => ({ value: language, label: language }))}
            onChange={(value) => {
              if (!canEdit) return;
              void api.update((current) => changeOrigin(current, cultures, origin, value));
            }}
          />
        ) : null}
        {originProblems.length ? (
          <Notice tone="warning" message={originProblems.join(' ')} />
        ) : null}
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
        <PickerField
          label="Moradia e aluguel mensal"
          value={home.type}
          options={[
            { value: '', label: 'Sem tipo definido', disabled: !canPlay || !homes.length },
            ...homes.map((item) => ({ ...item, disabled: !canPlay })),
          ]}
          onChange={(type) => saveHousing({ type })}
        />
        {!homes.length ? (
          <AppText variant="small">Catálogo de moradias indisponível.</AppText>
        ) : null}
        <SavedField
          label="Detalhe da moradia"
          value={home.detail}
          max={housingDetailLimit(home.type)}
          disabled={!canPlay}
          onSave={(detail) => saveHousing({ detail })}
        />
        <AppText variant="small">Ex.: moro de favor no apartamento de uma amiga.</AppText>
        <SavedField
          label="Idade"
          value={sheet.identity.age}
          max={40}
          disabled={!canEdit}
          onSave={(value) => identity('age', value)}
        />
      </CollapsibleCard>

      {(
        [
          ['appearance', 'Aparência', 'Rosto, corpo, roupa, cabelo, cromo à mostra.', 8000],
          ['personality', 'Personalidade', 'Jeito, manias, o que valoriza e o que odeia.', 8000],
          ['backstory', 'História', 'De onde veio e o que aconteceu até aqui.', 20000],
        ] as const
      ).map(([key, label, description, max]) => (
        <CollapsibleCard
          key={key}
          title={label}
          description={description}
          preview={firstLine(sheet.identity[key]) || 'Em branco.'}
          {...fold(key)}
        >
          <SavedField
            label={label}
            value={sheet.identity[key]}
            max={max}
            multiline
            disabled={!canEdit}
            onSave={(value) => identity(key, value)}
          />
        </CollapsibleCard>
      ))}

      {sheet.lifepath.length || missing.length ? (
        <CollapsibleCard
          title="História (Lifepath)"
          description={`${CP_LIFEPATH_INTRO} Cada resposta pode ser reescrita aqui.`}
          preview={`${sheet.lifepath.length} respostas.`}
          incomplete={missing.length > 0}
          {...fold('lifepath')}
        >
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
        </CollapsibleCard>
      ) : null}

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
      {/* A explicação de "não tem nível" fica como nota no fim, não como abertura da aba. */}
      <AppText variant="small">Nota: {CP_NO_LEVEL}</AppText>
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
  const roleIssues = roleUpgradeIssues(sheet, role);
  const needsSpecialty = Boolean(definition?.specialty && !specialty.trim());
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
      description={`${CP_IMPROVEMENT_HELP} Para abrir outro papel, chegue ao posto 4 no último adquirido.`}
    >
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
        label={
          !definition
            ? 'Melhorar perícia'
            : needsSpecialty
              ? 'Informe a especialidade'
              : level >= 10
                ? 'Nível máximo'
                : skillCost > sheet.improvementPoints
                  ? `Faltam ${skillCost - sheet.improvementPoints} PM`
                  : `Perícia para ${level + 1} por ${skillCost} PM`
        }
        disabled={
          !canEdit ||
          busy ||
          !definition ||
          needsSpecialty ||
          level >= 10 ||
          skillCost > sheet.improvementPoints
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
          roleIssues.length
            ? roleIssues.join(' ')
            : `Posto ${rank + 1} por ${roleUpgradeCost(rank + 1)} PM`
        }
        disabled={!canEdit || busy || roleIssues.length > 0}
        onPress={() => void api.update((current) => improveRole(current, role) ?? current)}
      />
    </NeonCard>
  );
}
