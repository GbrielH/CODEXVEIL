'use client';

import { rollDiceLocally } from '@codexveil/domain';
import {
  CP_CHROME_WARNING,
  CP_SHOP_SECTIONS,
  CP_LOCAL_PLACES,
  cpAllLanguages,
  isOptionalLifepathTable,
  lifepathAnswer,
  type CpChromeCheck,
  CP_CREATION,
  CP_DAMAGE_HELP,
  CP_ESSENTIALS,
  CP_HOME_HELP,
  CP_LANGUAGE_HELP,
  CP_LIFEPATH_INTRO,
  CP_LIFEPATH_ROLL_WARNING,
  CP_METHODS,
  CP_NO_LEVEL,
  CP_NPC_LIMITS,
  CP_MEDTECH_OPTIONS,
  CP_RECOMMENDED_METHOD,
  CP_RESET_NOTICE,
  CP_SKILLS,
  CP_SKILL_GROUPS,
  CP_SKILL_HELP_INTRO,
  CP_SKILL_POINTS_HELP,
  CP_SOLO_OPTIONS,
  CP_STATS,
  CP_STAT_SCALE,
  CP_TECH_OPTIONS,
  CP_TEMPLATE_HELP,
  CP_MONEY_HELP,
  CP_NPC_MONEY_HELP,
  abilityBudget,
  buildCyberpunkSheet,
  chooseBasis,
  computeCyberpunkDerived,
  cpCultures,
  cpMethodHelp,
  cpMethodLabels,
  cpRoleHelp,
  cpRoleLabels,
  cpSkillGroupLabels,
  cpSkillHelp,
  cpSoloHelp,
  cpSoloLabels,
  cpSpecialtyHelp,
  cpSpecialtyLabels,
  cpStatLabels,
  createCpCreation,
  createCpNpcCreation,
  creationBudget,
  creationIssues,
  creationStats,
  cultureLanguages,
  findCpSkill,
  chromeConfirmCopy,
  findOffer,
  maxLineQuantity,
  findRole,
  humanitySign,
  isCpBookReady,
  isCultureTable,
  lifepathGroups,
  lifepathLabel,
  lifepathTables,
  lineCost,
  bookWeapon,
  cpCreationHint,
  cpExplain,
  cpPurchasePreview,
  purchaseDetail,
  weaponPhoto,
  repeatedProgramsText,
  rollLifepath,
  skillPointsSpent,
  soloLevel,
  soloLevelCost,
  soloMaxLevel,
  splitCulture,
  statOutcomes,
  statPointsSpent,
  suggestedStats,
  type CpBook,
  type CpCreation,
  type CpCreationIssue,
  type CpMethod,
  type CpSoloOption,
  type CyberpunkCampaignRules,
  cyberpunkImagePrompt,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Dices, Lock, Minus, Plus, Trash2 } from 'lucide-react';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import { useId, useState, type ReactNode } from 'react';
import { createCyberpunkCharacterAction } from '@/app/(app)/personagens/actions-cyberpunk-red';
import { BookText } from '@/components/books/book-text';
import { ImagePromptCard } from '@/components/characters/image-prompt-card';
import {
  CreationAnswersFields,
  answersComplete,
  answersFor,
} from '@/components/characters/creation-answers';
import { CyberpunkCatalog } from '@/components/cyberpunk-red/catalog';
import { CpGlossary } from '@/components/cyberpunk-red/glossary';
import { WeaponPhotoNotice, WeaponPicture } from '@/components/cyberpunk-red/weapon-picture';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SelectField, TextareaField, TextField } from '@/components/ui/field';
import { SearchSelect } from '@/components/ui/search-select';
import { useConfirm } from '@/components/ui/use-confirm';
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
  { key: 'stats', label: 'Atributos (STATs)' },
  { key: 'pericias', label: 'Perícias' },
  { key: 'papel', label: 'Habilidade do papel' },
  { key: 'compras', label: 'Equipamento' },
  { key: 'lifepath', label: 'História (Lifepath)' },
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
  canIncrease = true,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  canIncrease?: boolean;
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
        disabled={value >= max || !canIncrease}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </Button>
    </span>
  );
}

/** Contador "X de Y usados · faltam Z", o mesmo em todas as etapas com pontos. */
function Counter({ spent, total, unit }: { spent: number; total: number; unit: string }) {
  const left = total - spent;
  return (
    <Badge tone={left === 0 ? 'success' : left < 0 ? 'danger' : 'warning'}>
      {spent} de {total} {unit} ·{' '}
      {left === 0 ? 'tudo distribuído' : left > 0 ? `faltam ${left}` : `passou ${-left}`}
    </Badge>
  );
}

