import { createCharacter } from '@codexveil/database';
import { rollDiceLocally } from '@codexveil/domain';
import {
  CP_CREATION,
  CP_MEDTECH_OPTIONS,
  CP_METHODS,
  CP_SKILLS,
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
  cyberpunkDefaultResources,
  cyberpunkNewSheetIssues,
  findCpSkill,
  findOffer,
  findRole,
  isCpBookReady,
  lifepathTables,
  lineCost,
  parseCyberpunkSheet,
  purchaseDetail,
  rollLifepath,
  skillPointsSpent,
  statPointsSpent,
  type CpBook,
  type CpCreation,
  type CpCreationIssue,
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
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';
import { CyberpunkCatalog } from './catalog';
import { Box, NeonCard, Row, Stat, Stepper, eb } from './ui';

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
const roll = (sides: number) => rollDiceLocally(`1d${sides}`)?.total ?? 1;

/** Criação do Cyberpunk RED no app: os mesmos três métodos e pendências do site. */
export function CyberpunkMobileWizard({
  campaign,
  book,
}: {
  campaign: CampaignInfo | null;
  book: CpBook;
}) {
  if (!isCpBookReady(book))
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas, padding: spacing[4] }}>
        <Notice
          tone="warning"
          title="Sem o livro do Cyberpunk RED"
          message={
            campaign
              ? 'O mestre ainda não liberou o livro do Cyberpunk RED nesta campanha.'
              : 'Importe o livro do Cyberpunk RED em Meus livros (no site) para criar um personagem.'
          }
        />
      </View>
    );
  return <WizardSteps campaign={campaign} book={book} />;
}

