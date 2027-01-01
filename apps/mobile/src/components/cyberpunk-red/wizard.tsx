import { createCharacter } from '@codexveil/database';
import { rollDiceLocally } from '@codexveil/domain';
import {
  CP_CHROME_WARNING,
  CP_LOCAL_PLACES,
  CP_SHOP_SECTIONS,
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
  CP_MEDTECH_OPTIONS,
  CP_METHODS,
  CP_NO_LEVEL,
  CP_MONEY_HELP,
  CP_RECOMMENDED_METHOD,
  CP_RESET_NOTICE,
  CP_SKILLS,
  CP_SKILL_HELP_INTRO,
  CP_SKILL_POINTS_HELP,
  CP_SOLO_OPTIONS,
  CP_STATS,
  CP_STAT_SCALE,
  CP_TECH_OPTIONS,
  CP_TEMPLATE_HELP,
  abilityBudget,
  buildCyberpunkSheet,
  cyberpunkImagePrompt,
  chooseBasis,
  computeCyberpunkDerived,
  cpCultures,
  cultureLanguages,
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
  creationBudget,
  creationIssues,
  creationStats,
  cyberpunkDefaultResources,
  cyberpunkNewSheetIssues,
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
  parseCyberpunkSheet,
  bookWeapon,
  cpCreationHint,
  cpExplain,
  cpPurchasePreview,
  purchaseDetail,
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
  type CpRole,
  type CyberpunkCampaignRules,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  CreationAnswersCard,
  answersComplete,
  answersFor,
} from '@/components/characters/creation-answers';
import { OptionCard } from '@/components/creation/choice-fields';
import { ImagePromptCard } from '@/components/creation/image-prompt-card';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/controls';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { MyBooksButton } from '@/components/ui/my-books-link';
import { Notice } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import { CyberpunkCatalog } from './catalog';
import { CpGlossary } from './glossary';
import { useCreationPurchaseDialog } from './purchase';
import { WeaponPicture } from './weapon-picture';
import { Box, NeonCard, Row, Stepper, eb } from './ui';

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
const roll = (sides: number) => rollDiceLocally(`1d${sides}`)?.total ?? 1;

/** "X de Y usados · faltam Z" em todas as etapas com pontos (igual ao site). */
function Counter({ spent, total }: { spent: number; total: number }) {
  const left = total - spent;
  return (
    <Badge
      label={`${spent} de ${total} pontos · ${
        left === 0 ? 'tudo distribuído' : left > 0 ? `faltam ${left}` : `passou ${-left}`
      }`}
      tone={left === 0 ? 'success' : left < 0 ? 'danger' : 'warning'}
    />
  );
}

/** Uma linha de explicação com rótulo e conta. */
function Outcome({ label, value, formula }: { label: string; value: string; formula: string }) {
  return (
    <Box>
      <AppText variant="small">{label}</AppText>
      <AppText style={{ fontFamily: fonts.sansSemiBold }}>{value}</AppText>
      <AppText variant="small">{formula}</AppText>
    </Box>
  );
}

/** Criação do Cyberpunk RED no app: os mesmos três métodos e textos do site. */
export function CyberpunkMobileWizard({
  campaign,
  book,
}: {
  campaign: CampaignInfo | null;
  book: CpBook;
}) {
  if (!isCpBookReady(book))
    return (
      <View
        style={{ flex: 1, backgroundColor: colors.canvas, padding: spacing[4], gap: spacing[3] }}
      >
        <Notice
          tone="warning"
          title="Sem o livro do Cyberpunk RED"
          message={
            campaign
              ? 'O mestre ainda não liberou o livro do Cyberpunk RED nesta campanha.'
              : 'Importe o livro do Cyberpunk RED em Meus livros (no site) para criar um personagem.'
          }
        />
        {campaign ? null : <MyBooksButton />}
      </View>
    );
  return <WizardSteps campaign={campaign} book={book} />;
}