/** Criação do Cyberpunk RED: os três métodos do livro, explicados para quem nunca jogou. */
export function CyberpunkCreationWizard({
  campaign,
  npc = false,
  book,
}: {
  campaign: CampaignInfo | null;
  /** NPC do mestre: sem os limites de personagem inicial. */
  npc?: boolean;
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
  return <WizardSteps campaign={campaign} npc={npc} book={book} />;
}

function WizardSteps({
  campaign,
  npc,
  book,
}: {
  campaign: CampaignInfo | null;
  npc: boolean;
  book: CpBook;
}) {
  const id = useId();
  const router = useRouter();
  const query = useSearchParams();
  const npcCampaignId = query.get('npc');
  const limits = npc ? CP_NPC_LIMITS : { ...CP_CREATION, rankMax: CP_CREATION.roleRank };
  const rules = campaign?.rules ?? { methods: [...CP_METHODS], statPoints: 62 };
  const [step, setStep] = useState(0);
  const blank = () =>
    npc
      ? createCpNpcCreation()
      : createCpCreation(
          rules.methods.includes(CP_RECOMMENDED_METHOD)
            ? CP_RECOMMENDED_METHOD
            : (rules.methods[0] ?? 'rato'),
        );
  const [draft, setDraft, clearDraft, restored] = useDraftState(
    `cyberpunk-red:${npc ? 'npc' : 'v1'}:${campaign?.id ?? npcCampaignId ?? 'pessoal'}`,
    { name: '', creation: blank() },
  );
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extraSkill, setExtraSkill] = useState('');
  const [confirm, confirmDialog] = useConfirm();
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
  const tables = lifepathTables(creation, book);
  const cultureTable = tables.find((table) => isCultureTable(table.key));
  const cultures = cpCultures(tables);
  const originLanguages = cultureLanguages(cultures, creation.origin);
  const allLanguages = cpAllLanguages(cultures);
  const lifepathText = (pattern: RegExp) => {
    const table = tables.find((item) => pattern.test(item.key));
    return table ? lifepathAnswer(creation, table) : '';
  };

  const submit = async () => {
    if (!sheet) return;
    setBusy(true);
    setError(null);
    const result = await createCyberpunkCharacterAction({
      npcCampaignId,
      npcKind: query.get('tipo') === 'inimigo' ? 'monster' : 'npc',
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

  /** Troca método ou papel, confirmando quando já há escolhas que se perdem. */
  const rebase = async (basis: { method?: CpMethod; role?: CpCreation['role'] & string }) => {
    const started =
      creation.role !== null &&
      (creation.cart.length > 0 ||
        creation.rows.some((row) => row >= 0) ||
        skillPointsSpent(creation.skills) > skillPointsSpent(createCpCreation().skills));
    if (started) {
      const ok = await confirm({
        title: 'Recomeçar as etapas seguintes?',
        description: CP_RESET_NOTICE,
        confirmLabel: 'Trocar',
        tone: 'danger',
      });
      if (!ok) return;
    }
    change(chooseBasis(creation, book, basis));
  };

  const current = STEPS[step]!;
  const pending = current.key === 'revisao' ? [] : issuesOf(current.key);

  // --- 1. Método e papel ----------------------------------------------------------------------------
  const basisStep = (
    <div className="flex flex-col gap-6">
      <CpGlossary
        title="Primeira vez? Comece por aqui"
        open={!creation.role}
        terms={['edgerunner', 'nightCity', 'papel', 'stat', 'dice', 'cyberware', 'eurodollar']}
      />
      <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <legend className="eyebrow mb-2">Método de criação: quanto você monta à mão</legend>
        {CP_METHODS.filter((method) => rules.methods.includes(method)).map((method: CpMethod) => (
          <button
            key={method}
            type="button"
            aria-pressed={creation.method === method}
            onClick={() => void rebase({ method })}
            className={cx(
              'flex flex-col gap-1.5 rounded-md border p-4 text-left transition-colors',
              creation.method === method
                ? 'border-wine-400 bg-hover'
                : 'border-line hover:border-line-strong hover:bg-hover',
            )}
          >
            <span className="flex flex-wrap items-center gap-2 font-semibold text-fg">
              {cpExplain(cpMethodLabels[method].name)}
              {method === CP_RECOMMENDED_METHOD ? (
                <Badge tone="success">Recomendado para iniciantes</Badge>
              ) : null}
            </span>
            <span className="text-sm text-fg-secondary">
              {cpExplain(cpMethodHelp[method].forWho)}
            </span>
            <span className="text-xs text-fg-muted">
              {cpExplain(cpMethodLabels[method].summary)}
            </span>
            <span className="text-xs text-fg-muted">{cpExplain(cpMethodHelp[method].freedom)}</span>
            <span className="text-xs text-fg-muted">{cpExplain(cpMethodHelp[method].money)}</span>
          </button>
        ))}
      </fieldset>
      <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <legend className="eyebrow mb-2">Papel: a profissão do personagem na equipe</legend>
        {book.roles.map((item) => {
          const key = item.key as keyof typeof cpRoleLabels;
          const label = cpRoleLabels[key];
          if (!label) return null;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={creation.role === key}
              onClick={() => void rebase({ role: key })}
              className={cx(
                'flex flex-col gap-1 rounded-md border p-3 text-left transition-colors',
                creation.role === key
                  ? 'border-wine-400 bg-hover'
                  : 'border-line hover:border-line-strong hover:bg-hover',
              )}
            >
              <span className="font-semibold text-fg">{cpExplain(label.name)}</span>
              <span className="text-xs text-fg-accent">{cpExplain(label.ability)}</span>
              <span className="text-xs text-fg-muted">{cpExplain(cpRoleHelp[key].summary)}</span>
            </button>
          );
        })}
      </fieldset>
      {creation.role ? (
        <Alert tone="info" title={cpExplain(cpRoleLabels[creation.role].name)}>
          <p>{cpExplain(cpRoleHelp[creation.role].summary)}</p>
          <p className="mt-1">
            Habilidade do papel: {cpExplain(cpRoleHelp[creation.role].ability)}
          </p>
        </Alert>
      ) : null}
      <p className="text-sm text-fg-muted">{CP_RESET_NOTICE}</p>
    </div>
  );

  // --- 2. STATs -------------------------------------------------------------------------------------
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
              <span className="font-semibold text-fg">{cpStatLabels[stat].name}</span>
              <span className="block text-xs text-fg-muted">{cpStatLabels[stat].short}</span>
            </span>
            {creation.method !== 'completo' ? (
              <span className="tabular text-xl text-fg-accent">{stats[stat] || '—'}</span>
            ) : null}
          </div>
          <p className="text-xs leading-snug text-fg-secondary">{cpStatLabels[stat].hint}</p>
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
  const ready10 = CP_STATS.every((key) => stats[key] > 0);
  const outcomes = ready10 ? (
    <section className="rounded-md border border-line p-4">
      <h3 className="text-base">O que esses STATs geram</h3>
      <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {statOutcomes(stats).map((item) => (
          <div key={item.label} className="rounded-md bg-sunken p-2">
            <dt className="text-xs text-fg-muted">{item.label}</dt>
            <dd className="text-fg">{item.value}</dd>
            <dd className="text-xs text-fg-muted">{item.formula}</dd>
          </div>
        ))}
        <div className="rounded-md bg-sunken p-2">
          <dt className="text-xs text-fg-muted">Humanidade</dt>
          <dd className="text-fg">Ligada à sua Empatia</dd>
          <dd className="text-xs text-fg-muted">
            Começa cheia; implantes e traumas a corroem. Você sente, não mede.
          </dd>
        </div>
      </dl>
    </section>
  ) : null;
  const statsIntro = (
    <p className="text-sm text-fg-secondary">
      STATs são os 10 atributos do personagem: o que ele faz bem por natureza. Escala:{' '}
      {CP_STAT_SCALE}
    </p>
  );
  const statsStep =
    creation.method === 'completo' ? (
      <div className="flex flex-col gap-4">
        {statsIntro}
        <p className="text-sm text-fg-secondary">
          {npc ? (
            <>
              NPC sem limite de pontos: cada STAT vai de {limits.statMin} a {limits.statMax}. Para
              comparar, um personagem inicial tem {rules.statPoints} pontos no total e no máximo 8
              em cada um; quem passa de 8 é gente fora do comum ou muito cromada.
            </>
          ) : (
            <>
              Reparta {rules.statPoints} pontos entre os 10 STATs, cada um de 2 a 8. Pontos não são
              dinheiro: é só a soma dos valores.
            </>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {npc ? (
            <Badge tone="parchment">{statPointsSpent(creation.stats)} pontos no total</Badge>
          ) : (
            <Counter
              spent={statPointsSpent(creation.stats)}
              total={rules.statPoints}
              unit="pontos"
            />
          )}
          {creation.role && rules.statPoints === 62 ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => patch({ stats: suggestedStats(creation.role!) })}
            >
              Usar a sugestão para {cpExplain(cpRoleLabels[creation.role].name)}
            </Button>
          ) : null}
        </div>
        {statGrid((stat) => (
          <Stepper
            label={cpStatLabels[stat].name}
            value={creation.stats[stat]}
            min={limits.statMin}
            max={limits.statMax}
            canIncrease={npc || statPointsSpent(creation.stats) < rules.statPoints}
            onChange={(value) => patch({ stats: { ...creation.stats, [stat]: value } })}
          />
        ))}
        {outcomes}
      </div>
    ) : creation.method === 'rato' ? (
      <div className="flex flex-col gap-4">
        {statsIntro}
        <p className="text-sm text-fg-secondary">
          {CP_TEMPLATE_HELP} No Rato de Rua, uma linha só dá todos os STATs de uma vez.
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
            Sortear (1d10)
          </Button>
        </div>
        {statGrid(() => null)}
        {outcomes}
      </div>
    ) : (
      <div className="flex flex-col gap-4">
        {statsIntro}
        <div className="flex flex-wrap items-center gap-3">
          <p className="max-w-3xl text-sm text-fg-secondary">
            {CP_TEMPLATE_HELP} Aqui cada STAT tem o seu sorteio: escolha a linha de cada um ou role
            todos.
          </p>
          <Button
            size="sm"
            variant="secondary"
            icon={<Dices className="h-4 w-4" aria-hidden="true" />}
            onClick={() => patch({ rows: CP_STATS.map(() => roll(10) - 1) })}
          >
            Sortear todos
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
        {outcomes}
      </div>
    );

  // --- 3. Perícias ----------------------------------------------------------------------------------
  const spentSkills = skillPointsSpent(creation.skills);
  const setSkill = (index: number, values: Partial<CpCreation['skills'][number]>) =>
    patch({
      skills: creation.skills.map((item, position) =>
        position === index ? { ...item, ...values } : item,
      ),
    });
  /** Origem escolhida: o idioma só fica se for falado nela, e a pergunta da história acompanha. */
  const pickOrigin = (region: string) => {
    const lifepath = { ...creation.lifepath };
    const index = cultureTable?.data.options.findIndex(
      (option) => splitCulture(option.text).region === region,
    );
    if (cultureTable && index !== undefined && index >= 0) lifepath[cultureTable.key] = index;
    else if (cultureTable && !region) delete lifepath[cultureTable.key];
    const keep = cultureLanguages(cultures, region).includes(creation.language);
    patch({ origin: region, lifepath, language: keep ? creation.language : '' });
  };
  const extra = findCpSkill(extraSkill);
  const skillsStep = (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-fg-secondary">{CP_SKILL_HELP_INTRO}</p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-2">
          <SelectField
            id={`${id}-origin`}
            label="Origem cultural"
            required
            value={cultures.some((item) => item.region === creation.origin) ? creation.origin : ''}
            hint="De que parte do mundo vem você ou a sua família. Define os idiomas que você pode escolher."
            onChange={(event) => pickOrigin(event.target.value)}
          >
            <option value="" disabled>
              Escolha uma região
            </option>
            {cultures.map((item) => (
              <option key={item.region} value={item.region}>
                {item.region}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="flex flex-col gap-2">
          <SelectField
            id={`${id}-language`}
            label="Idioma da sua origem"
            required
            disabled={!originLanguages.length}
            value={originLanguages.includes(creation.language) ? creation.language : ''}
            hint={
              originLanguages.length
                ? CP_LANGUAGE_HELP
                : 'Escolha a origem primeiro: os idiomas vêm dela.'
            }
            onChange={(event) => patch({ language: event.target.value })}
          >
            <option value="" disabled>
              {originLanguages.length ? 'Escolha um idioma' : 'Escolha a origem antes'}
            </option>
            {originLanguages.map((language) => (
              <option key={language} value={language}>
                {language}
              </option>
            ))}
          </SelectField>
        </div>
      </div>
      <p className="text-xs text-fg-muted">{CP_HOME_HELP}</p>
      {creation.method === 'rato' ? (
        <p className="text-sm text-fg-secondary">
          No Rato de Rua as perícias vêm prontas do modelo do papel; preencha só as especialidades
          pedidas.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-fg-secondary">{CP_SKILL_POINTS_HELP}</p>
          {npc ? (
            <Badge tone="parchment">
              Sem limite de pontos · cada perícia vai até {limits.skillMax}
            </Badge>
          ) : (
            <Counter spent={spentSkills} total={CP_CREATION.skillPoints} unit="pontos" />
          )}
        </div>
      )}
      <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {creation.skills.map((item, index) => {
          const definition = findCpSkill(item.skill);
          if (!definition) return null;
          const first = creation.skills.findIndex((other) => other.skill === item.skill) === index;
          const fixed = creation.method === 'edgerunner' || (definition.basic && first);
          const statValue = stats[definition.stat] || 0;
          return (
            <li
              key={`${item.skill}-${index}`}
              className="flex flex-wrap items-center gap-2 rounded-md border border-line px-3 py-2"
            >
              <span className="min-w-0 flex-1 basis-48 text-sm text-fg">
                <span className="flex items-center gap-1.5">
                  {fixed ? (
                    <Lock
                      className="h-3.5 w-3.5 text-fg-muted"
                      aria-label="Básica: todo personagem tem, no mínimo nível 2"
                    />
                  ) : null}
                  {cpExplain(definition.label)}
                  {definition.double ? <Badge tone="warning">×2: custa o dobro</Badge> : null}
                </span>
                <span className="block text-xs text-fg-muted">
                  {cpExplain(cpSkillHelp[item.skill])}
                </span>
                <span className="block text-xs text-fg-secondary">
                  Rola 1d10 + {cpStatLabels[definition.stat].name} {statValue} + nível {item.level}{' '}
                  = <strong className="text-fg-accent">1d10 + {statValue + item.level}</strong>
                </span>
              </span>
              {item.skill === 'language' || item.skill === 'local-expert' ? (
                <SearchSelect
                  label={item.skill === 'language' ? 'Qual idioma' : 'Qual lugar'}
                  value={item.specialty}
                  options={item.skill === 'language' ? allLanguages : CP_LOCAL_PLACES}
                  placeholder={item.skill === 'language' ? 'Escolha o idioma' : 'Escolha o lugar'}
                  onChange={(specialty) => setSkill(index, { specialty })}
                />
              ) : definition.specialty ? (
                <input
                  aria-label={`Especialidade de ${definition.label}`}
                  placeholder={item.skill === 'language' ? 'Qual idioma' : 'Especialidade'}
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
                  min={fixed && !npc ? CP_CREATION.skillMin : 0}
                  max={limits.skillMax}
                  canIncrease={
                    npc || spentSkills + (definition.double ? 2 : 1) <= CP_CREATION.skillPoints
                  }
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
        <section className="flex flex-col gap-2 rounded-md border border-line p-3">
          <h3 className="text-base">Adicionar outra perícia</h3>
          <div className="flex flex-wrap items-end gap-3">
            <SelectField
              id={`${id}-extra-skill`}
              label="Perícia"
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
                      {cpExplain(item.label)} ({cpStatLabels[item.stat].name})
                      {item.double ? ' ×2' : ''}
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
          {extra ? (
            <p className="text-sm text-fg-secondary">
              {cpExplain(cpSkillHelp[extra.key])} Usa {cpStatLabels[extra.stat].name}
              {extra.double ? '; custa 2 pontos por nível' : ''}.
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );

  // --- 4. Habilidade do papel -----------------------------------------------------------------------
  const rank = creation.npc?.rank ?? CP_CREATION.roleRank;
  const ability = abilityBudget(creation.role, creation.abilities, rank);
  const setPoints = (field: 'solo' | 'tech' | 'medtech', key: string, value: number) =>
    patch({
      abilities: {
        ...creation.abilities,
        [field]: { ...(creation.abilities[field] as Record<string, number>), [key]: value },
      },
    });
  const soloRows = (
    <ul className="flex flex-col gap-2">
      {CP_SOLO_OPTIONS.map((option: CpSoloOption) => {
        const level = soloLevel(option, creation.abilities.solo[option]);
        const nextCost = soloLevelCost(option, level + 1) - soloLevelCost(option, level);
        return (
          <li
            key={option}
            className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2"
          >
            <span className="text-sm text-fg">
              {cpSoloLabels[option].name}
              <span className="block text-xs text-fg-muted">{cpSoloHelp[option]}</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="text-xs text-fg-muted">grau</span>
              <Stepper
                label={cpSoloLabels[option].name}
                value={level}
                min={0}
                max={soloMaxLevel(option)}
                canIncrease={(ability?.left ?? 0) >= nextCost}
                onChange={(value) => setPoints('solo', option, soloLevelCost(option, value))}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
  const specialtyRows = (field: 'tech' | 'medtech', options: readonly string[]) => (
    <ul className="flex flex-col gap-2">
      {options.map((key) => {
        const value = (creation.abilities[field] as Record<string, number>)[key] ?? 0;
        return (
          <li
            key={key}
            className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2"
          >
            <span className="text-sm text-fg">
              {cpExplain(cpSpecialtyLabels[key as keyof typeof cpSpecialtyLabels])}
              <span className="block text-xs text-fg-muted">{cpExplain(cpSpecialtyHelp[key])}</span>
            </span>
            <Stepper
              label={cpSpecialtyLabels[key as keyof typeof cpSpecialtyLabels]}
              value={value}
              min={0}
              max={field === 'tech' ? rank : 5}
              canIncrease={(ability?.left ?? 0) > 0}
              onChange={(next) => setPoints(field, key, next)}
            />
          </li>
        );
      })}
    </ul>
  );
  const roleNotes = creation.roleNotes ?? {};
  const roleStep = creation.role ? (
    <div className="flex flex-col gap-4">
      {creation.npc ? (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-line p-3">
          <p className="min-w-0 flex-1 text-sm text-fg-secondary">
            Todo papel tem uma habilidade só dele, e o posto é a força dela. Personagem inicial
            começa no 4; o seu NPC pode ter qualquer posto de 1 a {CP_NPC_LIMITS.rankMax}.
          </p>
          <span className="flex items-center gap-2 text-sm text-fg">
            Posto
            <Stepper
              label="Posto do papel"
              value={rank}
              min={1}
              max={CP_NPC_LIMITS.rankMax}
              onChange={(value) => patch({ npc: { ...creation.npc!, rank: value } })}
            />
          </span>
        </div>
      ) : (
        <p className="text-sm text-fg-secondary">
          Todo papel tem uma habilidade só dele. Você começa no <strong>posto {rank}</strong>: o
          posto é a força da habilidade e sobe com Pontos de Melhoria ao longo da campanha.
        </p>
      )}
      <p className="text-xs text-fg-muted">{CP_NO_LEVEL}</p>
      <Alert tone="info" title={cpExplain(cpRoleLabels[creation.role].ability)}>
        {cpExplain(cpRoleHelp[creation.role].ability)}
      </Alert>
      {creation.role === 'solo' ? (
        <>
          <CpGlossary terms={['round', 'action', 'initiative', 'fumble']} />
          <p className="text-sm text-fg-secondary">
            Escolha graus nas opções abaixo. Cada opção diz quanto custa cada grau; a soma não pode
            passar de {rank} pontos.
          </p>
          {ability ? <Counter spent={ability.spent} total={ability.total} unit="pontos" /> : null}
          {soloRows}
        </>
      ) : creation.role === 'tech' ? (
        <>
          {ability ? <Counter spent={ability.spent} total={ability.total} unit="pontos" /> : null}
          {specialtyRows('tech', CP_TECH_OPTIONS)}
        </>
      ) : creation.role === 'medtech' ? (
        <>
          {ability ? <Counter spent={ability.spent} total={ability.total} unit="pontos" /> : null}
          {specialtyRows('medtech', CP_MEDTECH_OPTIONS)}
        </>
      ) : (
        <p className="text-sm text-fg-secondary">
          Esta habilidade não tem pontos para repartir: ela fica mais forte sozinha quando o posto
          sobe. Nada a fazer aqui além de anotar o que for útil para a mesa.
        </p>
      )}
      {cpRoleHelp[creation.role].notes.length ? (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <h3 className="text-base sm:col-span-2">Anote para a mesa (opcional)</h3>
          {cpRoleHelp[creation.role].notes.map((field) => (
            <TextField
              key={field.key}
              id={`${id}-note-${field.key}`}
              label={cpExplain(field.label)}
              placeholder={cpExplain(field.placeholder)}
              maxLength={300}
              value={roleNotes[field.key] ?? ''}
              onChange={(event) =>
                patch({ roleNotes: { ...roleNotes, [field.key]: event.target.value } })
              }
            />
          ))}
        </section>
      ) : null}
      {/* O texto completo da habilidade vem do livro importado (nada dele fica no código). */}
      {role?.data.ability ? (
        <details className="rounded-md border border-line bg-sunken p-4">
          <summary className="cursor-pointer text-sm font-semibold text-fg">
            Regra completa no seu livro
          </summary>
          <BookText
            body={cpExplain(role.data.ability)}
            className="mt-3 flex flex-col gap-3 text-sm leading-relaxed text-fg-secondary"
          />
        </details>
      ) : null}
    </div>
  ) : null;

  // --- 5. Equipamento -------------------------------------------------------------------------------
  const hasChrome =
    creation.cart.some((line) => line.kind === 'cp_cyberware') ||
    (sheet?.cyberware.length ?? 0) > 0;
  const fashionLeft = budget.fashion - budget.fashionSpent;
  const noAmmo =
    sheet !== null &&
    sheet.weapons.some((weapon) => weapon.magazine > 0) &&
    !sheet.inventory.some((item) => item.type === 'ammo');
  const gearAlerts = sheet ? (
    <>
      {derived && derived.sp.head === 0 ? (
        <Alert tone="warning" title="Cabeça sem proteção">
          Armadura de corpo e de cabeça são duas peças. Sem nada na cabeça, um tiro mirado entra
          inteiro (e dobra). Compre uma peça e escolha o local Cabeça.
        </Alert>
      ) : null}
      {noAmmo ? (
        <Alert tone="warning" title="Arma sem munição">
          As armas vêm descarregadas. Compre munição do calibre delas (grupo Munição).
        </Alert>
      ) : null}
      {budget.left > 0 && !creation.npc ? (
        <Alert tone="info" title={`Você ainda tem ${eb(budget.left)}`}>
          O que sobrar fica com o personagem como dinheiro. Dá para comprar mais agora ou guardar.
        </Alert>
      ) : null}
      {fashionLeft > 0 ? (
        <Alert tone="info" title={`Sobram ${eb(fashionLeft)} da verba de moda`}>
          Essa verba só compra roupas e {cpExplain('Fashionware')}. O que sobrar se perde ao criar.
        </Alert>
      ) : null}
    </>
  ) : null;
  const addToCart = async (line: CpCreation['cart'][number], check: CpChromeCheck | null) => {
    if (!sheet || check?.blocked) return;
    const name = findOffer(book, line)?.name ?? line.key;
    const chrome = line.kind === 'cp_cyberware' ? chromeConfirmCopy(name, check) : null;
    const preview = cpPurchasePreview(book, sheet, line, check);
    const weapon = bookWeapon(book, line);
    const ok = await confirm({
      title: cpExplain(chrome?.title ?? `Adicionar ${name} à compra?`),
      description: (
        <div className="flex flex-col gap-3">
          {weapon ? (
            <>
              <WeaponPicture weapon={weapon} />
              <WeaponPhotoNotice weapons={[weapon]} />
            </>
          ) : null}
          <p>
            <strong className="text-fg">Você ganha:</strong> {preview.gain}
          </p>
          <p>
            <strong className="text-fg-brand">Você perde:</strong> {preview.loss}
          </p>
          <p>{npc ? 'Sem cobrança para este NPC.' : `Custa ${eb(lineCost(book, line))}.`}</p>
        </div>
      ),
      confirmLabel: chrome?.confirmLabel ?? 'Adicionar',
    });
    if (!ok) return;
    const same = creation.cart.findIndex(
      (item) => item.kind === line.kind && item.key === line.key && item.detail === line.detail,
    );
    patch({
      cart:
        same < 0
          ? [...creation.cart, line]
          : creation.cart.map((item, index) =>
              index === same ? { ...item, quantity: item.quantity + 1 } : item,
            ),
    });
  };
  const repeatedPrograms = sheet ? repeatedProgramsText(sheet) : '';
  const gearStep = (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 text-sm text-fg-secondary">
        <p>{cpExplain(creation.npc ? CP_NPC_MONEY_HELP : CP_MONEY_HELP(creation.method))}</p>
        <p>{cpExplain(CP_DAMAGE_HELP)}</p>
        {sheet ? (
          <p>
            Moradia: {cpExplain(sheet.housing)}. Estilo de vida: {cpExplain(sheet.lifestyle)}.
          </p>
        ) : null}
      </div>
      <details className="rounded-md border border-line px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium text-fg">O essencial para começar</summary>
        <ul className="mt-2 list-disc pl-5 text-fg-secondary">
          {CP_ESSENTIALS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
      <CpGlossary terms={['sp', 'head', 'cyberware', 'humanity']} />
      {creation.method !== 'completo' && role
        ? (['weapons', 'gear', 'cyberware'] as const).map((field) =>
            role.data[field].length ? (
              <section key={field}>
                <h3 className="text-base">
                  {field === 'weapons'
                    ? 'Armas e armadura do pacote'
                    : field === 'gear'
                      ? 'Equipamento do pacote'
                      : 'Implantes do pacote'}
                </h3>
                <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {role.data[field].map((options, index) => {
                    const text = (item: (typeof options)[number]) =>
                      `${item.quantity > 1 ? `${item.quantity} × ` : ''}${cpExplain(item.name)}${
                        item.slot === 'head' ? ' (cabeça)' : item.slot === 'body' ? ' (corpo)' : ''
                      }`;
                    const selected = options[creation.picks[field][index] ?? 0] ?? options[0];
                    const weapon = bookWeapon(book, selected);
                    return (
                      <li key={index} className="rounded-md border border-line px-3 py-2 text-sm">
                        {weapon ? (
                          <div className="mb-2">
                            <WeaponPicture weapon={weapon} />
                          </div>
                        ) : null}
                        {options.length === 1 ? (
                          text(options[0]!)
                        ) : (
                          <SelectField
                            id={`${id}-${field}-${index}`}
                            label="Escolha um"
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
                {field === 'gear' && repeatedPrograms ? (
                  <p className="mt-2 text-sm text-fg-muted">{cpExplain(repeatedPrograms)}</p>
                ) : null}
              </section>
            ) : null,
          )
        : null}
      {hasChrome && sheet ? (
        <Alert
          tone={humanitySign(sheet).tone === 'calm' ? 'info' : 'warning'}
          title="Como você se sente"
        >
          {humanitySign(sheet).text} {CP_CHROME_WARNING}
        </Alert>
      ) : null}
      <section className="flex flex-col gap-3">
        <h3 className="text-base">Compras</h3>
        <div className="flex flex-wrap gap-2">
          {creation.npc ? (
            <TextField
              id={`${id}-npc-money`}
              label="Dinheiro com ele (eb)"
              type="number"
              min={0}
              max={10_000_000}
              value={String(creation.npc.money)}
              hint="As compras do NPC não gastam este valor: coloque o que quiser na ficha."
              onChange={(event) =>
                patch({
                  npc: {
                    ...creation.npc!,
                    money: Math.min(
                      10_000_000,
                      Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                    ),
                  },
                })
              }
            />
          ) : (
            <Badge tone={budget.left < 0 ? 'danger' : 'parchment'}>
              Dinheiro: {eb(budget.left)} de {eb(budget.total)} livres
            </Badge>
          )}
          {budget.fashion ? (
            <Badge tone="info">
              Moda: {eb(fashionLeft)} de {eb(budget.fashion)}
            </Badge>
          ) : null}
        </div>
        {creation.cart.length ? (
          <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
            {creation.cart.map((line, index) => {
              const detail = purchaseDetail(book, line)?.options.find(
                (option) => option.value === line.detail,
              )?.label;
              return (
                <li key={index} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                  <WeaponPicture weapon={bookWeapon(book, line)} />
                  <span className="min-w-0 flex-1 text-fg">
                    {cpExplain(findOffer(book, line)?.name ?? line.key)}
                    {detail ? <span className="text-fg-muted"> · {cpExplain(detail)}</span> : null}
                  </span>
                  <span className="tabular text-fg-muted">{eb(lineCost(book, line))}</span>
                  <Stepper
                    label={findOffer(book, line)?.name ?? line.key}
                    value={line.quantity}
                    min={1}
                    max={Math.max(line.quantity, maxLineQuantity(line))}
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
        {gearAlerts}
        {sheet ? <WeaponPhotoNotice weapons={sheet.weapons} /> : null}
        <CyberpunkCatalog
          book={book}
          hasPhotoNotice={Boolean(sheet?.weapons.some((weapon) => weaponPhoto(weapon.key)))}
          skip={NOT_AT_CREATION}
          limit={npc ? Number.MAX_SAFE_INTEGER : Math.max(0, budget.left)}
          fashionLimit={fashionLeft}
          sheet={sheet}
          sections={CP_SHOP_SECTIONS}
          onAdd={(line, _item, check) => void addToCart(line, check)}
        />
      </section>
    </div>
  );

  // --- 6. Lifepath ----------------------------------------------------------------------------------
  const setLife = (key: string, index: number) => {
    const lifepath = { ...creation.lifepath };
    if (index < 0) delete lifepath[key];
    else lifepath[key] = index;
    // Sortear ou escolher do livro troca o que estava escrito à mão.
    const lifepathText = { ...creation.lifepathText };
    delete lifepathText[key];
    const table = tables.find((item) => item.key === key);
    const region =
      table && isCultureTable(key) && index >= 0
        ? splitCulture(table.data.options[index]?.text ?? '').region
        : null;
    if (region) {
      const keep = cultureLanguages(cultures, region).includes(creation.language);
      patch({ lifepath, lifepathText, origin: region, language: keep ? creation.language : '' });
    } else patch({ lifepath, lifepathText });
  };
  const writeLife = (key: string, text: string) =>
    patch({ lifepathText: { ...creation.lifepathText, [key]: text } });
  const rollOne = (key: string) => {
    const table = tables.find((item) => item.key === key);
    if (!table) return;
    const value = roll(table.data.die);
    setLife(
      key,
      table.data.options.findIndex((option) => value >= option.min && value <= option.max),
    );
  };
  const lifepathStep = (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-fg-secondary">{CP_LIFEPATH_INTRO}</p>
      <p className="text-xs text-fg-muted">
        {CP_LIFEPATH_ROLL_WARNING} Escreva com as suas palavras; o dado ao lado sorteia uma ideia do
        livro, que você pode editar. As marcadas com * são obrigatórias; família e amigos são
        opcionais. A origem cultural é uma lista: ela define os idiomas que você fala.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          icon={<Dices className="h-4 w-4" aria-hidden="true" />}
          // A origem escolhida vale para a pergunta da origem cultural (regra no pacote).
          onClick={() => change(rollLifepath(creation, book, roll))}
        >
          Rolar o que falta
        </Button>
        <Button
          variant="ghost"
          disabled={!Object.keys(creation.lifepath).length}
          onClick={() => patch({ lifepath: {}, lifepathText: {} })}
        >
          Limpar tudo
        </Button>
      </div>
      {lifepathGroups(tables, creation.role ? cpRoleLabels[creation.role].name : '').map(
        (group) => (
          <section
            key={group.title}
            className="flex flex-col gap-3 rounded-md border border-line p-4"
          >
            <div>
              <h3 className="text-base">
                {cpExplain(creation.npc ? group.title.replace(' (obrigatório)', '') : group.title)}
              </h3>
              {group.hint ? <p className="text-xs text-fg-muted">{group.hint}</p> : null}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {group.tables.map((table) => {
                const chosen = table.data.options[creation.lifepath[table.key] ?? -1]?.text;
                const optional = isOptionalLifepathTable(table.key);
                if (!isCultureTable(table.key))
                  return (
                    <div key={table.key} className="flex items-start gap-2">
                      <TextareaField
                        id={`${id}-life-${table.key}`}
                        label={cpExplain(lifepathLabel(table))}
                        required={!optional}
                        hint={cpCreationHint(lifepathAnswer(creation, table))}
                        rows={2}
                        maxLength={1000}
                        value={lifepathAnswer(creation, table)}
                        fieldClassName="min-w-0 flex-1"
                        placeholder={
                          optional
                            ? 'Opcional. Escreva ou sorteie uma ideia.'
                            : 'Escreva ou sorteie uma ideia.'
                        }
                        onChange={(event) => writeLife(table.key, event.target.value)}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="mt-6 h-10 w-10"
                        aria-label={`Sortear uma ideia do livro para ${lifepathLabel(table)}`}
                        onClick={() => rollOne(table.key)}
                      >
                        <Dices className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  );
                return (
                  <div key={table.key} className="flex flex-col gap-1">
                    <div className="flex items-end gap-2">
                      <SelectField
                        id={`${id}-life-${table.key}`}
                        label={lifepathLabel(table)}
                        required
                        value={String(creation.lifepath[table.key] ?? -1)}
                        fieldClassName="min-w-0 flex-1"
                        onChange={(event) => setLife(table.key, Number(event.target.value))}
                      >
                        <option value="-1" disabled>
                          Escolha ou sorteie
                        </option>
                        {table.data.options.map((option, index) => (
                          <option key={index} value={index}>
                            {cpExplain(option.text)}
                          </option>
                        ))}
                      </SelectField>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-10 w-10"
                        aria-label={`Sortear ${lifepathLabel(table)}`}
                        onClick={() => rollOne(table.key)}
                      >
                        <Dices className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                    {chosen ? (
                      <p className="text-xs text-fg-secondary">{cpExplain(chosen)}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        ),
      )}
    </div>
  );

  // --- 7. Revisão -----------------------------------------------------------------------------------
  const setIdentity = (values: Partial<CpCreation['identity']>) =>
    patch({ identity: { ...creation.identity, ...values } });
  const personalityText = [lifepathText(/personalidade/), lifepathText(/sente-em-relacao/)]
    .filter(Boolean)
    .join(' ');
  const trained = sheet
    ? sheet.skills
        .filter((item) => item.level > 0)
        .map(
          (item) =>
            `${cpExplain(findCpSkill(item.skill)?.label ?? item.skill)}${item.specialty ? ` (${cpExplain(item.specialty)})` : ''} ${item.level}`,
        )
    : [];
  const summary =
    sheet && derived && creation.role ? (
      <section className="flex flex-col gap-4 rounded-md border border-line p-4">
        <h3 className="text-base">Resumo das escolhas</h3>
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-fg-muted">Papel e método</dt>
            <dd className="text-fg">
              {cpExplain(cpRoleLabels[creation.role].name)}, posto {rank} ·{' '}
              {cpExplain(cpMethodLabels[creation.method].name)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">STATs</dt>
            <dd className="text-fg">
              {CP_STATS.map((key) => `${cpStatLabels[key].name} ${sheet.stats[key]}`).join(' · ')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Perícias treinadas</dt>
            <dd className="text-fg">{trained.join(' · ')}</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Habilidade</dt>
            <dd className="text-fg">
              {cpExplain(cpRoleLabels[creation.role].ability)}
              {creation.role === 'solo'
                ? `: ${CP_SOLO_OPTIONS.filter(
                    (option) => soloLevel(option, sheet.abilities.solo[option]) > 0,
                  )
                    .map(
                      (option) =>
                        `${cpSoloLabels[option].name} ${soloLevel(option, sheet.abilities.solo[option])}`,
                    )
                    .join(', ')}`
                : ''}
              {sheet.abilities.notes ? (
                <span className="block whitespace-pre-wrap text-xs text-fg-secondary">
                  {sheet.abilities.notes}
                </span>
              ) : null}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Armas</dt>
            <dd className="text-fg">
              {sheet.weapons.length ? (
                <div className="flex flex-col gap-3">
                  {sheet.weapons.map((weapon, index) => (
                    <div key={index}>
                      <WeaponPicture weapon={weapon} />
                      {cpExplain(weapon.name)} ({weapon.damage})
                    </div>
                  ))}
                  <WeaponPhotoNotice weapons={sheet.weapons} />
                </div>
              ) : (
                'Nenhuma'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Armadura</dt>
            <dd className="text-fg">
              Corpo:{' '}
              {sheet.armor.body
                ? `${cpExplain(sheet.armor.body.name)}, proteção ${sheet.armor.body.sp}`
                : 'nada'}{' '}
              · Cabeça:{' '}
              {sheet.armor.head
                ? `${cpExplain(sheet.armor.head.name)}, proteção ${sheet.armor.head.sp}`
                : 'nada'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Implantes</dt>
            <dd className="text-fg">
              {sheet.cyberware.map((piece) => cpExplain(piece.name)).join(' · ') || 'Nenhum'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Itens</dt>
            <dd className="text-fg">
              {[...sheet.inventory, ...sheet.vehicles.map(({ name }) => ({ name, quantity: 1 }))]
                .map(
                  (item) =>
                    `${item.quantity > 1 ? `${item.quantity}× ` : ''}${cpExplain(item.name)}`,
                )
                .join(' · ') || 'Nenhum'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Moradia e estilo de vida</dt>
            <dd className="text-fg">
              {cpExplain(sheet.housing)} · {cpExplain(sheet.lifestyle)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Programas</dt>
            <dd className="text-fg">
              {sheet.netrunning.programs.map((program) => cpExplain(program.name)).join(' · ') ||
                'Nenhum'}
            </dd>
          </div>
          {sheet.lifepath.length ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-fg-muted">História (Lifepath)</dt>
              <dd className="text-fg">
                {sheet.lifepath.map((item) => cpExplain(item.text.split(' · ')[0])).join(' · ')}
              </dd>
            </div>
          ) : null}
        </dl>
        <h3 className="text-base">Números do personagem e de onde vêm</h3>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ...statOutcomes(derived.stats),
            {
              label: 'Proteção (SP)',
              value: `corpo ${derived.sp.body} · cabeça ${derived.sp.head}`,
              formula: 'da armadura de cada local; o dano acima do SP passa',
            },
            {
              label: 'Iniciativa',
              value: `1d10 + ${derived.initiative}`,
              formula: `Reflexos ${derived.stats.ref}${derived.initiative !== derived.stats.ref ? ` + ${derived.initiative - derived.stats.ref} da habilidade e implantes` : ''}`,
            },
            {
              label: 'Dinheiro',
              value: eb(sheet.money),
              formula:
                budget.fashion > 0
                  ? `${eb(budget.total)} − ${eb(budget.spent)} gastos; a verba de moda não usada (${eb(fashionLeft)}) se perde`
                  : `${eb(budget.total)} − ${eb(budget.spent)} gastos`,
            },
          ].map((item) => (
            <div key={item.label} className="rounded-md bg-sunken p-2">
              <dt className="text-xs text-fg-muted">{item.label}</dt>
              <dd className="text-fg">{item.value}</dd>
              <dd className="text-xs text-fg-muted">{item.formula}</dd>
            </div>
          ))}
          <div className="rounded-md bg-sunken p-2">
            <dt className="text-xs text-fg-muted">Humanidade</dt>
            <dd className="text-fg">{humanitySign(sheet).text}</dd>
            <dd className="text-xs text-fg-muted">Você sente, não mede: o mestre sabe o número.</dd>
          </div>
        </dl>
        {gearAlerts}
      </section>
    ) : null;
  const reviewStep = (
    <div className="flex flex-col gap-5">
      {summary}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <h3 className="text-base sm:col-span-2">Quem é o personagem</h3>
        <TextField
          id={`${id}-name`}
          label="Nome ou apelido"
          required
          value={name}
          maxLength={80}
          placeholder="Ex.: Vex, Raposa, Dona Kim"
          hint="Na rua quase todo mundo usa um apelido."
          onChange={(event) => setDraft((existing) => ({ ...existing, name: event.target.value }))}
        />
        <TextField
          id={`${id}-age`}
          label="Idade"
          value={creation.identity.age}
          maxLength={40}
          placeholder="Ex.: 24"
          hint="Sugestão: entre 18 e 35, a idade comum de quem vive no limite. Qualquer idade serve."
          onChange={(event) => setIdentity({ age: event.target.value })}
        />
        <div className="flex flex-col gap-1">
          <TextareaField
            id={`${id}-appearance`}
            label="Aparência (opcional, vai para o prompt da foto)"
            value={creation.identity.appearance}
            maxLength={8000}
            placeholder="Ex.: alta, cabelo raspado dos lados, jaqueta de couro com luzes"
            onChange={(event) => setIdentity({ appearance: event.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <TextareaField
            id={`${id}-personality`}
            label="Personalidade"
            value={creation.identity.personality}
            maxLength={8000}
            placeholder="Ex.: desconfiada, leal aos amigos, odeia corporações"
            onChange={(event) => setIdentity({ personality: event.target.value })}
          />
          {personalityText ? (
            <Button
              size="sm"
              variant="ghost"
              className="self-start"
              onClick={() => setIdentity({ personality: personalityText })}
            >
              Usar o que o Lifepath escolheu
            </Button>
          ) : null}
        </div>
        <TextareaField
          id={`${id}-backstory`}
          label="História"
          fieldClassName="sm:col-span-2"
          value={creation.identity.backstory}
          maxLength={20000}
          placeholder="Ex.: cresceu num prédio de contêineres; deve um favor a um Fixer de Kabuki…"
          hint="Livre: junte o Lifepath numa história ou invente a sua."
          onChange={(event) => setIdentity({ backstory: event.target.value })}
        />
      </section>
      {sheet ? <ImagePromptCard prompt={cyberpunkImagePrompt(sheet, name)} /> : null}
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
      {confirmDialog}
      <header className="cp-grid rounded-md border border-line p-5">
        <p className="eyebrow">
          {npc ? 'Novo NPC ou Inimigo de ficha completa' : 'Novo edgerunner (mercenário de rua)'}
        </p>
        <h2 className="mt-1 text-2xl">Night City espera</h2>
        <p className="mt-1 text-sm text-fg-muted">
          Sete passos, todos explicados. Modelos, itens e preços vêm do seu livro importado.
        </p>
      </header>
      {npc ? (
        <Alert tone="info" title="NPC do mestre não segue os limites de personagem inicial">
          <p>
            Personagem de jogador começa com pontos contados, STAT até 8, perícia até 6 e posto 4. O
            seu NPC não: STAT até {CP_NPC_LIMITS.statMax}, perícia e posto até{' '}
            {CP_NPC_LIMITS.rankMax}, compras sem gastar dinheiro e história opcional. Assim dá para
            criar direto um chefão como o Adam Smasher.
          </p>
          <p className="mt-1">
            Só o nome, o papel e os STATs são obrigatórios. A ficha fica escondida dos jogadores, na
            Biblioteca da campanha.
          </p>
        </Alert>
      ) : null}
      {restored ? (
        <Alert
          tone="info"
          action={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDraft({ name: '', creation: blank() });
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