function WizardSteps({ campaign, book }: { campaign: CampaignInfo | null; book: CpBook }) {
  const toast = useToast();
  const scroll = useRef<ScrollView>(null);
  const rules = campaign?.rules ?? { methods: [...CP_METHODS], statPoints: 62 };
  const questions = campaign?.questions ?? [];
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [creation, setCreation] = useState<CpCreation>(() =>
    createCpCreation(rules.methods[0] ?? 'rato'),
  );
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [extraSkill, setExtraSkill] = useState('');
  const [busy, setBusy] = useState(false);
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

  const basisStep = (
    <>
      <NeonCard title="Método de criação">
        {CP_METHODS.filter((method) => rules.methods.includes(method)).map((method) => (
          <OptionCard
            key={method}
            selected={creation.method === method}
            title={cpMethodLabels[method].name}
            description={cpMethodLabels[method].summary}
            onPress={() => setCreation(chooseBasis(creation, book, { method }))}
          />
        ))}
      </NeonCard>
      <NeonCard
        title="Papel"
        description="Trocar o método ou o papel recomeça STATs, perícias e compras, porque dependem do modelo."
      >
        {book.roles.map((item) => {
          const key = item.key as keyof typeof cpRoleLabels;
          const label = cpRoleLabels[key];
          return label ? (
            <OptionCard
              key={key}
              selected={creation.role === key}
              title={label.name}
              description={label.ability}
              onPress={() => setCreation(chooseBasis(creation, book, { role: key }))}
            />
          ) : null;
        })}
      </NeonCard>
    </>
  );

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
  const statsStep =
    creation.method === 'completo' ? (
      <NeonCard
        title={`${statPointsSpent(creation.stats)} de ${rules.statPoints} pontos usados`}
        description={`STATs são os atributos do personagem. Distribua ${rules.statPoints} pontos, cada STAT de ${CP_CREATION.statMin} (fraco) a ${CP_CREATION.statMax} (excelente).`}
      >
        {CP_STATS.map((stat) => (
          <View key={stat} style={{ gap: 2 }}>
            <Stepper
              label={`${cpStatLabels[stat].short} · ${cpStatLabels[stat].name}`}
              value={creation.stats[stat]}
              min={CP_CREATION.statMin}
              max={CP_CREATION.statMax}
              onChange={(value) => patch({ stats: { ...creation.stats, [stat]: value } })}
            />
            <AppText variant="small">{cpStatLabels[stat].hint}</AppText>
          </View>
        ))}
      </NeonCard>
    ) : creation.method === 'rato' ? (
      <NeonCard
        title="Modelo do papel"
        description="STATs são os atributos do personagem, de 2 (fraco) a 8 (excelente). Role 1d10 no modelo do papel: a linha sorteada dá todos os STATs de uma vez."
      >
        <Button label="Rolar 1d10" variant="secondary" onPress={() => setRow(0, roll(10) - 1)} />
        <PickerField
          label="Linha do modelo"
          options={rowOptions(0)}
          value={String(creation.rows[0])}
          onChange={(value) => setRow(0, Number(value))}
        />
        <Row>
          {CP_STATS.map((stat) => (
            <Stat key={stat} label={cpStatLabels[stat].short} value={stats[stat] || '—'} />
          ))}
        </Row>
      </NeonCard>
    ) : (
      <NeonCard
        title="STATs"
        description="STATs são os atributos do personagem, de 2 (fraco) a 8 (excelente). O papel traz um modelo com 10 linhas: para cada STAT, role 1d10 (ou escolha a linha) e o valor dela é o seu."
      >
        <Button
          label="Rolar todos"
          variant="secondary"
          onPress={() => patch({ rows: CP_STATS.map(() => roll(10) - 1) })}
        />
        {CP_STATS.map((stat, column) => (
          <View key={stat} style={{ gap: 2 }}>
            <PickerField
              label={`${cpStatLabels[stat].short} · ${cpStatLabels[stat].name}: ${stats[stat] || '—'}`}
              options={rowOptions(column)}
              value={String(creation.rows[column])}
              onChange={(value) => setRow(column, Number(value))}
            />
            <AppText variant="small">{cpStatLabels[stat].hint}</AppText>
          </View>
        ))}
      </NeonCard>
    );

  const setSkill = (index: number, values: Partial<CpCreation['skills'][number]>) =>
    patch({
      skills: creation.skills.map((item, position) =>
        position === index ? { ...item, ...values } : item,
      ),
    });
  const skillsStep = (
    <>
      <NeonCard title="Origem">
        <Field
          label="Origem cultural"
          value={creation.origin}
          maxLength={200}
          hint="De onde você ou a sua família vem. Dá para sortear no Lifepath."
          onChangeText={(origin) => patch({ origin })}
        />
        <Field
          label="Idioma da origem"
          value={creation.language}
          maxLength={80}
          hint={`Você começa com ${CP_CREATION.culturalLanguageLevel} níveis de graça nele.`}
          onChangeText={(language) => patch({ language })}
        />
      </NeonCard>
      <NeonCard
        title={`${skillPointsSpent(creation.skills)} de ${CP_CREATION.skillPoints} pontos usados`}
        description={
          creation.method === 'rato'
            ? 'No Rato de Rua as perícias vêm prontas do modelo; preencha só as especialidades.'
            : `Distribua ${CP_CREATION.skillPoints} pontos, até o nível ${CP_CREATION.skillMax}. Perícias (×2) custam o dobro.`
        }
      >
        {creation.skills.map((item, index) => {
          const definition = findCpSkill(item.skill);
          if (!definition) return null;
          const first = creation.skills.findIndex((other) => other.skill === item.skill) === index;
          const fixed = creation.method === 'edgerunner' || (definition.basic && first);
          const label = `${definition.label}${definition.double ? ' (×2)' : ''} · ${
            cpStatLabels[definition.stat].short
          } ${stats[definition.stat] || ''}`;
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
                  max={CP_CREATION.skillMax}
                  onChange={(level) => setSkill(index, { level })}
                />
              )}
              {definition.specialty ? (
                <Field
                  label={`Especialidade de ${definition.label}`}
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
        {creation.method === 'completo' ? (
          <>
            <PickerField
              label="Outra perícia"
              value={extraSkill}
              options={CP_SKILLS.filter(
                (item) => item.specialty || !creation.skills.some((own) => own.skill === item.key),
              ).map((item) => ({
                value: item.key,
                label: `${item.label}${item.double ? ' (×2)' : ''}`,
                description: cpSkillGroupLabels[item.group],
              }))}
              onChange={setExtraSkill}
            />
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

  const rank = CP_CREATION.roleRank;
  const points = (
    field: 'solo' | 'tech' | 'medtech',
    options: readonly string[],
    label: (key: string) => { name: string; effect?: string },
  ) =>
    options.map((key) => {
      const values = creation.abilities[field] as Record<string, number>;
      const { name: title, effect } = label(key);
      return (
        <Box key={key}>
          <Stepper
            label={title}
            value={values[key] ?? 0}
            max={rank}
            onChange={(value) =>
              patch({ abilities: { ...creation.abilities, [field]: { ...values, [key]: value } } })
            }
          />
          {effect ? <AppText variant="small">{effect}</AppText> : null}
        </Box>
      );
    });
  const specialty = (key: string) => ({
    name: cpSpecialtyLabels[key as keyof typeof cpSpecialtyLabels],
  });
  const roleStep = creation.role ? (
    <NeonCard
      title={`${cpRoleLabels[creation.role].ability} ${rank}`}
      description={
        creation.role === 'solo'
          ? `Distribua ${rank} pontos. Dá para redistribuir em jogo, com uma Ação fora de combate.`
          : creation.role === 'tech'
            ? `Distribua ${rank * 2} pontos entre as especialidades, até ${rank} em cada uma.`
            : creation.role === 'medtech'
              ? `Distribua ${rank} pontos entre as especialidades.`
              : 'Esta habilidade não tem pontos para distribuir: ela cresce com o posto. Anote equipe, contatos ou veículos na ficha depois de criar.'
      }
    >
      {/* O texto da habilidade vem do livro que a pessoa importou (nada dele fica no código). */}
      {role?.data.ability ? (
        <Box>
          <AppText variant="heading">O que {cpRoleLabels[creation.role].ability} faz</AppText>
          {plainBookText(role.data.ability).map((paragraph, index) => (
            <AppText key={index} variant="muted">
              {paragraph}
            </AppText>
          ))}
        </Box>
      ) : null}
      {creation.role === 'solo'
        ? points('solo', CP_SOLO_OPTIONS, (key) => {
            const item = cpSoloLabels[key as keyof typeof cpSoloLabels];
            return {
              name: item.name,
              effect: `${item.effect}. Custos: ${item.steps.slice(1).join(', ')}.`,
            };
          })
        : creation.role === 'tech'
          ? points('tech', CP_TECH_OPTIONS, specialty)
          : creation.role === 'medtech'
            ? points('medtech', CP_MEDTECH_OPTIONS, specialty)
            : null}
    </NeonCard>
  ) : null;

  const gearStep = (
    <>
      {creation.method !== 'completo' && role
        ? (['weapons', 'gear', 'cyberware'] as const).map((field) =>
            role.data[field].length ? (
              <NeonCard
                key={field}
                title={
                  field === 'weapons'
                    ? 'Armas e armadura'
                    : field === 'gear'
                      ? 'Equipamento'
                      : 'Cyberware'
                }
              >
                {role.data[field].map((options, index) => {
                  const text = (item: (typeof options)[number]) =>
                    `${item.quantity > 1 ? `${item.quantity} × ` : ''}${item.name}`;
                  return options.length === 1 ? (
                    <AppText key={index}>{text(options[0]!)}</AppText>
                  ) : (
                    <PickerField
                      key={index}
                      label="Escolha"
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
                  );
                })}
              </NeonCard>
            ) : null,
          )
        : null}
      <NeonCard
        title="Compras"
        {...(budget.fashion
          ? {
              description:
                'A verba de moda só paga roupas e Fashionware; o que sobrar dela se perde.',
            }
          : {})}
      >
        <Row>
          <Badge
            label={`${eb(budget.left)} de ${eb(budget.total)} livres`}
            tone={budget.left < 0 ? 'danger' : 'parchment'}
          />
          {budget.fashion ? (
            <Badge
              label={`Moda: ${eb(budget.fashion - budget.fashionSpent)} de ${eb(budget.fashion)}`}
            />
          ) : null}
          {derived ? (
            <Badge
              label={`Humanidade ${derived.humanity} · EMP ${derived.stats.emp}`}
              tone={derived.humanity < 0 ? 'danger' : 'neutral'}
            />
          ) : null}
        </Row>
        {creation.cart.map((line, index) => {
          const title = findOffer(book, line)?.name ?? line.key;
          const detail = purchaseDetail(book, line)?.options.find(
            (option) => option.value === line.detail,
          )?.label;
          return (
            <Box key={`${line.kind}:${line.key}:${line.detail ?? ''}`}>
              <Stepper
                label={`${title}${detail ? ` · ${detail}` : ''} (${eb(lineCost(book, line))})`}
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
        <CyberpunkCatalog
          book={book}
          skip={NOT_AT_CREATION}
          onAdd={(line, item) => {
            const same = creation.cart.findIndex(
              (own) => own.kind === line.kind && own.key === line.key && own.detail === line.detail,
            );
            patch({
              cart:
                same < 0
                  ? [...creation.cart, line]
                  : creation.cart.map((own, index) =>
                      index === same ? { ...own, quantity: own.quantity + 1 } : own,
                    ),
            });
            toast({ tone: 'success', title: `${item.name} na compra` });
          }}
        />
      </NeonCard>
    </>
  );

  const lifepathStep = (
    <NeonCard
      title="Lifepath"
      description="Opcional: role ou escolha a história do personagem. As escolhas entram na ficha e podem ser editadas depois."
    >
      <Row>
        <Button
          label="Rolar o que falta"
          variant="secondary"
          compact
          onPress={() => setCreation(rollLifepath(creation, book, roll))}
        />
        <Button
          label="Limpar"
          variant="ghost"
          compact
          disabled={!Object.keys(creation.lifepath).length}
          onPress={() => patch({ lifepath: {} })}
        />
      </Row>
      {lifepathTables(creation, book).map((table) => (
        <PickerField
          key={table.key}
          label={table.name}
          options={[
            { value: '-1', label: 'Não usar' },
            ...table.data.options.map((option, index) => ({
              value: String(index),
              label: option.text,
            })),
          ]}
          value={String(creation.lifepath[table.key] ?? -1)}
          onChange={(value) => {
            const lifepath = { ...creation.lifepath };
            if (Number(value) < 0) delete lifepath[table.key];
            else lifepath[table.key] = Number(value);
            patch({ lifepath });
          }}
        />
      ))}
    </NeonCard>
  );

  const setIdentity = (values: Partial<CpCreation['identity']>) =>
    patch({ identity: { ...creation.identity, ...values } });
  const reviewStep = (
    <>
      <NeonCard title="Identidade">
        <Field label="Nome ou apelido" value={name} maxLength={80} onChangeText={setName} />
        <Field
          label="Idade"
          value={creation.identity.age}
          maxLength={40}
          onChangeText={(age) => setIdentity({ age })}
        />
        {(
          [
            ['appearance', 'Aparência', 8000],
            ['personality', 'Personalidade', 8000],
            ['backstory', 'História', 20000],
          ] as const
        ).map(([key, label, max]) => (
          <Field
            key={key}
            label={label}
            multiline
            maxLength={max}
            value={creation.identity[key]}
            onChangeText={(value) => setIdentity({ [key]: value })}
          />
        ))}
      </NeonCard>
      {derived && sheet ? (
        <NeonCard title="Resumo">
          <Row>
            <Stat label="PV" value={derived.maxHp} />
            <Stat label="Ferido a partir de" value={derived.seriousThreshold - 1} />
            <Stat label="Teste de Morte" value={derived.deathSave} />
            <Stat label="Humanidade" value={`${derived.humanity}/${derived.humanityMax}`} />
            <Stat label="SP corpo" value={derived.sp.body} />
            <Stat label="SP cabeça" value={derived.sp.head} />
            <Stat label="Movimento" value={`${derived.moveMeters} m`} />
            <Stat label="Dinheiro" value={eb(sheet.money)} />
          </Row>
        </NeonCard>
      ) : null}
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
      <NeonCard
        title="Night City espera"
        description={
          campaign
            ? `Novo edgerunner para ${campaign.name}.`
            : 'STATs, perícias, pacote e preços vêm do livro importado.'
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
