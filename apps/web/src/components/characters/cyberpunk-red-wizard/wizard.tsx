'use client';

import { rollDiceLocally } from '@codexveil/domain';
import {
  CP_CREATION,
  CP_METHODS,
  CP_MEDTECH_OPTIONS,
  CP_SKILLS,
  CP_SKILL_GROUPS,
  CP_SOLO_OPTIONS,
  CP_STATS,
  CP_TECH_OPTIONS,
  buildCyberpunkSheet,
  chooseBasis,
  computeCyberpunkDerived,
  cpMethodLabels,
  cpRoleLabels,
  cpSkillGroupLabels,
  cpSoloLabels,
  cpSpecialtyLabels,
  cpStatLabels,
  createCpCreation,
  creationBudget,
  creationIssues,
  creationStats,
  findCpSkill,
  findOffer,
  findRole,
  isCpBookReady,
  lifepathTables,
  lineCost,
  purchaseDetail,
  rollLifepath,
  skillPointsSpent,
  statPointsSpent,
  type CpBook,
  type CpCreation,
  type CpCreationIssue,
  type CpMethod,
  type CyberpunkCampaignRules,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Dices, Minus, Plus, Trash2 } from 'lucide-react';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import { useId, useState, type ReactNode } from 'react';
import { createCyberpunkCharacterAction } from '@/app/(app)/personagens/actions-cyberpunk-red';
import {
  CreationAnswersFields,
  answersComplete,
  answersFor,
} from '@/components/characters/creation-answers';
import { CyberpunkCatalog } from '@/components/cyberpunk-red/catalog';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookText } from '@/components/books/book-text';
import { SelectField, TextareaField, TextField } from '@/components/ui/field';
import { cx } from '@/lib/cx';
import { characterPath } from '@/lib/routes';
import { useDraftState } from '@/lib/use-draft-state';

interface CampaignInfo {
  id: string;
  name: string;
  rules: CyberpunkCampaignRules;
  questions: readonly string[];
}

const STEPS: { key: CpCreationIssue['step'] | 'revisao'; label: string }[] = [
  { key: 'metodo', label: 'Método e papel' },
  { key: 'stats', label: 'STATs' },
  { key: 'pericias', label: 'Perícias' },
  { key: 'papel', label: 'Habilidade' },
  { key: 'compras', label: 'Equipamento' },
  { key: 'lifepath', label: 'Lifepath' },
  { key: 'revisao', label: 'Revisão' },
];
/** Grupos que só fazem sentido com a campanha andando. */
const NOT_AT_CREATION = ['service', 'lifestyle', 'housing'] as const;
const eb = (value: number) => `${value.toLocaleString('pt-BR')}eb`;
const roll = (sides: number) => rollDiceLocally(`1d${sides}`)?.total ?? 1;

/** Botões de menos e mais com o valor no meio (STATs, perícias e pontos de papel). */
function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <span className="flex items-center gap-1">
      <Button
        size="icon"
        variant="ghost"
        className="h-9 w-9"
        aria-label={`Diminuir ${label}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </Button>
      <span className="tabular w-7 text-center text-fg" aria-live="polite">
        {value}
      </span>
      <Button
        size="icon"
        variant="ghost"
        className="h-9 w-9"
        aria-label={`Aumentar ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </Button>
    </span>
  );
}

/** Criação do Cyberpunk RED: os três métodos do livro, com as pendências de cada passo à vista. */
export function CyberpunkCreationWizard({
  campaign,
  book,
}: {
  campaign: CampaignInfo | null;
  book: CpBook;
}) {
  if (!isCpBookReady(book))
    return (
      <Alert tone="warning" title="Sem o livro do Cyberpunk RED">
        {campaign
          ? 'O mestre ainda não liberou o livro do Cyberpunk RED nesta campanha.'
          : 'Importe o seu exemplar do Cyberpunk RED em "Meus livros" para criar um personagem.'}
      </Alert>
    );
  return <WizardSteps campaign={campaign} book={book} />;
}