function WizardSteps({ campaign, book }: { campaign: CampaignInfo | null; book: CpBook }) {
  const toast = useToast();
  const confirm = useConfirm();
  const scroll = useRef<ScrollView>(null);
  const rules = campaign?.rules ?? { methods: [...CP_METHODS], statPoints: 62 };
  const questions = campaign?.questions ?? [];
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [creation, setCreation] = useState<CpCreation>(() =>
    createCpCreation(
      rules.methods.includes(CP_RECOMMENDED_METHOD)
        ? CP_RECOMMENDED_METHOD
        : (rules.methods[0] ?? 'rato'),
    ),
  );
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [extraSkill, setExtraSkill] = useState('');
  const [busy, setBusy] = useState(false);
  const { confirmPurchase, purchaseDialog } = useCreationPurchaseDialog();
  const patch = (values: Partial<CpCreation>) =>
    setCreation((current) => ({ ...current, ...values }));
  const goTo = (next: number) => {
    setStep(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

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
  const lifepathText = (pattern: RegExp) => {
    const table = tables.find((item) => pattern.test(item.key));
    return table ? lifepathAnswer(creation, table) : '';
  };

  const submit = async () => {
    if (!sheet || busy) return;
    setBusy(true);
    try {
      const checked = parseCyberpunkSheet(sheet);
      const problem = cyberpunkNewSheetIssues(checked, rules)[0];
      if (problem) {
        toast({ tone: 'warning', title: 'Ainda há pendências', description: problem });
        return;
      }
      const id = await createCharacter(getSupabase(), {
        name: name.trim(),
        systemId: 'cyberpunk-red',
        campaignId: campaign?.id ?? null,
        sheet: checked,
        resources: cyberpunkDefaultResources(checked),
        ...(campaign ? { answers: answersFor(questions, answers) } : {}),
      });
      toast({ tone: 'success', title: 'Edgerunner criado' });
      router.replace(`/personagem/${id}`);
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'Não foi possível criar',
        description: failureMessage(error),
      });
    } finally {
      setBusy(false);
    }
  };

  /** Troca método ou papel, confirmando quando já há escolhas que se perdem. */
  const rebase = async (basis: { method?: CpMethod; role?: CpRole }) => {
    const started =
      creation.role !== null &&
      (creation.cart.length > 0 ||
        creation.rows.some((row) => row >= 0) ||
        skillPointsSpent(creation.skills) > skillPointsSpent(createCpCreation().skills));
    if (
      started &&
      !(await confirm({
        title: 'Recomeçar as etapas seguintes?',
        message: CP_RESET_NOTICE,
        confirmLabel: 'Trocar',
        tone: 'danger',
      }))
    )
      return;
    setCreation(chooseBasis(creation, book, basis));
  };

  // --- 1. Método e papel ----------------------------------------------------------------------------
  const basisStep = (
    <>
      <CpGlossary
        title="Primeira vez? Comece por aqui"
        open={!creation.role}
        terms={['edgerunner', 'nightCity', 'papel', 'stat', 'dice', 'cyberware', 'eurodollar']}
      />
      <NeonCard title="Método de criação" description="Quanto do personagem você monta à mão.">
        {CP_METHODS.filter((method) => rules.methods.includes(method)).map((method) => (
          <OptionCard
            key={method}
            selected={creation.method === method}
            title={`${cpExplain(cpMethodLabels[method].name)}${method === CP_RECOMMENDED_METHOD ? ' · recomendado para iniciantes' : ''}`}
            description={cpExplain(
              `${cpMethodHelp[method].forWho} ${cpMethodLabels[method].summary}`,
            )}
            note={cpExplain(`${cpMethodHelp[method].freedom} ${cpMethodHelp[method].money}`)}
            onPress={() => void rebase({ method })}
          />
        ))}
      </NeonCard>
      <NeonCard title="Papel" description="A profissão do personagem na equipe.">
        {book.roles.map((item) => {
          const key = item.key as keyof typeof cpRoleLabels;
          const label = cpRoleLabels[key];
          return label ? (
            <OptionCard
              key={key}
              selected={creation.role === key}
              title={cpExplain(label.name)}
              description={cpExplain(cpRoleHelp[key].summary)}
              {...(creation.role === key ? { note: cpExplain(cpRoleHelp[key].ability) } : {})}
              onPress={() => void rebase({ role: key })}
            />
          ) : null;
        })}
        <AppText variant="small">{CP_RESET_NOTICE}</AppText>
      </NeonCard>
    </>
  );

  // --- 2. STATs -------------------------------------------------------------------------------------
  const setRow = (column: number, row: number) =>
    patch({
      rows: creation.rows.map((value, index) =>
        creation.method === 'rato' || index === column ? row : value,
      ),
    });
  const rowOptions = (column: number) =>
    (role?.data.stats ?? []).map((row, index) => ({
      value: String(index),
      label:
        creation.method === 'rato'
          ? `Linha ${index + 1} → ${row.join(' · ')}`
          : `Linha ${index + 1} → ${row[column]}`,
    }));
  const outcomes = CP_STATS.every((key) => stats[key] > 0) ? (
    <NeonCard title="O que esses STATs geram">
      {statOutcomes(stats).map((item) => (
        <Outcome key={item.label} {...item} />
      ))}
      <Outcome
        label="Humanidade"
        value="Ligada à sua Empatia"
        formula="Começa cheia; implantes e traumas a corroem. Você sente, não mede."
      />
    </NeonCard>
  ) : null;
  const statHint = (stat: (typeof CP_STATS)[number]) => (
    <AppText variant="small">{cpStatLabels[stat].hint}</AppText>
  );
  const statsIntro = `STATs são os 10 atributos do personagem: o que ele faz bem por natureza. Escala: ${CP_STAT_SCALE}`;
  const statsStep =
    creation.method === 'completo' ? (
      <>
        <NeonCard
          title="Atributos (STATs)"
          description={`${statsIntro} Reparta ${rules.statPoints} pontos, cada um de 2 a 8. Pontos não são dinheiro: é só a soma dos valores.`}
        >
          <Counter spent={statPointsSpent(creation.stats)} total={rules.statPoints} />
          {creation.role && rules.statPoints === 62 ? (
            <Button
              compact
              variant="secondary"
              label={`Usar a sugestão para ${cpExplain(cpRoleLabels[creation.role].name)}`}
              onPress={() => patch({ stats: suggestedStats(creation.role!) })}
            />
          ) : null}
          {CP_STATS.map((stat) => (
            <View key={stat} style={{ gap: 2 }}>
              <Stepper
                label={`${cpStatLabels[stat].name} (${cpStatLabels[stat].short})`}
                value={creation.stats[stat]}
                min={CP_CREATION.statMin}
                max={
                  statPointsSpent(creation.stats) < rules.statPoints
                    ? CP_CREATION.statMax
                    : creation.stats[stat]
                }
                onChange={(value) => patch({ stats: { ...creation.stats, [stat]: value } })}
              />
              {statHint(stat)}
            </View>
          ))}
        </NeonCard>
        {outcomes}
      </>
    ) : creation.method === 'rato' ? (
      <>
        <NeonCard
          title="Modelo do papel"
          description={`${statsIntro} ${CP_TEMPLATE_HELP} No Rato de Rua, uma linha só dá todos os STATs de uma vez.`}
        >
          <Button
            label="Sortear (1d10)"
            variant="secondary"
            onPress={() => setRow(0, roll(10) - 1)}
          />
          <PickerField
            label="Linha do modelo"
            options={rowOptions(0)}
            value={String(creation.rows[0])}
            onChange={(value) => setRow(0, Number(value))}
          />
          {CP_STATS.map((stat) => (
            <Box key={stat}>
              <Row style={{ justifyContent: 'space-between' }}>
                <AppText style={{ flex: 1 }}>
                  {cpStatLabels[stat].name} ({cpStatLabels[stat].short})
                </AppText>
                <AppText style={{ fontFamily: fonts.sansSemiBold }}>{stats[stat] || '—'}</AppText>
              </Row>
              {statHint(stat)}
            </Box>
          ))}
        </NeonCard>
        {outcomes}
      </>
    ) : (
      <>
        <NeonCard
          title="Atributos (STATs)"
          description={`${statsIntro} ${CP_TEMPLATE_HELP} Aqui cada STAT tem o seu sorteio.`}
        >
          <Button
            label="Sortear todos"
            variant="secondary"
            onPress={() => patch({ rows: CP_STATS.map(() => roll(10) - 1) })}
          />
          {CP_STATS.map((stat, column) => (
            <View key={stat} style={{ gap: 2 }}>
              <PickerField
                label={`${cpStatLabels[stat].name} (${cpStatLabels[stat].short}): ${stats[stat] || '—'}`}
                options={rowOptions(column)}
                value={String(creation.rows[column])}
                onChange={(value) => setRow(column, Number(value))}
              />
              {statHint(stat)}
            </View>
          ))}
        </NeonCard>
        {outcomes}
      </>
    );

  // --- 3. Perícias ----------------------------------------------------------------------------------
  const spentSkills = skillPointsSpent(creation.skills);
  const setSkill = (index: number, values: Partial<CpCreation['skills'][number]>) =>
    patch({
      skills: creation.skills.map((item, position) =>
        position === index ? { ...item, ...values } : item,
      ),
    });
  const pickOrigin = (region: string) => {
    const lifepath = { ...creation.lifepath };
    const index = cultureTable?.data.options.findIndex(
      (option) => splitCulture(option.text).region === region,
    );
    if (cultureTable && index !== undefined && index >= 0) lifepath[cultureTable.key] = index;
    const keep = cultureLanguages(cultures, region).includes(creation.language);
    patch({ origin: region, lifepath, language: keep ? creation.language : '' });
  };
  const extra = findCpSkill(extraSkill);
  const skillsStep = (
    <>
      <NeonCard title="Origem" description={CP_SKILL_HELP_INTRO}>
        <PickerField
          label="Origem cultural *"
          placeholder="Escolha uma região"
          options={cultures.map((item) => ({ value: item.region, label: item.region }))}
          value={creation.origin}
          onChange={pickOrigin}
        />
        <AppText variant="small">
          De que parte do mundo vem você ou a sua família. Define os idiomas que você pode escolher.
        </AppText>
        {originLanguages.length ? (
          <PickerField
            label="Idioma da sua origem *"
            placeholder="Escolha um idioma"
            options={originLanguages.map((language) => ({ value: language, label: language }))}
            value={creation.language}
            onChange={(language) => patch({ language })}
          />
        ) : null}
        <AppText variant="small">
          {originLanguages.length
            ? CP_LANGUAGE_HELP
            : 'Idioma da sua origem *: escolha a origem primeiro, os idiomas vêm dela.'}
        </AppText>
        <AppText variant="small">{CP_HOME_HELP}</AppText>
      </NeonCard>
      <NeonCard
        title="Perícias"
        description={
          creation.method === 'rato'
            ? 'No Rato de Rua as perícias vêm prontas do modelo do papel; preencha só as especialidades pedidas.'
            : CP_SKILL_POINTS_HELP
        }
      >
        {creation.method !== 'rato' ? (
          <Counter spent={spentSkills} total={CP_CREATION.skillPoints} />
        ) : null}
        {creation.skills.map((item, index) => {
          const definition = findCpSkill(item.skill);
          if (!definition) return null;
          const first = creation.skills.findIndex((other) => other.skill === item.skill) === index;
          const fixed = creation.method === 'edgerunner' || (definition.basic && first);
          const statValue = stats[definition.stat] || 0;
          const label = `${fixed ? '🔒 ' : ''}${cpExplain(definition.label)}${definition.double ? ' (×2: custa o dobro)' : ''}`;
          return (
            <Box key={`${item.skill}-${index}`}>
              {creation.method === 'rato' ? (
                <Row style={{ justifyContent: 'space-between' }}>
                  <AppText style={{ flex: 1, fontSize: 14 }}>{label}</AppText>
                  <Badge label={`Nível ${item.level}`} tone="parchment" />
                </Row>
              ) : (
                <Stepper
                  label={label}
                  value={item.level}
                  min={fixed ? CP_CREATION.skillMin : 0}
                  max={
                    spentSkills + (definition.double ? 2 : 1) <= CP_CREATION.skillPoints
                      ? CP_CREATION.skillMax
                      : item.level
                  }
                  onChange={(level) => setSkill(index, { level })}
                />
              )}
              <AppText variant="small">{cpExplain(cpSkillHelp[item.skill])}</AppText>
              <AppText variant="small">
                Rola 1d10 + {cpStatLabels[definition.stat].name} {statValue} + nível {item.level} ={' '}
                1d10 + {statValue + item.level}
              </AppText>
              {item.skill === 'language' || item.skill === 'local-expert' ? (
                <PickerField
                  label={item.skill === 'language' ? 'Qual idioma' : 'Qual lugar'}
                  placeholder={item.skill === 'language' ? 'Escolha o idioma' : 'Escolha o lugar'}
                  options={[
                    ...(item.specialty &&
                    !(
                      item.skill === 'language'
                        ? cpAllLanguages(cultures)
                        : (CP_LOCAL_PLACES as readonly string[])
                    ).includes(item.specialty)
                      ? [item.specialty]
                      : []),
                    ...(item.skill === 'language' ? cpAllLanguages(cultures) : CP_LOCAL_PLACES),
                  ].map((value) => ({ value, label: value }))}
                  value={item.specialty}
                  onChange={(specialty) => setSkill(index, { specialty })}
                />
              ) : definition.specialty ? (
                <Field
                  label={
                    item.skill === 'language'
                      ? 'Qual idioma'
                      : `Especialidade de ${definition.label}`
                  }
                  value={item.specialty}
                  maxLength={80}
                  onChangeText={(specialty) => setSkill(index, { specialty })}
                />
              ) : null}
              {creation.method === 'completo' && !fixed ? (
                <Button
                  compact
                  variant="ghost"
                  label="Tirar"
                  accessibilityLabel={`Tirar ${definition.label}`}
                  onPress={() =>
                    patch({ skills: creation.skills.filter((_, position) => position !== index) })
                  }
                />
              ) : null}
            </Box>
          );
        })}
        {fixedNote(creation.method)}
        {creation.method === 'completo' ? (
          <>
            <PickerField
              label="Adicionar outra perícia"
              value={extraSkill}
              options={CP_SKILLS.filter(
                (item) => item.specialty || !creation.skills.some((own) => own.skill === item.key),
              ).map((item) => ({
                value: item.key,
                label: `${cpExplain(item.label)} (${cpStatLabels[item.stat].name})${item.double ? ' ×2' : ''}`,
                description: `${cpSkillGroupLabels[item.group]}: ${cpExplain(cpSkillHelp[item.key])}`,
              }))}
              onChange={setExtraSkill}
            />
            {extra ? (
              <AppText variant="small">
                {cpExplain(cpSkillHelp[extra.key])} Usa {cpStatLabels[extra.stat].name}
                {extra.double ? '; custa 2 pontos por nível' : ''}.
              </AppText>
            ) : null}
            <Button
              compact
              variant="secondary"
              label="Adicionar perícia"
              disabled={!extraSkill}
              onPress={() => {
                patch({
                  skills: [...creation.skills, { skill: extraSkill, level: 1, specialty: '' }],
                });
                setExtraSkill('');
              }}
            />
          </>
        ) : null}
      </NeonCard>
    </>
  );

  // --- 4. Habilidade do papel -----------------------------------------------------------------------
  const rank = CP_CREATION.roleRank;
  const ability = abilityBudget(creation.role, creation.abilities, rank);
  const setPoints = (field: 'solo' | 'tech' | 'medtech', key: string, value: number) =>
    patch({
      abilities: {
        ...creation.abilities,
        [field]: { ...(creation.abilities[field] as Record<string, number>), [key]: value },
      },
    });
  const roleNotes = creation.roleNotes ?? {};
  const roleStep = creation.role ? (
    <>
      <NeonCard
        title={`${cpExplain(cpRoleLabels[creation.role].ability)}, posto ${rank}`}
        description={`Todo papel tem uma habilidade só dele. O posto é a força dela: você começa no ${rank} e sobe com Pontos de Melhoria.`}
      >
        <AppText variant="small">{CP_NO_LEVEL}</AppText>
        <AppText>{cpExplain(cpRoleHelp[creation.role].ability)}</AppText>
        {creation.role === 'solo' ? (
          <>
            <CpGlossary terms={['round', 'action', 'initiative', 'fumble']} />
            <AppText variant="small">
              Escolha graus nas opções. Cada opção diz quanto custa cada grau; a soma não pode
              passar de {rank} pontos.
            </AppText>
            {ability ? <Counter spent={ability.spent} total={ability.total} /> : null}
            {CP_SOLO_OPTIONS.map((option) => {
              const level = soloLevel(option, creation.abilities.solo[option]);
              const nextCost = soloLevelCost(option, level + 1) - soloLevelCost(option, level);
              return (
                <Box key={option}>
                  <Stepper
                    label={`${cpSoloLabels[option].name}: grau`}
                    value={level}
                    max={(ability?.left ?? 0) >= nextCost ? soloMaxLevel(option) : level}
                    onChange={(value) => setPoints('solo', option, soloLevelCost(option, value))}
                  />
                  <AppText variant="small">{cpSoloHelp[option]}</AppText>
                </Box>
              );
            })}
          </>
        ) : creation.role === 'tech' || creation.role === 'medtech' ? (
          <>
            {ability ? <Counter spent={ability.spent} total={ability.total} /> : null}
            {(creation.role === 'tech' ? CP_TECH_OPTIONS : CP_MEDTECH_OPTIONS).map((key) => {
              const field = creation.role as 'tech' | 'medtech';
              const value = (creation.abilities[field] as Record<string, number>)[key] ?? 0;
              return (
                <Box key={key}>
                  <Stepper
                    label={cpExplain(cpSpecialtyLabels[key])}
                    value={value}
                    max={(ability?.left ?? 0) > 0 ? (field === 'tech' ? rank : 5) : value}
                    onChange={(next) => setPoints(field, key, next)}
                  />
                  <AppText variant="small">{cpExplain(cpSpecialtyHelp[key])}</AppText>
                </Box>
              );
            })}
          </>
        ) : (
          <AppText variant="small">
            Esta habilidade não tem pontos para repartir: ela fica mais forte sozinha quando o posto
            sobe. Nada a fazer aqui além de anotar o que for útil para a mesa.
          </AppText>
        )}
      </NeonCard>
      {cpRoleHelp[creation.role].notes.length ? (
        <NeonCard title="Anote para a mesa (opcional)">
          {cpRoleHelp[creation.role].notes.map((field) => (
            <Field
              key={field.key}
              label={cpExplain(field.label)}
              placeholder={cpExplain(field.placeholder)}
              maxLength={300}
              value={roleNotes[field.key] ?? ''}
              onChangeText={(value) => patch({ roleNotes: { ...roleNotes, [field.key]: value } })}
            />
          ))}
        </NeonCard>
      ) : null}
      {/* O texto completo da habilidade vem do livro importado (nada dele fica no código). */}
      {role?.data.ability ? <BookAbility body={cpExplain(role.data.ability)} /> : null}
    </>
  ) : null;

  // --- 5. Equipamento -------------------------------------------------------------------------------
  const fashionLeft = budget.fashion - budget.fashionSpent;
  const hasChrome =
    creation.cart.some((line) => line.kind === 'cp_cyberware') ||
    (sheet?.cyberware.length ?? 0) > 0;
  const noAmmo =
    sheet !== null &&
    sheet.weapons.some((weapon) => weapon.magazine > 0) &&
    !sheet.inventory.some((item) => item.type === 'ammo');
  const gearAlerts = sheet ? (
    <>
      {derived && derived.sp.head === 0 ? (
        <Notice
          tone="warning"
          title="Cabeça sem proteção"
          message="Armadura de corpo e de cabeça são duas peças. Sem nada na cabeça, um tiro mirado entra inteiro (e dobra). Compre uma peça e escolha o local Cabeça."
        />
      ) : null}
      {noAmmo ? (
        <Notice
          tone="warning"
          title="Arma sem munição"
          message="As armas vêm descarregadas. Compre munição do calibre delas (grupo Munição)."
        />
      ) : null}
      {budget.left > 0 ? (
        <Notice
          title={`Você ainda tem ${eb(budget.left)}`}
          message="O que sobrar fica com o personagem como dinheiro. Dá para comprar mais agora ou guardar."
        />
      ) : null}
      {fashionLeft > 0 ? (
        <Notice
          title={`Sobram ${eb(fashionLeft)} da verba de moda`}
          message={cpExplain(
            'Essa verba só compra roupas e Fashionware. O que sobrar se perde ao criar.',
          )}
        />
      ) : null}
    </>
  ) : null;
  const addToCart = async (
    line: CpCreation['cart'][number],
    itemName: string,
    check: CpChromeCheck | null,
  ) => {
    if (!sheet || check?.blocked) return;
    const chrome = line.kind === 'cp_cyberware' ? chromeConfirmCopy(itemName, check) : null;
    const preview = cpPurchasePreview(book, sheet, line, check);
    const ok = await confirmPurchase({
      title: cpExplain(chrome?.title ?? `Adicionar ${itemName} à compra?`),
      message: `${preview.message}\n\nCusta ${eb(lineCost(book, line))}.`,
      weapon: bookWeapon(book, line),
      confirmLabel: chrome?.confirmLabel ?? 'Adicionar',
    });
    if (!ok) return;
    setCreation((current) => {
      const same = current.cart.findIndex(
        (own) => own.kind === line.kind && own.key === line.key && own.detail === line.detail,
      );
      return {
        ...current,
        cart:
          same < 0
            ? [...current.cart, line]
            : current.cart.map((own, index) =>
                index === same ? { ...own, quantity: own.quantity + 1 } : own,
              ),
      };
    });
    toast({ tone: 'success', title: `${itemName} na compra` });
  };
  const repeatedPrograms = sheet ? repeatedProgramsText(sheet) : '';
  const gearStep = (
    <>
      <NeonCard
        title="Equipamento"
        description={cpExplain(`${CP_MONEY_HELP(creation.method)} ${CP_DAMAGE_HELP}`)}
      >
        {sheet ? (
          <AppText variant="small">
            Moradia: {cpExplain(sheet.housing)}. Estilo de vida: {cpExplain(sheet.lifestyle)}.
          </AppText>
        ) : null}
        <AppText variant="small">
          O essencial para começar:{'\n'}
          {CP_ESSENTIALS.map((item) => `• ${item}`).join('\n')}
        </AppText>
        <CpGlossary terms={['sp', 'head', 'cyberware', 'humanity']} />
      </NeonCard>
      {creation.method !== 'completo' && role
        ? (['weapons', 'gear', 'cyberware'] as const).map((field) =>
            role.data[field].length ? (
              <NeonCard
                key={field}
                title={
                  field === 'weapons'
                    ? 'Armas e armadura do pacote'
                    : field === 'gear'
                      ? 'Equipamento do pacote'
                      : 'Implantes do pacote'
                }
              >
                {role.data[field].map((options, index) => {
                  const text = (item: (typeof options)[number]) =>
                    `${item.quantity > 1 ? `${item.quantity} × ` : ''}${cpExplain(item.name)}${
                      item.slot === 'head' ? ' (cabeça)' : item.slot === 'body' ? ' (corpo)' : ''
                    }`;
                  const selected = options[creation.picks[field][index] ?? 0] ?? options[0];
                  const weapon = bookWeapon(book, selected);
                  return (
                    <Box key={index}>
                      {weapon ? <WeaponPicture weapon={weapon} /> : null}
                      {options.length === 1 ? (
                        <AppText>{text(options[0]!)}</AppText>
                      ) : (
                        <PickerField
                          label="Escolha um"
                          options={options.map((item, position) => ({
                            value: String(position),
                            label: text(item),
                          }))}
                          value={String(creation.picks[field][index] ?? 0)}
                          onChange={(value) => {
                            const picks = [...creation.picks[field]];
                            picks[index] = Number(value);
                            for (let at = 0; at < index; at += 1) picks[at] ??= 0;
                            patch({ picks: { ...creation.picks, [field]: picks } });
                          }}
                        />
                      )}
                    </Box>
                  );
                })}
                {field === 'gear' && repeatedPrograms ? (
                  <AppText variant="small">{cpExplain(repeatedPrograms)}</AppText>
                ) : null}
              </NeonCard>
            ) : null,
          )
        : null}
      {hasChrome && sheet ? (
        <Notice
          tone={humanitySign(sheet).tone === 'calm' ? 'info' : 'warning'}
          title="Como você se sente"
          message={`${humanitySign(sheet).text} ${CP_CHROME_WARNING}`}
        />
      ) : null}
      <NeonCard title="Compras">
        <Row>
          <Badge
            label={`Dinheiro: ${eb(budget.left)} de ${eb(budget.total)} livres`}
            tone={budget.left < 0 ? 'danger' : 'parchment'}
          />
          {budget.fashion ? (
            <Badge label={`Moda: ${eb(fashionLeft)} de ${eb(budget.fashion)}`} />
          ) : null}
        </Row>
        {creation.cart.map((line, index) => {
          const title = findOffer(book, line)?.name ?? line.key;
          const detail = purchaseDetail(book, line)?.options.find(
            (option) => option.value === line.detail,
          )?.label;
          return (
            <Box key={`${line.kind}:${line.key}:${line.detail ?? ''}`}>
              <WeaponPicture weapon={bookWeapon(book, line)} />
              <Stepper
                label={`${cpExplain(title)}${detail ? ` · ${cpExplain(detail)}` : ''} (${eb(lineCost(book, line))})`}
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
                compact
                variant="ghost"
                label="Tirar da compra"
                accessibilityLabel={`Tirar ${title} da compra`}
                onPress={() =>
                  patch({ cart: creation.cart.filter((_, position) => position !== index) })
                }
              />
            </Box>
          );
        })}
        {gearAlerts}
        <CyberpunkCatalog
          book={book}
          skip={NOT_AT_CREATION}
          limit={Math.max(0, budget.left)}
          fashionLimit={fashionLeft}
          sheet={sheet}
          sections={CP_SHOP_SECTIONS}
          onAdd={(line, item, check) => void addToCart(line, item.name, check)}
        />
      </NeonCard>
    </>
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
    <>
      <NeonCard title="História (Lifepath)" description={CP_LIFEPATH_INTRO}>
        <AppText variant="small">
          {CP_LIFEPATH_ROLL_WARNING} Escreva com as suas palavras; &quot;Sortear uma ideia&quot;
          traz uma do livro, que você pode editar. As marcadas com * são obrigatórias; família e
          amigos são opcionais. A origem cultural é uma lista: ela define os idiomas que você fala.
        </AppText>
        <Row>
          <Button
            label="Rolar o que falta"
            variant="secondary"
            compact
            // A origem escolhida vale para a pergunta da origem cultural (regra no pacote).
            onPress={() => setCreation(rollLifepath(creation, book, roll))}
          />
          <Button
            label="Limpar tudo"
            variant="ghost"
            compact
            disabled={!Object.keys(creation.lifepath).length}
            onPress={() => patch({ lifepath: {}, lifepathText: {} })}
          />
        </Row>
      </NeonCard>
      {lifepathGroups(tables, creation.role ? cpRoleLabels[creation.role].name : '').map(
        (group) => (
          <NeonCard
            key={group.title}
            title={cpExplain(group.title)}
            {...(group.hint ? { description: cpExplain(group.hint) } : {})}
          >
            {group.tables.map((table) => {
              const chosen = table.data.options[creation.lifepath[table.key] ?? -1]?.text;
              const optional = isOptionalLifepathTable(table.key);
              if (!isCultureTable(table.key))
                return (
                  <Box key={table.key}>
                    <Field
                      label={`${cpExplain(lifepathLabel(table))}${optional ? ' (opcional)' : ' *'}`}
                      hint={cpCreationHint(lifepathAnswer(creation, table))}
                      multiline
                      maxLength={1000}
                      placeholder="Escreva ou sorteie uma ideia."
                      value={lifepathAnswer(creation, table)}
                      onChangeText={(text) => writeLife(table.key, text)}
                    />
                    <Button
                      compact
                      variant="ghost"
                      label="Sortear uma ideia"
                      accessibilityLabel={`Sortear uma ideia do livro para ${lifepathLabel(table)}`}
                      onPress={() => rollOne(table.key)}
                    />
                  </Box>
                );
              return (
                <Box key={table.key}>
                  <PickerField
                    label={`${lifepathLabel(table)} *`}
                    placeholder="Escolha ou sorteie"
                    options={table.data.options.map((option, index) => ({
                      value: String(index),
                      label: cpExplain(option.text),
                    }))}
                    value={String(creation.lifepath[table.key] ?? -1)}
                    onChange={(value) => setLife(table.key, Number(value))}
                  />
                  {chosen ? <AppText variant="small">{cpExplain(chosen)}</AppText> : null}
                  <Button
                    compact
                    variant="ghost"
                    label="Sortear esta"
                    accessibilityLabel={`Sortear ${lifepathLabel(table)}`}
                    onPress={() => rollOne(table.key)}
                  />
                </Box>
              );
            })}
          </NeonCard>
        ),
      )}
    </>
  );

  // --- 7. Revisão -----------------------------------------------------------------------------------
  const setIdentity = (values: Partial<CpCreation['identity']>) =>
    patch({ identity: { ...creation.identity, ...values } });
  const personalityText = [lifepathText(/personalidade/), lifepathText(/sente-em-relacao/)]
    .filter(Boolean)
    .join(' ');
  const summary =
    sheet && derived && creation.role ? (
      <>
        <NeonCard title="Resumo das escolhas">
          <Outcome
            label="Papel e método"
            value={`${cpExplain(cpRoleLabels[creation.role].name)}, posto ${rank}`}
            formula={cpExplain(cpMethodLabels[creation.method].name)}
          />
          <Outcome
            label="STATs"
            value={CP_STATS.map((key) => `${cpStatLabels[key].short} ${sheet.stats[key]}`).join(
              ' · ',
            )}
            formula={CP_STATS.map(
              (key) => `${cpStatLabels[key].short} = ${cpStatLabels[key].name}`,
            ).join(', ')}
          />
          <Outcome
            label="Perícias treinadas"
            value={sheet.skills
              .filter((item) => item.level > 0)
              .map(
                (item) =>
                  `${cpExplain(findCpSkill(item.skill)?.label ?? item.skill)}${item.specialty ? ` (${cpExplain(item.specialty)})` : ''} ${item.level}`,
              )
              .join(' · ')}
            formula="nível de cada uma"
          />
          <Outcome
            label="Habilidade"
            value={`${cpExplain(cpRoleLabels[creation.role].ability)}${
              creation.role === 'solo'
                ? `: ${CP_SOLO_OPTIONS.filter(
                    (option) => soloLevel(option, sheet.abilities.solo[option]) > 0,
                  )
                    .map(
                      (option) =>
                        `${cpSoloLabels[option].name} ${soloLevel(option, sheet.abilities.solo[option])}`,
                    )
                    .join(', ')}`
                : ''
            }`}
            formula={sheet.abilities.notes || 'sem anotações'}
          />
          <Outcome
            label="Armas e armadura"
            value={
              sheet.weapons
                .map((weapon) => `${cpExplain(weapon.name)} (${weapon.damage})`)
                .join(' · ') || 'Nenhuma arma'
            }
            formula={`Corpo: ${sheet.armor.body ? `${cpExplain(sheet.armor.body.name)}, proteção ${sheet.armor.body.sp}` : 'nada'} · Cabeça: ${sheet.armor.head ? `${cpExplain(sheet.armor.head.name)}, proteção ${sheet.armor.head.sp}` : 'nada'}`}
          />
          {sheet.weapons.map((weapon, index) => (
            <Box key={index}>
              <WeaponPicture weapon={weapon} />
              <AppText variant="small">{cpExplain(weapon.name)}</AppText>
            </Box>
          ))}
          <Outcome
            label="Moradia e estilo de vida"
            value={cpExplain(sheet.housing)}
            formula={cpExplain(sheet.lifestyle)}
          />
          <Outcome
            label="Programas"
            value={
              sheet.netrunning.programs.map((program) => cpExplain(program.name)).join(' · ') ||
              'Nenhum'
            }
            formula="Instalados no computador de invasão."
          />
          <Outcome
            label="Implantes e itens"
            value={
              sheet.cyberware.map((piece) => cpExplain(piece.name)).join(' · ') || 'Nenhum implante'
            }
            formula={
              [...sheet.inventory, ...sheet.vehicles.map(({ name }) => ({ name, quantity: 1 }))]
                .map(
                  (item) =>
                    `${item.quantity > 1 ? `${item.quantity}× ` : ''}${cpExplain(item.name)}`,
                )
                .join(' · ') || 'Nenhum item'
            }
          />
          {sheet.lifepath.length ? (
            <Outcome
              label="História (Lifepath)"
              value={sheet.lifepath.map((item) => cpExplain(item.text.split(' · ')[0])).join(' · ')}
              formula="dá para reescrever na ficha"
            />
          ) : null}
        </NeonCard>
        <NeonCard title="Números do personagem e de onde vêm">
          {statOutcomes(derived.stats).map((item) => (
            <Outcome key={item.label} {...item} />
          ))}
          <Outcome
            label="Proteção (SP)"
            value={`corpo ${derived.sp.body} · cabeça ${derived.sp.head}`}
            formula="da armadura de cada local; o dano acima do SP passa"
          />
          <Outcome
            label="Iniciativa"
            value={`1d10 + ${derived.initiative}`}
            formula={`Reflexos ${derived.stats.ref}${derived.initiative !== derived.stats.ref ? ` + ${derived.initiative - derived.stats.ref} da habilidade e implantes` : ''}`}
          />
          <Outcome
            label="Dinheiro"
            value={eb(sheet.money)}
            formula={
              budget.fashion > 0
                ? `${eb(budget.total)} − ${eb(budget.spent)} gastos; a verba de moda não usada (${eb(fashionLeft)}) se perde`
                : `${eb(budget.total)} − ${eb(budget.spent)} gastos`
            }
          />
          <Outcome
            label="Humanidade"
            value={humanitySign(sheet).text}
            formula="Você sente, não mede: o mestre sabe o número."
          />
          {gearAlerts}
        </NeonCard>
      </>
    ) : null;
  const reviewStep = (
    <>
      {summary}
      <NeonCard title="Quem é o personagem">
        <Field
          label="Nome ou apelido"
          value={name}
          maxLength={80}
          placeholder="Ex.: Vex, Raposa, Dona Kim"
          hint="Na rua quase todo mundo usa um apelido."
          onChangeText={setName}
        />
        <Field
          label="Idade"
          value={creation.identity.age}
          maxLength={40}
          placeholder="Ex.: 24"
          hint="Sugestão: entre 18 e 35, a idade comum de quem vive no limite. Qualquer idade serve."
          onChangeText={(age) => setIdentity({ age })}
        />
        <Field
          label="Aparência (opcional, vai para o prompt da foto)"
          multiline
          maxLength={8000}
          placeholder="Ex.: alta, cabelo raspado dos lados, jaqueta de couro com luzes"
          value={creation.identity.appearance}
          onChangeText={(appearance) => setIdentity({ appearance })}
        />
        <Field
          label="Personalidade"
          multiline
          maxLength={8000}
          placeholder="Ex.: desconfiada, leal aos amigos, odeia corporações"
          value={creation.identity.personality}
          onChangeText={(personality) => setIdentity({ personality })}
        />
        {personalityText ? (
          <Button
            compact
            variant="ghost"
            label="Usar o que o Lifepath escolheu"
            onPress={() => setIdentity({ personality: personalityText })}
          />
        ) : null}
        <Field
          label="História"
          multiline
          maxLength={20000}
          placeholder="Ex.: cresceu num prédio de contêineres; deve um favor a um Fixer…"
          hint="Livre: junte o Lifepath numa história ou invente a sua."
          value={creation.identity.backstory}
          onChangeText={(backstory) => setIdentity({ backstory })}
        />
      </NeonCard>
      {sheet ? <ImagePromptCard prompt={cyberpunkImagePrompt(sheet, name)} /> : null}
      <CreationAnswersCard questions={questions} values={answers} onChange={setAnswers} />
      {!ready ? (
        <NeonCard title="O que falta">
          {!name.trim() ? <AppText>• Dê um nome ao personagem.</AppText> : null}
          {issues.map((issue) => (
            <Button
              key={`${issue.step}:${issue.message}`}
              compact
              variant="ghost"
              label={issue.message}
              onPress={() =>
                goTo(
                  Math.max(
                    0,
                    STEPS.findIndex(
                      (item) => item.key === (issue.step === 'pacote' ? 'compras' : issue.step),
                    ),
                  ),
                )
              }
            />
          ))}
          {!answersComplete(questions, answers) ? (
            <AppText>• Responda a todas as perguntas do mestre.</AppText>
          ) : null}
        </NeonCard>
      ) : null}
      <Button
        label="Criar personagem"
        loading={busy}
        disabled={!ready}
        onPress={() => void submit()}
      />
    </>
  );

  const current = STEPS[step]!;
  const pending = current.key === 'revisao' ? [] : issuesOf(current.key);
  const needsRole = step > 0 && !creation.role;
  const body = [basisStep, statsStep, skillsStep, roleStep, gearStep, lifepathStep, reviewStep][
    step
  ];
  return (
    <ScrollView
      ref={scroll}
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ padding: spacing[4], gap: spacing[4], paddingBottom: spacing[10] }}
      keyboardShouldPersistTaps="handled"
    >
      {purchaseDialog}
      <NeonCard
        title="Night City espera"
        description={
          campaign
            ? `Novo edgerunner (mercenário de rua) para ${campaign.name}. Sete passos, todos explicados.`
            : 'Novo edgerunner (mercenário de rua). Sete passos, todos explicados; itens e preços vêm do seu livro.'
        }
      />
      <ChipRow>
        {STEPS.map((item, index) => {
          const missing =
            item.key !== 'revisao' && Boolean(creation.role) && issuesOf(item.key).length > 0;
          return (
            <Chip
              key={item.key}
              label={`${index + 1}. ${item.label}${missing ? ' • falta' : ''}`}
              selected={index === step}
              onPress={() => goTo(index)}
            />
          );
        })}
      </ChipRow>
      {needsRole ? <Notice message="Escolha o papel no primeiro passo para continuar." /> : body}
      {pending.length && !needsRole ? (
        <Notice
          tone="warning"
          title="Pendências deste passo"
          message={pending.map((issue) => `• ${issue.message}`).join('\n')}
        />
      ) : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Button
          label="Voltar"
          variant="ghost"
          disabled={step === 0}
          onPress={() => goTo(step - 1)}
        />
        {step < STEPS.length - 1 ? (
          <Button
            label="Continuar"
            variant="secondary"
            disabled={!creation.role}
            onPress={() => goTo(step + 1)}
          />
        ) : null}
      </Row>
    </ScrollView>
  );
}

