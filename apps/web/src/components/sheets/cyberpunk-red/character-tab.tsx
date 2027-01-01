'use client';

import { CP_FREE_IP_HELP, cpIpPlan, saveCpIpPlan, saveCpOrigin } from '@codexveil/database';
import {
  CP_MEDTECH_OPTIONS,
  CP_ROLES,
  CP_SKILLS,
  CP_SOLO_OPTIONS,
  CP_STATS,
  CP_IMPROVEMENT_HELP,
  CP_LIFEPATH_INTRO,
  CP_NO_LEVEL,
  CP_STAT_SCALE,
  cyberpunkImagePrompt,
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
  setLooseRoleNotes,
  setRoleNote,
  soloLevel,
  type CpRole,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useId, useState, type ReactNode } from 'react';
import { ImagePromptCard } from '@/components/characters/image-prompt-card';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField, TextField } from '@/components/ui/field';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { SavedNumber, SavedText, type CpSheetApi } from './api';
import { CpProgressPanel, useCpProgress } from './ip-progress';
import { CollapsibleCard, useOpenSections } from './collapsible';

type PointField = 'solo' | 'tech' | 'medtech';

/** Personagem: quem é (STATs de base, origem, história, aparência) e a habilidade do papel. */
export function CharacterTab({ api }: { api: CpSheetApi }) {
  const id = useId();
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
  const [opened, setOpen] = useOpenSections(api.characterId);
  const fold = (key: string) => ({
    open: Boolean(opened[key]),
    onToggle: (value: boolean) => setOpen(key, value),
  });
  const firstLine = (text: string) => text.trim().split('\n')[0] ?? '';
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
  const [housingQuery, setHousingQuery] = useState('');
  const normalizeHousing = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const matchingHomes = homes.filter(
    (item) =>
      item.value === home.type ||
      normalizeHousing(item.label).includes(normalizeHousing(housingQuery.trim())),
  );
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
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {options.map((key) => {
          const value = (sheet.abilities[field] as Record<string, number>)[key] ?? 0;
          return (
            <div key={key} className="flex flex-col gap-1">
              <SavedNumber
                id={`${id}-${field}-${key}`}
                label={
                  field === 'solo'
                    ? `${label(key)}: pontos (grau ${soloLevel(key as keyof typeof cpSoloHelp, value)})`
                    : label(key)
                }
                value={value}
                max={10}
                disabled={!canPlay}
                onSave={(next) => setPoints(field, key, next)}
              />
              <p className="text-xs text-fg-muted">
                {field === 'solo'
                  ? cpSoloHelp[key as keyof typeof cpSoloHelp]
                  : cpSpecialtyHelp[key]}
              </p>
            </div>
          );
        })}
      </div>
    ) : null;
  const identity = (key: keyof CyberpunkSheet['identity'], value: string) =>
    void api.update((current) => ({
      ...current,
      identity: { ...current.identity, [key]: value },
    }));

  return (
    <div className="flex flex-col gap-6">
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
        <div className="flex flex-col gap-4">
          {sheet.roles.map((item) => (
            <div key={item.role}>
              <Badge tone="parchment">
                {cpRoleLabels[item.role].name}: {cpRoleLabels[item.role].ability}, posto {item.rank}
              </Badge>
              <p className="mt-1 text-sm text-fg-secondary">{cpRoleHelp[item.role].ability}</p>
              <p className="mt-1 text-xs text-fg-muted">{nextRankText(sheet, item.role)}</p>
              {characterRoleFields(item.role, sheet.abilities.notes).length ? (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {characterRoleFields(item.role, sheet.abilities.notes).map((field) => (
                    <SavedText
                      key={field.key}
                      id={`${id}-note-${field.key}`}
                      label={field.label}
                      hint={field.placeholder}
                      value={field.value}
                      max={1000}
                      disabled={!canPlay}
                      onSave={(value) =>
                        setNotes((notes) => setRoleNote(notes, field.label, value))
                      }
                    />
                  ))}
                </div>
              ) : null}
            </div>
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
            id={`${id}-notes`}
            label="Lore do personagem"
            hint="Conte sua história, o que te trouxe até aqui e o que você procura."
            area
            value={sheet.notes}
            max={20000}
            disabled={!canPlay}
            onSave={(notes) => void api.update((current) => ({ ...current, notes }))}
          />
          {archived ? (
            <div className="mt-3 text-sm text-fg-secondary">
              <p className="font-medium">Registros antigos do papel</p>
              <p className="whitespace-pre-wrap">{archived}</p>
            </div>
          ) : null}
        </div>
        {loose ? (
          <div className="mt-4">
            <SavedText
              id={`${id}-ability-notes`}
              label="Outras anotações da habilidade"
              area
              value={loose}
              max={6000}
              disabled={!canPlay}
              onSave={(text) => setNotes((notes) => setLooseRoleNotes(notes, text))}
            />
          </div>
        ) : null}
      </CollapsibleCard>

      <CollapsibleCard
        title="STATs de base"
        description={`Valores de base; armadura, cyberware e ferimentos mudam o valor atual sozinhos (o atual fica no topo da ficha). ${CP_STAT_SCALE} Mudar um STAT de base é decisão da mesa.`}
        preview={CP_STATS.map((stat) => `${cpStatLabels[stat].name} ${sheet.stats[stat]}`).join(
          ' · ',
        )}
        {...fold('stats')}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {CP_STATS.map((stat) => (
            <SavedNumber
              key={stat}
              id={`${id}-stat-${stat}`}
              label={`${cpStatLabels[stat].name} (${cpStatLabels[stat].short})`}
              hint={
                derived.stats[stat] !== sheet.stats[stat]
                  ? `Agora: ${derived.stats[stat]}. ${cpStatLabels[stat].hint}`
                  : cpStatLabels[stat].hint
              }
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
        </div>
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <SelectField
              id={`${id}-origin`}
              label="Origem cultural"
              value={origin}
              disabled={!canEdit}
              hint={languages.length ? `Idiomas: ${languages.join(', ')}.` : undefined}
              // Troca o idioma nativo e a resposta da história junto (changeOrigin).
              onChange={(event) => {
                const value = event.target.value;
                void saveCpOrigin(getSupabaseBrowserClient(), api, (current) =>
                  changeOrigin(current, cultures, value),
                );
              }}
            >
              <option value="" disabled>
                Escolha uma região
              </option>
              {legacyOrigin ? (
                <option value={origin}>{origin} (escrita antes da lista)</option>
              ) : null}
              {cultures.map((item) => (
                <option key={item.region} value={item.region}>
                  {item.region}
                </option>
              ))}
            </SelectField>
            {spoken.length ? (
              <SelectField
                id={`${id}-native`}
                label="Idioma da origem (4 níveis de graça)"
                value={native}
                disabled={!canEdit}
                onChange={(event) => {
                  const value = event.target.value;
                  void saveCpOrigin(getSupabaseBrowserClient(), api, (current) =>
                    changeOrigin(current, cultures, origin, value),
                  );
                }}
              >
                <option value="" disabled>
                  Escolha um idioma
                </option>
                {spoken.map((language) => (
                  <option key={language} value={language}>
                    {language}
                  </option>
                ))}
              </SelectField>
            ) : null}
            {originProblems.length ? (
              <Alert tone="warning">{originProblems.join(' ')}</Alert>
            ) : null}
          </div>
          <SavedText
            id={`${id}-lifestyle`}
            label="Estilo de vida"
            value={sheet.lifestyle}
            max={200}
            disabled={!canPlay}
            onSave={(lifestyle) => void api.update((current) => ({ ...current, lifestyle }))}
          />
          <div className="flex flex-col gap-2">
            <TextField
              id={`${id}-housing-search`}
              label="Buscar moradia"
              value={housingQuery}
              disabled={!canPlay || !homes.length}
              onChange={(event) => setHousingQuery(event.target.value)}
            />
            <SelectField
              id={`${id}-housing`}
              label="Moradia e aluguel mensal"
              value={home.type}
              disabled={!canPlay || !homes.length}
              onChange={(event) => {
                saveHousing({ type: event.target.value });
                setHousingQuery('');
              }}
            >
              <option value="">Sem tipo definido</option>
              {matchingHomes.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </SelectField>
            {!homes.length ? (
              <p className="text-xs text-fg-muted">Catálogo de moradias indisponível.</p>
            ) : null}
          </div>
          <SavedText
            id={`${id}-housing-detail`}
            label="Detalhe da moradia"
            hint="Ex.: moro de favor no apartamento de uma amiga."
            value={home.detail}
            max={housingDetailLimit(home.type)}
            disabled={!canPlay}
            onSave={(detail) => saveHousing({ detail })}
          />
          <SavedText
            id={`${id}-age`}
            label="Idade"
            value={sheet.identity.age}
            max={40}
            disabled={!canEdit}
            onSave={(value) => identity('age', value)}
          />
        </div>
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
          <SavedText
            id={`${id}-${key}`}
            label={label}
            value={sheet.identity[key]}
            max={max}
            area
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
          <>
            {missing.length ? (
              <Alert
                tone="warning"
                title={`Faltam ${missing.length} pergunta(s) da história`}
                className="mb-3"
              >
                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {missing.map((table) => (
                    <SelectField
                      key={table.key}
                      id={`${id}-missing-${table.key}`}
                      label={`${lifepathLabel(table)} *`}
                      value=""
                      disabled={!canEdit}
                      onChange={(event) => {
                        const text = table.data.options[Number(event.target.value)]?.text;
                        if (text)
                          void api.update((current) => answerLifepath(current, table.name, text));
                      }}
                    >
                      <option value="" disabled>
                        Escolha uma resposta
                      </option>
                      {table.data.options.map((option, index) => (
                        <option key={index} value={index}>
                          {option.text.length > 70 ? `${option.text.slice(0, 68)}…` : option.text}
                        </option>
                      ))}
                    </SelectField>
                  ))}
                </div>
              </Alert>
            ) : null}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {sheet.lifepath.map((item, index) => (
                <SavedText
                  key={index}
                  id={`${id}-life-${index}`}
                  label={item.title}
                  value={item.text}
                  max={2000}
                  area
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
            </div>
          </>
        </CollapsibleCard>
      ) : null}

      <ImagePromptCard
        prompt={cyberpunkImagePrompt(sheet, api.name)}
        help="Cole numa IA de imagens para gerar a foto do zero. Já tem foto? Para pôr ou tirar um implante sem mudar o rosto, use o prompt rápido de cada peça na aba Cromo."
      />
    </div>
  );
}

/** Evolução: Pontos de Melhoria, posto, perícias e reputação. */
export function EvolutionTab({ api, deleteCard }: { api: CpSheetApi; deleteCard?: ReactNode }) {
  const id = useId();
  const { sheet, canPlay } = api;
  return (
    <div className="flex flex-col gap-6">
      <ImprovementCard key={api.characterId} api={api} />
      <Card>
        <CardHeader
          title="Reputação"
          description="De 0 a 10: o quanto as ruas conhecem você. O mestre diz quando sobe ou cai."
        />
        <SavedNumber
          id={`${id}-reputation`}
          label="Reputação"
          value={sheet.reputation}
          max={10}
          disabled={!canPlay}
          onSave={(reputation) => void api.update((current) => ({ ...current, reputation }))}
          className="w-32"
        />
      </Card>
      {/* A explicação de "não tem nível" fica como nota no fim, não como abertura da aba. */}
      <p className="text-xs text-fg-muted">Nota: {CP_NO_LEVEL}</p>
      {deleteCard}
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
  const progress = useCpProgress(api.characterId, sheet);
  if (!progress.state) return <CpProgressPanel progress={progress} api={api} />;
  const skillPlan = cpIpPlan(sheet, progress.state, { skill, specialty });
  const rolePlan = cpIpPlan(sheet, progress.state, { role });
  return (
    <>
      <CpProgressPanel progress={progress} api={api} />
      <Card>
        <CardHeader
          title={`${sheet.improvementPoints} Pontos de Melhoria`}
          description={`${CP_IMPROVEMENT_HELP} Para abrir outro papel, chegue ao posto 4 no último adquirido.`}
        />
        {progress.state?.loose ? <Alert tone="warning">{CP_FREE_IP_HELP}</Alert> : null}
        <div className="grid min-w-0 grid-cols-1 items-end gap-3 lg:grid-cols-[minmax(0,1fr)_12rem_minmax(0,1fr)]">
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
          <div className="space-y-2">
            {skillPlan.preview ? (
              <p aria-live="polite" className="text-sm">
                {skillPlan.preview}
              </p>
            ) : null}
            <Button
              variant="secondary"
              className="min-h-11 max-w-full h-auto! py-2 whitespace-normal! [overflow-wrap:anywhere]"
              disabled={!canEdit || busy || !skillPlan.next}
              onClick={() => void saveCpIpPlan(api, skillPlan, progress.reload)}
            >
              {skillPlan.label}
            </Button>
          </div>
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
          <div className="space-y-2">
            {rolePlan.preview ? (
              <p aria-live="polite" className="text-sm">
                {rolePlan.preview}
              </p>
            ) : null}
            <Button
              variant="secondary"
              className="min-h-11 max-w-full h-auto! py-2 whitespace-normal! [overflow-wrap:anywhere]"
              disabled={!canEdit || busy || !rolePlan.next}
              onClick={() => void saveCpIpPlan(api, rolePlan, progress.reload)}
            >
              {rolePlan.label}
            </Button>
          </div>
        </div>
      </Card>
    </>
  );
}