function WizardSteps({ campaign, book }: { campaign: CampaignInfo | null; book: CpBook }) {
  const id = useId();
  const router = useRouter();
  const npcCampaignId = useSearchParams().get('npc');
  const rules = campaign?.rules ?? { methods: [...CP_METHODS], statPoints: 62 };
  const [step, setStep] = useState(0);
  const [draft, setDraft, clearDraft, restored] = useDraftState(
    `cyberpunk-red:v1:${campaign?.id ?? npcCampaignId ?? 'pessoal'}`,
    { name: '', creation: createCpCreation(rules.methods[0] ?? 'rato') },
  );
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extraSkill, setExtraSkill] = useState('');
  const questions = campaign?.questions ?? [];
  const { creation, name } = draft;
  const change = (next: CpCreation) => setDraft((current) => ({ ...current, creation: next }));
  const patch = (values: Partial<CpCreation>) => change({ ...creation, ...values });

  const role = findRole(book, creation.role);
  const stats = creationStats(creation, book);
  const issues = creationIssues(creation, book, rules);
  const issuesOf = (key: string) =>
    issues.filter((issue) => issue.step === key || (key === 'compras' && issue.step === 'pacote'));
  const sheet = creation.role ? buildCyberpunkSheet(creation, book) : null;
  const derived = sheet ? computeCyberpunkDerived(sheet) : null;
  const budget = creationBudget(creation, book);
  const ready = issues.length === 0 && Boolean(name.trim()) && answersComplete(questions, answers);

  const submit = async () => {
    if (!sheet) return;
    setBusy(true);
    setError(null);
    const result = await createCyberpunkCharacterAction({
      npcCampaignId,
      campaignId: campaign?.id ?? null,
      name,
      sheet,
      answers: answersFor(questions, answers),
    });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    clearDraft();
    router.push(
      (npcCampaignId
        ? `/campanhas/${npcCampaignId}/biblioteca`
        : `${characterPath(result.characterId)}?aviso=personagem-criado`) as Route,
    );
  };

  const current = STEPS[step]!;
  const pending = current.key === 'revisao' ? [] : issuesOf(current.key);

  const basisStep = (
    <div className="flex flex-col gap-6">
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="eyebrow mb-2">Método de criação</legend>
        {CP_METHODS.filter((method) => rules.methods.includes(method)).map((method: CpMethod) => (
          <button
            key={method}
            type="button"
            aria-pressed={creation.method === method}
            onClick={() => change(chooseBasis(creation, book, { method }))}
            className={cx(
              'flex flex-col gap-1 rounded-md border p-4 text-left transition-colors',
              creation.method === method
                ? 'border-wine-400 bg-hover'
                : 'border-line hover:border-line-strong hover:bg-hover',
            )}
          >
            <span className="font-semibold text-fg">{cpMethodLabels[method].name}</span>
            <span className="text-sm text-fg-muted">{cpMethodLabels[method].summary}</span>
          </button>
        ))}
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <legend className="eyebrow mb-2">Papel</legend>
        {book.roles.map((item) => {
          const key = item.key as keyof typeof cpRoleLabels;
          const label = cpRoleLabels[key];
          if (!label) return null;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={creation.role === key}
              onClick={() => change(chooseBasis(creation, book, { role: key }))}
              className={cx(
                'flex flex-col gap-1 rounded-md border p-3 text-left transition-colors',
                creation.role === key
                  ? 'border-wine-400 bg-hover'
                  : 'border-line hover:border-line-strong hover:bg-hover',
              )}
            >
              <span className="font-semibold text-fg">{label.name}</span>
              <span className="text-xs text-fg-muted">{label.ability}</span>
            </button>
          );
        })}
      </fieldset>
      <p className="text-sm text-fg-muted">
        Trocar o método ou o papel recomeça STATs, perícias e compras, porque dependem do modelo.
      </p>
    </div>
  );

  const setRow = (column: number, row: number) =>
    patch({
      rows: creation.rows.map((value, index) =>
        creation.method === 'rato' || index === column ? row : value,
      ),
    });
  const statGrid = (render: (stat: (typeof CP_STATS)[number], column: number) => ReactNode) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {CP_STATS.map((stat, column) => (
        <div key={stat} className="flex flex-col gap-2 rounded-md border border-line bg-sunken p-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="min-w-0">
              <span className="font-semibold text-fg">{cpStatLabels[stat].short}</span>
              <span className="block text-xs text-fg-secondary">{cpStatLabels[stat].name}</span>
            </span>
            {creation.method !== 'completo' ? (
              <span className="tabular text-xl text-fg-accent">{stats[stat] || '—'}</span>
            ) : null}
          </div>
          <p className="text-xs leading-snug text-fg-muted">{cpStatLabels[stat].hint}</p>
          {render(stat, column)}
        </div>
      ))}
    </div>
  );
  const rowOptions = (column: number) => (
    <>
      <option value="-1">Escolha…</option>
      {(role?.data.stats ?? []).map((row, index) => (
        <option key={index} value={index}>
          {creation.method === 'rato'
            ? `Linha ${index + 1} → ${row.join(' · ')}`
            : `Linha ${index + 1} → ${row[column]}`}
        </option>
      ))}
    </>
  );
  const statsStep =
    creation.method === 'completo' ? (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-fg-secondary">
          STATs são os atributos do personagem. Distribua {rules.statPoints} pontos, cada STAT de 2
          (fraco) a 8 (excelente).{' '}
          <strong>
            {statPointsSpent(creation.stats)} de {rules.statPoints} usados.
          </strong>
        </p>
        {statGrid((stat) => (
          <Stepper
            label={cpStatLabels[stat].name}
            value={creation.stats[stat]}
            min={CP_CREATION.statMin}
            max={CP_CREATION.statMax}
            onChange={(value) => patch({ stats: { ...creation.stats, [stat]: value } })}
          />
        ))}
      </div>
    ) : creation.method === 'rato' ? (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-fg-secondary">
          STATs são os atributos do personagem, de 2 (fraco) a 8 (excelente). Role 1d10 no modelo do
          papel: a linha sorteada dá todos os STATs de uma vez.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <SelectField
            id={`${id}-row`}
            label="Linha do modelo"
            value={String(creation.rows[0])}
            onChange={(event) => setRow(0, Number(event.target.value))}
            fieldClassName="min-w-72"
          >
            {rowOptions(0)}
          </SelectField>
          <Button
            variant="secondary"
            icon={<Dices className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setRow(0, roll(10) - 1)}
          >
            Rolar 1d10
          </Button>
        </div>
        {statGrid(() => null)}
      </div>
    ) : (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <p className="max-w-3xl text-sm text-fg-secondary">
            STATs são os atributos do personagem, de 2 (fraco) a 8 (excelente). O papel escolhido
            traz um modelo com 10 linhas de valores: para cada STAT, role 1d10 (ou escolha a linha)
            e o valor dessa linha é o seu.
          </p>
          <Button
            size="sm"
            variant="secondary"
            icon={<Dices className="h-4 w-4" aria-hidden="true" />}
            onClick={() => patch({ rows: CP_STATS.map(() => roll(10) - 1) })}
          >
            Rolar todos
          </Button>
        </div>
        {statGrid((stat, column) => (
          <SelectField
            id={`${id}-row-${stat}`}
            label="Linha (1d10)"
            value={String(creation.rows[column])}
            onChange={(event) => setRow(column, Number(event.target.value))}
          >
            {rowOptions(column)}
          </SelectField>
        ))}
      </div>
    );

  const spentSkills = skillPointsSpent(creation.skills);
  const setSkill = (index: number, values: Partial<CpCreation['skills'][number]>) =>
    patch({
      skills: creation.skills.map((item, position) =>
        position === index ? { ...item, ...values } : item,
      ),
    });
  const skillsStep = (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id={`${id}-origin`}
          label="Origem cultural"
          value={creation.origin}
          maxLength={200}
          hint="De onde você ou a sua família vem. Dá para sortear no Lifepath."
          onChange={(event) => patch({ origin: event.target.value })}
        />
        <TextField
          id={`${id}-language`}
          label="Idioma da origem"
          required
          value={creation.language}
          maxLength={80}
          hint={`Você começa com ${CP_CREATION.culturalLanguageLevel} níveis de graça nele.`}
          onChange={(event) => patch({ language: event.target.value })}
        />
      </div>
      <p className="text-sm text-fg-secondary">
        {creation.method === 'rato'
          ? 'No Rato de Rua as perícias vêm prontas do modelo; preencha só as especialidades.'
          : `Distribua ${CP_CREATION.skillPoints} pontos, até o nível ${CP_CREATION.skillMax}. Perícias (×2) custam o dobro.`}{' '}
        <strong>
          {spentSkills} de {CP_CREATION.skillPoints} usados.
        </strong>
      </p>
      <ul className="grid gap-2 lg:grid-cols-2">
        {creation.skills.map((item, index) => {
          const definition = findCpSkill(item.skill);
          if (!definition) return null;
          const first = creation.skills.findIndex((other) => other.skill === item.skill) === index;
          const fixed = creation.method === 'edgerunner' || (definition.basic && first);
          return (
            <li
              key={`${item.skill}-${index}`}
              className="flex flex-wrap items-center gap-2 rounded-md border border-line px-3 py-2"
            >
              <span className="min-w-0 flex-1 text-sm text-fg">
                {definition.label}
                {definition.double ? ' (×2)' : ''}
                <span className="ml-2 text-xs text-fg-muted">
                  {cpStatLabels[definition.stat].short} {stats[definition.stat] || ''}
                </span>
              </span>
              {definition.specialty ? (
                <input
                  aria-label={`Especialidade de ${definition.label}`}
                  placeholder="Especialidade"
                  value={item.specialty}
                  maxLength={80}
                  onChange={(event) => setSkill(index, { specialty: event.target.value })}
                  className="h-9 w-40 rounded-md border border-line-strong bg-sunken px-2 text-sm text-fg"
                />
              ) : null}
              {creation.method === 'rato' ? (
                <Badge tone="parchment">Nível {item.level}</Badge>
              ) : (
                <Stepper
                  label={definition.label}
                  value={item.level}
                  min={fixed ? CP_CREATION.skillMin : 0}
                  max={CP_CREATION.skillMax}
                  onChange={(level) => setSkill(index, { level })}
                />
              )}
              {creation.method === 'completo' && !fixed ? (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9"
                  aria-label={`Tirar ${definition.label}`}
                  onClick={() =>
                    patch({
                      skills: creation.skills.filter((_, position) => position !== index),
                    })
                  }
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {creation.method === 'completo' ? (
        <div className="flex flex-wrap items-end gap-3">
          <SelectField
            id={`${id}-extra-skill`}
            label="Outra perícia"
            value={extraSkill}
            onChange={(event) => setExtraSkill(event.target.value)}
            fieldClassName="min-w-72"
          >
            <option value="">Escolha…</option>
            {CP_SKILL_GROUPS.map((group) => (
              <optgroup key={group} label={cpSkillGroupLabels[group]}>
                {CP_SKILLS.filter(
                  (item) =>
                    item.group === group &&
                    (item.specialty || !creation.skills.some((own) => own.skill === item.key)),
                ).map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                    {item.double ? ' (×2)' : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectField>
          <Button
            variant="secondary"
            disabled={!extraSkill}
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              patch({
                skills: [...creation.skills, { skill: extraSkill, level: 1, specialty: '' }],
              });
              setExtraSkill('');
            }}
          >
            Adicionar
          </Button>
        </div>
      ) : null}
    </div>
  );

  const points = (
    field: 'solo' | 'tech' | 'medtech',
    options: readonly string[],
    label: (key: string) => { name: string; effect?: string },
    max: number,
  ) => (
    <ul className="flex flex-col gap-2">
      {options.map((key) => {
        const values = creation.abilities[field] as Record<string, number>;
        return (
          <li
            key={key}
            className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2"
          >
            <span className="text-sm text-fg">
              {label(key).name}
              {label(key).effect ? (
                <span className="block text-xs text-fg-muted">{label(key).effect}</span>
              ) : null}
            </span>
            <Stepper
              label={label(key).name}
              value={values[key] ?? 0}
              min={0}
              max={max}
              onChange={(value) =>
                patch({
                  abilities: { ...creation.abilities, [field]: { ...values, [key]: value } },
                })
              }
            />
          </li>
        );
      })}
    </ul>
  );
  const specialty = (key: string) => ({
    name: cpSpecialtyLabels[key as keyof typeof cpSpecialtyLabels],
  });
  const rank = CP_CREATION.roleRank;
  const roleStep = creation.role ? (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-fg-secondary">
        {cpRoleLabels[creation.role].name} começa com {cpRoleLabels[creation.role].ability} no posto{' '}
        {rank}.
      </p>
      {/* O texto da habilidade vem do livro que a pessoa importou (nada dele fica no código). */}
      {role?.data.ability ? (
        <details open className="rounded-md border border-line bg-sunken p-4">
          <summary className="cursor-pointer text-sm font-semibold text-fg">
            O que {cpRoleLabels[creation.role].ability} faz
          </summary>
          <BookText
            body={role.data.ability}
            className="mt-3 flex flex-col gap-3 text-sm leading-relaxed text-fg-secondary"
          />
        </details>
      ) : null}
      {creation.role === 'solo' ? (
        <>
          <p className="text-sm text-fg-muted">
            Distribua {rank} pontos. Dá para redistribuir em jogo, com uma Ação fora de combate.
          </p>
          {points(
            'solo',
            CP_SOLO_OPTIONS,
            (key) => {
              const item = cpSoloLabels[key as keyof typeof cpSoloLabels];
              return {
                name: item.name,
                effect: `${item.effect}. Custos: ${item.steps.slice(1).join(', ')}.`,
              };
            },
            rank,
          )}
        </>
      ) : creation.role === 'tech' ? (
        <>
          <p className="text-sm text-fg-muted">
            Distribua {rank * 2} pontos entre as especialidades, até {rank} em cada uma.
          </p>
          {points('tech', CP_TECH_OPTIONS, specialty, rank)}
        </>
      ) : creation.role === 'medtech' ? (
        <>
          <p className="text-sm text-fg-muted">Distribua {rank} pontos entre as especialidades.</p>
          {points('medtech', CP_MEDTECH_OPTIONS, specialty, rank)}
        </>
      ) : (
        <p className="text-sm text-fg-muted">
          Esta habilidade não tem pontos para distribuir: ela cresce com o posto. Anote equipe,
          contatos ou veículos na ficha depois de criar.
        </p>
      )}
    </div>
  ) : null;

  const gearStep = (
    <div className="flex flex-col gap-6">
      {creation.method !== 'completo' && role
        ? (['weapons', 'gear', 'cyberware'] as const).map((field) =>
            role.data[field].length ? (
              <section key={field}>
                <h3 className="text-base">
                  {field === 'weapons'
                    ? 'Armas e armadura'
                    : field === 'gear'
                      ? 'Equipamento'
                      : 'Cyberware'}
                </h3>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {role.data[field].map((options, index) => {
                    const text = (item: (typeof options)[number]) =>
                      `${item.quantity > 1 ? `${item.quantity} × ` : ''}${item.name}`;
                    return (
                      <li key={index} className="rounded-md border border-line px-3 py-2 text-sm">
                        {options.length === 1 ? (
                          text(options[0]!)
                        ) : (
                          <SelectField
                            id={`${id}-${field}-${index}`}
                            label="Escolha"
                            value={String(creation.picks[field][index] ?? 0)}
                            onChange={(event) => {
                              const picks = [...creation.picks[field]];
                              picks[index] = Number(event.target.value);
                              for (let at = 0; at < index; at += 1) picks[at] ??= 0;
                              patch({ picks: { ...creation.picks, [field]: picks } });
                            }}
                          >
                            {options.map((item, position) => (
                              <option key={position} value={position}>
                                {text(item)}
                              </option>
                            ))}
                          </SelectField>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null,
          )
        : null}
      <section className="flex flex-col gap-3">
        <h3 className="text-base">Compras</h3>
        <div className="flex flex-wrap gap-2">
          <Badge tone={budget.left < 0 ? 'danger' : 'parchment'}>
            {eb(budget.left)} de {eb(budget.total)} livres
          </Badge>
          {budget.fashion ? (
            <Badge tone="info">
              Moda: {eb(budget.fashion - budget.fashionSpent)} de {eb(budget.fashion)}
            </Badge>
          ) : null}
          {derived ? (
            <Badge tone={derived.humanity < 0 ? 'danger' : 'neutral'}>
              Humanidade {derived.humanity} · EMP {derived.stats.emp}
            </Badge>
          ) : null}
        </div>
        {budget.fashion ? (
          <p className="text-xs text-fg-muted">
            A verba de moda só paga roupas e Fashionware; o que sobrar dela se perde.
          </p>
        ) : null}
        {creation.cart.length ? (
          <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
            {creation.cart.map((line, index) => {
              const detail = purchaseDetail(book, line)?.options.find(
                (option) => option.value === line.detail,
              )?.label;
              return (
                <li key={index} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 text-fg">
                    {findOffer(book, line)?.name ?? line.key}
                    {detail ? <span className="text-fg-muted"> · {detail}</span> : null}
                  </span>
                  <span className="tabular text-fg-muted">{eb(lineCost(book, line))}</span>
                  <Stepper
                    label={findOffer(book, line)?.name ?? line.key}
                    value={line.quantity}
                    min={1}
                    max={99}
                    onChange={(quantity) =>
                      patch({
                        cart: creation.cart.map((item, position) =>
                          position === index ? { ...item, quantity } : item,
                        ),
                      })
                    }
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9"
                    aria-label="Tirar da compra"
                    onClick={() =>
                      patch({ cart: creation.cart.filter((_, position) => position !== index) })
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : null}
        <CyberpunkCatalog
          book={book}
          skip={NOT_AT_CREATION}
          onAdd={(line) => {
            const same = creation.cart.findIndex(
              (item) =>
                item.kind === line.kind && item.key === line.key && item.detail === line.detail,
            );
            patch({
              cart:
                same < 0
                  ? [...creation.cart, line]
                  : creation.cart.map((item, index) =>
                      index === same ? { ...item, quantity: item.quantity + 1 } : item,
                    ),
            });
          }}
        />
      </section>
    </div>
  );

  const tables = lifepathTables(creation, book);
  const lifepathStep = (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-fg-secondary">
        Opcional: role ou escolha a história do personagem. As escolhas entram na ficha e podem ser
        editadas depois.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          icon={<Dices className="h-4 w-4" aria-hidden="true" />}
          onClick={() => change(rollLifepath(creation, book, roll))}
        >
          Rolar o que falta
        </Button>
        <Button
          variant="ghost"
          disabled={!Object.keys(creation.lifepath).length}
          onClick={() => patch({ lifepath: {} })}
        >
          Limpar
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {tables.map((table) => (
          <SelectField
            key={table.key}
            id={`${id}-life-${table.key}`}
            label={table.name}
            value={String(creation.lifepath[table.key] ?? -1)}
            onChange={(event) => {
              const lifepath = { ...creation.lifepath };
              if (Number(event.target.value) < 0) delete lifepath[table.key];
              else lifepath[table.key] = Number(event.target.value);
              patch({ lifepath });
            }}
          >
            <option value="-1">Não usar</option>
            {table.data.options.map((option, index) => (
              <option key={index} value={index}>
                {option.text}
              </option>
            ))}
          </SelectField>
        ))}
      </div>
    </div>
  );

  const setIdentity = (values: Partial<CpCreation['identity']>) =>
    patch({ identity: { ...creation.identity, ...values } });
  const reviewStep = (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id={`${id}-name`}
          label="Nome ou apelido"
          required
          value={name}
          maxLength={80}
          onChange={(event) => setDraft((existing) => ({ ...existing, name: event.target.value }))}
        />
        <TextField
          id={`${id}-age`}
          label="Idade"
          value={creation.identity.age}
          maxLength={40}
          onChange={(event) => setIdentity({ age: event.target.value })}
        />
        <TextareaField
          id={`${id}-appearance`}
          label="Aparência"
          value={creation.identity.appearance}
          maxLength={8000}
          onChange={(event) => setIdentity({ appearance: event.target.value })}
        />
        <TextareaField
          id={`${id}-personality`}
          label="Personalidade"
          value={creation.identity.personality}
          maxLength={8000}
          onChange={(event) => setIdentity({ personality: event.target.value })}
        />
        <TextareaField
          id={`${id}-backstory`}
          label="História"
          fieldClassName="sm:col-span-2"
          value={creation.identity.backstory}
          maxLength={20000}
          onChange={(event) => setIdentity({ backstory: event.target.value })}
        />
      </div>
      {derived && sheet ? (
        <dl className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4 lg:grid-cols-8">
          {(
            [
              ['PV', derived.maxHp],
              ['Ferido a partir de', derived.seriousThreshold - 1],
              ['Teste de Morte', derived.deathSave],
              ['Humanidade', `${derived.humanity}/${derived.humanityMax}`],
              ['SP corpo', derived.sp.body],
              ['SP cabeça', derived.sp.head],
              ['Movimento', `${derived.moveMeters} m`],
              ['Dinheiro', eb(sheet.money)],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="rounded-md border border-line bg-sunken p-2">
              <dt className="text-xs text-fg-muted">{label}</dt>
              <dd className="tabular text-fg">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {questions.length ? (
        <CreationAnswersFields questions={questions} values={answers} onChange={setAnswers} />
      ) : null}
      {!ready ? (
        <Alert tone="warning" title="O que falta">
          <ul className="list-disc pl-4">
            {!name.trim() ? <li>Dê um nome ao personagem.</li> : null}
            {issues.map((issue) => (
              <li key={`${issue.step}:${issue.message}`}>
                <button
                  type="button"
                  className="text-left underline-offset-2 hover:underline"
                  onClick={() =>
                    setStep(
                      Math.max(
                        0,
                        STEPS.findIndex(
                          (item) => item.key === (issue.step === 'pacote' ? 'compras' : issue.step),
                        ),
                      ),
                    )
                  }
                >
                  {issue.message}
                </button>
              </li>
            ))}
            {!answersComplete(questions, answers) ? (
              <li>Responda a todas as perguntas do mestre.</li>
            ) : null}
          </ul>
        </Alert>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button className="self-start" loading={busy} disabled={!ready} onClick={() => void submit()}>
        Criar personagem
      </Button>
    </div>
  );

  const needsRole = step > 0 && !creation.role;
  const bodies = [basisStep, statsStep, skillsStep, roleStep, gearStep, lifepathStep, reviewStep];
  return (
    <div className="cp-theme flex flex-col gap-6">
      <header className="cp-grid rounded-md border border-line p-5">
        <p className="eyebrow">Novo edgerunner</p>
        <h2 className="mt-1 text-2xl">Night City espera</h2>
        <p className="mt-1 text-sm text-fg-muted">
          STATs, perícias, pacote e preços vêm do livro importado.
        </p>
      </header>
      {restored ? (
        <Alert
          tone="info"
          action={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDraft({ name: '', creation: createCpCreation(rules.methods[0] ?? 'rato') });
                clearDraft();
                setStep(0);
              }}
            >
              Recomeçar
            </Button>
          }
        >
          Recuperamos o personagem que você estava montando nesta aba.
        </Alert>
      ) : null}
      <nav aria-label="Passos da criação">
        <ol className="flex flex-wrap gap-2">
          {STEPS.map((item, index) => {
            const missing =
              item.key !== 'revisao' && Boolean(creation.role) && issuesOf(item.key).length > 0;
            return (
              <li key={item.key}>
                <button
                  type="button"
                  aria-current={index === step ? 'step' : undefined}
                  onClick={() => setStep(index)}
                  className={cx(
                    'rounded-full border px-3 py-1.5 text-sm',
                    index === step
                      ? 'border-wine-400 bg-hover text-fg'
                      : 'border-line text-fg-muted hover:text-fg',
                  )}
                >
                  {index + 1}. {item.label}
                  {missing ? <span className="ml-1 text-fg-brand">• falta</span> : null}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      {needsRole ? (
        <Alert tone="info">Escolha o papel no primeiro passo para continuar.</Alert>
      ) : (
        bodies[step]
      )}
      {pending.length && !needsRole ? (
        <Alert tone="warning" title="Pendências deste passo">
          <ul className="list-disc pl-4">
            {pending.map((issue) => (
              <li key={issue.message}>{issue.message}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
      <div className="flex justify-between gap-3 border-t border-line pt-4">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Voltar
        </Button>
        {step < STEPS.length - 1 ? (
          <Button variant="secondary" disabled={!creation.role} onClick={() => setStep(step + 1)}>
            Continuar
          </Button>
        ) : null}
      </div>
    </div>
  );
}