/** Aviso das perícias com cadeado: as básicas que todo personagem tem. */
function fixedNote(method: CpMethod) {
  return method === 'rato' ? null : (
    <AppText variant="small">
      🔒 = perícia básica: todo personagem tem, no mínimo nível 2
      {method === 'edgerunner' ? ' (no Edgerunner, todas as do papel)' : ''}.
    </AppText>
  );
}

/** Regra completa da habilidade, do livro importado, aberta só quando a pessoa quer. */
function BookAbility({ body }: { body: string }) {
  const [open, setOpen] = useState(false);
  return (
    <NeonCard>
      <Button
        compact
        variant="ghost"
        label={open ? 'Fechar a regra do livro' : 'Regra completa no seu livro'}
        onPress={() => setOpen(!open)}
      />
      {open
        ? plainBookText(body).map((paragraph, index) => (
            <AppText key={index} variant="muted">
              {paragraph}
            </AppText>
          ))
        : null}
    </NeonCard>
  );
}

/** Parágrafos do texto do livro, sem as marcas de título e de negrito. */
function plainBookText(body: string): string[] {
  return body
    .split(/\n{2,}/)
    .map((paragraph) =>
      paragraph
        .replace(/^#+\s*/gm, '')
        .replace(/\*\*/g, '')
        .replace(/\s*\n\s*/g, ' ')
        .trim(),
    )
    .filter(Boolean);
}
