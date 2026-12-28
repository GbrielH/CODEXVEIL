import {
  characterPortraitPath,
  mirrorHealthResource,
  saveCharacterSheet,
  signedMediaUrls,
} from '@codexveil/database';
import {
  FORTUNATE_SON_USE,
  SDS_ATTRIBUTES,
  SDS_MAX_SCORE,
  SDS_BACKGROUNDS,
  SDS_CRITICAL_FAIL,
  SDS_CRITICAL_HIT,
  SDS_DEFAULT_TARGET,
  SDS_HOUSE_RULES,
  SDS_LOYALTY,
  sdsAvailableManeuvers,
  SDS_XP_QUESTIONS,
  addAbility,
  advanceDuel,
  buyShopItem,
  duelWinner,
  fleeDuel,
  rollMountLife,
  sdsCanAfford,
  sdsPokerHandLabels,
  sdsShopItems,
  setMountPoints,
  startDuel,
  swapDuelCard,
  SDS_MOUNT_POINTS,
  type SdsDuel,
  applyDamage,
  attackBonus,
  attackBonusBreakdown,
  canDrawFate,
  canLevelUp,
  cardLabel,
  confirmCritical,
  createDeck,
  deathRoll,
  defaultRandom,
  defenseItemBreaks,
  drawFate,
  endCombat,
  endSession,
  fateReduceDamage,
  formatBonusParts,
  formatBreakdown,
  fire,
  fortunateSon,
  hpRollFromD6,
  levelUp,
  luckTest,
  mountDerived,
  parseSdsCampaignRules,
  reload,
  resolveAttack,
  resolveAttributeTest,
  resolveTest,
  restHealing,
  sdsAvailableAbilities,
  sdsLevelRequirement,
  sdsAttributeLabels,
  sdsBackgroundLabels,
  sdsWeaponByKey,
  sdsDerived,
  sdsDerivedBreakdown,
  sdsPossessions,
  spendAttributePoint,
  spendFate,
  weaponBreaks,
  weaponDamage,
  xpForNextLevel,
  xpFromAnswers,
  type SdsAttribute,
  type SdsBackground,
  type SdsCard,
  type SdsCover,
  type SdsSheet,
  type SdsWeaponEntry,
  SDS_DUEL_HELP,
  SDS_HAND_RANKING,
} from '@codexveil/rpg-systems/som-das-seis';
import { sheetTabs, type SheetTab } from '@codexveil/rpg-systems';
import { useEffect, useState, type ReactNode } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { DiceProvider, useDice } from '@/components/dice/dice';
import { Button } from '@/components/ui/button';
import { CheckRow, Chip, ChipRow } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { HealthBar } from '@/components/ui/health-bar';
import { ImageUploadButtons } from '@/components/ui/image-upload';
import { AppText, Card } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/segmented';
import { useToast } from '@/components/ui/toast';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';
import {
  AbilitiesTab,
  CharacterTab,
  DefenseCard,
  Pips,
  ReputationCard,
  WeaponsCard,
  useTestSettings,
  type RollDice,
} from './parts';

function money(cents: number) {
  return `$${(cents / 100).toFixed(2).replace('.', ',')}`;
}

const pick = <T,>(list: readonly T[], value: number) => list[Math.max(0, value - 1)]!;

function randomCard(exclude: readonly SdsCard[]): SdsCard {
  const deck = createDeck().filter(
    (card) => !exclude.some((other) => other.rank === card.rank && other.suit === card.suit),
  );
  return deck[defaultRandom(deck.length) - 1]!;
}

type Last = { title: string; detail: string; success: boolean | null };
/** O último teste feito, para a Carta de Sina refazer igual (mesmo antecedente e alvo). */
type TestSpec =
  | {
      kind: 'background';
      key: SdsBackground;
      target: number;
      forced: boolean;
      situation: number;
    }
  | { kind: 'attribute'; key: SdsAttribute; situation: number };
/** Mesmas abas do site. */
type Tab = SheetTab<'som-das-seis'>;

const row = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 } as const;

interface Props {
  character: { id: string; name: string; version: number };
  sheet: SdsSheet;
  campaignId: string | null;
  canEditPlay: boolean;
  /** Quem edita a ficha troca as fotos (mesma regra do retrato nos outros sistemas). */
  canEditSheet?: boolean;
  portraitPath?: string | null;
  portraitUrl?: string | null;
  /** Recarrega a ficha (o retrato novo vem com URL assinada nova). */
  onReload?: () => void;
  /** Fim da ficha (ex.: excluir personagem, para o dono). */
  footer?: ReactNode;
}

/**
 * Ficha de O Som das Seis no app, com as mesmas abas do site (`sheetTabs`): Jogo na frente (PV,
 * testes, ataques), depois Habilidades e Tormento, Sina, Duelo, Montaria e bolsa, Evolução e
 * Personagem (retrato e textos). Em campanha, cada rolagem sai no mural da mesa, como no site. A
 * Fronteira fica no site.
 */
export function SomDasSeisMobileSheet(props: Props) {
  return (
    <DiceProvider
      campaignId={props.campaignId}
      characterId={props.character.id}
      enabled={props.canEditPlay}
    >
      <Body {...props} />
    </DiceProvider>
  );
}

function Body({
  character,
  sheet: initial,
  campaignId,
  canEditPlay,
  canEditSheet = false,
  portraitPath = null,
  portraitUrl = null,
  onReload,
  footer,
}: Props) {
  const toast = useToast();
  const dice = useDice();
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('jogo');
  const [sheet, setSheet] = useState(initial);
  const [version, setVersion] = useState(character.version);
  const [rulesData, setRulesData] = useState<unknown>(null);
  const rules = parseSdsCampaignRules(rulesData ?? {});
  const derived = sdsDerived(sheet, rules.backgroundPoints);
  const breakdown = sdsDerivedBreakdown(sheet);
  const [last, setLast] = useState<Last | null>(null);
  const [lastTest, setLastTest] = useState<TestSpec | null>(null);

  /** Rola `count`d6 (no mural da mesa, em campanha). Sem resultado, nada muda na ficha. */
  const rollDice: RollDice = async (label, count = 1) => {
    if (!dice || busy) return null;
    setBusy(true);
    try {
      const shown = await dice.roll({
        expression: `${count}d6`,
        label: `Som das Seis · ${label}`,
      });
      const values = shown?.dice.flatMap((group) => [...group.values]) ?? [];
      return values.length === count ? values : null;
    } finally {
      setBusy(false);
    }
  };
  const rollExpression = async (label: string, expression: string): Promise<number | null> => {
    if (!dice || busy) return null;
    setBusy(true);
    try {
      return (await dice.roll({ expression, label: `Som das Seis · ${label}` }))?.total ?? null;
    } finally {
      setBusy(false);
    }
  };

  /** Rola um teste e guarda como foi feito (a Carta de Sina refaz o mesmo). */
  const runTest = async (spec: TestSpec, note = ''): Promise<boolean> => {
    const name =
      spec.kind === 'background' ? sdsBackgroundLabels[spec.key] : sdsAttributeLabels[spec.key];
    const values = await rollDice(`Teste de ${name}${note}`);
    if (!values) return false;
    // O aviso aparece na hora, mesmo com o cartão do resultado fora da tela.
    const show = (next: Last) => {
      setLast(next);
      toast({
        tone: next.success ? 'success' : 'warning',
        title: `${next.title}: ${next.success ? 'sucesso' : 'falha'}`,
        description: next.detail,
      });
    };
    if (spec.kind === 'background') {
      const result = resolveTest({
        roll: values[0]!,
        bonus: sheet.backgrounds[spec.key] + spec.situation - (sheet.drunk ? 1 : 0),
        target: spec.target,
        forced: spec.forced,
      });
      show({
        title: `${sdsBackgroundLabels[spec.key]}${result.forced ? ' (forçado)' : ''}${note}`,
        detail: `1d6 ${result.roll} + ${result.bonus} = ${result.total} contra ${result.target}`,
        success: result.success,
      });
    } else {
      const result = resolveAttributeTest(values[0]!, sheet.attributes[spec.key], spec.situation);
      show({
        title: `${sdsAttributeLabels[spec.key]}${note}`,
        detail: `1d6 ${result.roll} + ${result.bonus} = ${result.total} contra ${result.target}`,
        success: result.success,
      });
    }
    setLastTest(spec);
    return true;
  };
  const testLabel = (spec: TestSpec) =>
    spec.kind === 'background'
      ? `${sdsBackgroundLabels[spec.key]} contra ${spec.target}`
      : sdsAttributeLabels[spec.key];

  useEffect(() => {
    if (!campaignId) return;
    let active = true;
    void getSupabase()
      .from('campaigns')
      .select('character_rules')
      .eq('id', campaignId)
      .maybeSingle()
      .then(({ data }) => {
        if (active && data) setRulesData(data.character_rules);
      });
    return () => {
      active = false;
    };
  }, [campaignId]);

  const save = async (next: SdsSheet): Promise<boolean> => {
    const previous = sheet;
    setSheet(next);
    try {
      const saved = await saveCharacterSheet(getSupabase(), character.id, version, { sheet: next });
      setVersion(saved.version);
      const max = sdsDerived(next).hpMax;
      if (next.hp !== previous.hp || max !== sdsDerived(previous).hpMax)
        // O PV mora na ficha; a trilha de vida acompanha para o grupo e os avisos da mesa.
        await mirrorHealthResource(getSupabase(), character.id, 'hp', next.hp, max).catch(
          () => undefined,
        );
      return true;
    } catch (error) {
      setSheet(previous);
      toast({ tone: 'danger', title: 'A ficha não foi salva', description: failureMessage(error) });
      return false;
    }
  };
  /** Aplica uma regra que pode recusar (ex.: subir de nível sem XP) e avisa o motivo. */
  const tryAction = (action: () => SdsSheet) => {
    try {
      void save(action());
    } catch (error) {
      toast({ tone: 'warning', title: (error as Error).message });
    }
  };

  const shared = {
    sheet,
    save,
    tryAction,
    canEditPlay,
    canEditSheet,
    characterId: character.id,
    rollDice,
    rollExpression,
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ padding: spacing[4], gap: spacing[4] }}
    >
      <Card ornate>
        {portraitUrl ? (
          <Image
            source={{ uri: portraitUrl }}
            accessibilityLabel={`Foto de ${character.name}`}
            style={{ width: 72, height: 72, borderRadius: 36 }}
          />
        ) : null}
        <AppText variant="title">{character.name}</AppText>
        <AppText variant="muted">
          Nível {sheet.level} · XP {sheet.xp}/{xpForNextLevel(sheet.level, rules.xpPerLevel)} ·{' '}
          {money(sheet.moneyCents)}
          {sheet.bounty ? ` · Recompensa $${sheet.bounty}` : ''}
        </AppText>
        <AppText>
          PV {sheet.hp}/{derived.hpMax} · Ações {derived.actions} · Iniciativa {derived.initiative}{' '}
          · Defesa {derived.defense}
        </AppText>
        <AppText variant="small">
          Iniciativa {derived.initiative} = {formatBreakdown(breakdown.initiative)}
          {'\n'}Defesa {derived.defense} = {formatBreakdown(breakdown.defense)}
          {'\n'}Ações {derived.actions} = {formatBreakdown(breakdown.actions)}
          {'\n'}PV máximo {derived.hpMax} = {formatBreakdown(breakdown.hpMax)}
        </AppText>
      </Card>

      <Segmented
        value={tab}
        onChange={setTab}
        accessibilityLabel="Partes da ficha"
        options={sheetTabs('som-das-seis')}
      />

      {tab === 'jogo' ? (
        <PlayTab
          {...shared}
          hpMax={derived.hpMax}
          last={last}
          setLast={setLast}
          runTest={runTest}
        />
      ) : null}
      {tab === 'sina' ? (
        <FateTab
          {...shared}
          hpMax={derived.hpMax}
          lastTest={lastTest ? { spec: lastTest, label: testLabel(lastTest) } : null}
          reroll={async (index) => {
            // A carta só sai da mão se o dado rolou.
            if (!lastTest || !(await runTest(lastTest, ' · Carta de Sina'))) return;
            void save(spendFate(sheet, index));
            setTab('jogo');
          }}
        />
      ) : null}
      {tab === 'evolucao' ? (
        <>
          <GrowthTab {...shared} xpPerLevel={rules.xpPerLevel} extra={rules.extraXpQuestions} />
          <ReputationCard {...shared} />
        </>
      ) : null}
      {tab === 'duelo' ? <DuelTab {...shared} /> : null}
      {tab === 'montaria' ? <MountTab {...shared} /> : null}
      {tab === 'habilidades' ? <AbilitiesTab {...shared} /> : null}
      {tab === 'personagem' ? (
        <CharacterTab
          {...shared}
          characterName={character.name}
          portraitPath={portraitPath}
          portraitUrl={portraitUrl}
          version={version}
          onVersion={setVersion}
          onReload={onReload}
        />
      ) : null}
      {tab === 'personagem' ? footer : null}
    </ScrollView>
  );
}

interface Shared {
  sheet: SdsSheet;
  save: (next: SdsSheet) => Promise<boolean>;
  tryAction: (action: () => SdsSheet) => void;
  canEditPlay: boolean;
  canEditSheet: boolean;
  characterId: string;
  rollDice: RollDice;
  rollExpression: (label: string, expression: string) => Promise<number | null>;
}

/** URL assinada (curta) de uma imagem privada da pasta do personagem; refaz quando o caminho muda. */
function useSignedImage(path: string | null): string | null {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!path || urls[path]) return;
    let alive = true;
    void signedMediaUrls(getSupabase(), [path]).then((found) => {
      if (alive) setUrls((current) => ({ ...current, ...found }));
    });
    return () => {
      alive = false;
    };
  }, [path, urls]);
  return path ? (urls[path] ?? null) : null;
}

// ------------------------------------------------------------------------------------- Jogo

function PlayTab({
  sheet,
  save,
  canEditPlay,
  canEditSheet,
  characterId,
  hpMax,
  last,
  setLast,
  runTest,
  rollDice,
  rollExpression,
}: Shared & {
  hpMax: number;
  last: Last | null;
  setLast: (next: Last | null) => void;
  runTest: (spec: TestSpec) => Promise<boolean>;
}) {
  const toast = useToast();
  const [settings, setSettings] = useTestSettings(characterId);
  const { target, situation } = settings;
  const [forced, setForced] = useState(false);
  const [defense, setDefense] = useState(5);
  const [cover, setCover] = useState<SdsCover>(0);
  const [surprised, setSurprised] = useState(false);
  const [aimed, setAimed] = useState(false);
  const [close, setClose] = useState(false);
  const [far, setFar] = useState(false);
  const [amount, setAmount] = useState('');
  const [pendingCrit, setPendingCrit] = useState<number | null>(null);
  /** Fórmula de dano do último acerto, à espera do botão "Rolar dano". */
  const [pendingDamage, setPendingDamage] = useState<string | null>(null);

  const testBackground = (key: SdsBackground) => {
    setPendingCrit(null);
    setPendingDamage(null);
    void runTest({ kind: 'background', key, target, forced, situation });
    setForced(false);
  };
  const testAttribute = (key: SdsAttribute) => {
    setPendingCrit(null);
    setPendingDamage(null);
    void runTest({ kind: 'attribute', key, situation });
  };
  const changeSettings = (next: typeof settings, title: string, description?: string) => {
    setSettings(next);
    toast({ tone: 'success', title, description });
  };
  /** Grava os pontos e avisa: a bolinha muda a ficha na hora. */
  const saveScore = async (label: string, value: number, next: SdsSheet) => {
    if (await save(next))
      toast({ tone: 'success', title: `${label}: ${value}`, description: 'Salvo na ficha.' });
  };

  const attack = async (weapon: SdsWeaponEntry | null) => {
    let afterShot = sheet;
    if (weapon) {
      try {
        const fired = fire(weapon);
        if (fired !== weapon)
          afterShot = {
            ...sheet,
            weapons: sheet.weapons.map((entry) => (entry.id === fired.id ? fired : entry)),
          };
      } catch (error) {
        toast({
          tone: 'warning',
          title: (error as Error).message,
          description: 'Recarregue antes de atirar.',
        });
        return;
      }
    }
    const values = await rollDice(`Ataque${weapon ? ` com ${weapon.name}` : ' desarmado'}`);
    if (!values) return;
    const result = resolveAttack({
      roll: values[0]!,
      attackBonus: attackBonus(sheet, weapon, { close }),
      targetDefense: defense,
      cover,
      surprised,
      aimed,
    });
    setSurprised(false);
    setAimed(false);
    let detail = `1d6 ${result.roll} + ${result.bonus} = ${result.total} contra Defesa ${result.defense}`;
    setPendingDamage(result.hit ? weaponDamage(sheet, weapon, { far }) : null);
    if (result.naturalOne) detail += ' · 1 no dado: falha';
    setPendingCrit(result.criticalCandidate || result.fumbleCandidate ? result.roll : null);
    setLast({ title: `Ataque · ${weapon?.name ?? 'Desarmado'}`, detail, success: result.hit });
    if (afterShot !== sheet) void save(afterShot);
  };

  const damage = async () => {
    if (!pendingDamage || !last) return;
    const total = await rollExpression('Dano', pendingDamage);
    if (total === null) return;
    setLast({ ...last, detail: `${last.detail} · dano ${pendingDamage} = ${total}` });
    setPendingDamage(null);
  };

  const confirm = async () => {
    if (pendingCrit === null) return;
    const second = (await rollDice('Confirmação do crítico'))?.[0];
    if (second === undefined) return;
    const outcome = confirmCritical(pendingCrit, second);
    setPendingCrit(null);
    if (!outcome) {
      setLast({
        title: 'Confirmação',
        detail: `Segundo dado: ${second}. Sem crítico: o ataque vale como rolado.`,
        success: null,
      });
      return;
    }
    const table = (
      await rollDice(
        outcome === 'critical' ? 'Tabela de acerto crítico' : 'Tabela de falha crítica',
      )
    )?.[0];
    if (table === undefined) return;
    setLast({
      title: outcome === 'critical' ? 'ACERTO CRÍTICO' : 'FALHA CRÍTICA',
      detail: `(${table}) ${pick(outcome === 'critical' ? SDS_CRITICAL_HIT : SDS_CRITICAL_FAIL, table)}`,
      success: outcome === 'critical',
    });
  };

  const updateWeapon = (next: SdsWeaponEntry) =>
    void save({
      ...sheet,
      weapons: sheet.weapons.map((entry) => (entry.id === next.id ? next : entry)),
    });

  const finishCombat = async () => {
    let next = endCombat(sheet);
    const notes: string[] = [];
    // Um d6 por arma modificada inteira, mais um pelo item de defesa.
    const modded = sheet.weapons.filter(
      (entry) => !entry.broken && entry.mods.some((mod) => mod !== 'aparencia'),
    );
    const count = modded.length + (sheet.defenseItem ? 1 : 0);
    const values = count ? await rollDice('Fim do combate: modificações aguentaram?', count) : [];
    if (!values) return;
    next = {
      ...next,
      weapons: next.weapons.map((entry) => {
        const index = modded.findIndex((item) => item.id === entry.id);
        if (index < 0 || !weaponBreaks(entry, values[index]!)) return entry;
        notes.push(`${entry.name} quebrou (conserto $500).`);
        return { ...entry, broken: true };
      }),
    };
    if (sheet.defenseItem && defenseItemBreaks(sheet.defenseItem, values.at(-1)!)) {
      notes.push(`O item de defesa +${sheet.defenseItem} quebrou.`);
      next = { ...next, defenseItem: 0 };
    }
    void save(next);
    toast({
      tone: notes.length ? 'warning' : 'success',
      title: 'Fim do combate',
      description: notes.length ? notes.join(' ') : 'Usos por combate renovados. Nada quebrou.',
    });
  };

  const rest = async (place: 'mato' | 'cama') => {
    const value = (await rollDice(place === 'mato' ? 'Descanso no mato' : 'Descanso na cama'))?.[0];
    if (value === undefined) return;
    const heal = restHealing(sheet, place, value);
    const hp = Math.min(hpMax, sheet.hp + heal);
    void save({ ...sheet, hp, dying: hp <= 0 });
    toast({ tone: 'success', title: `Recuperou ${heal} PV` });
  };

  const part = { sheet, save, canEditPlay, canEditSheet };
  const setHp = (hp: number) => void save({ ...sheet, hp, dying: hp <= 0 });
  const rescued = fortunateSon(sheet);
  const validAmount = Number.isInteger(Number(amount)) && Number(amount) > 0;
  const signed = (value: number) => (value < 0 ? `−${Math.abs(value)}` : `+${value}`);
  const bonusLine = (weapon: SdsWeaponEntry | null) =>
    `Seu bônus ${signed(attackBonus(sheet, weapon, { close }))} = ${formatBonusParts(attackBonusBreakdown(sheet, weapon, { close }))}${aimed ? ', mirou +1' : ''}`;

  return (
    <>
      <Card>
        <AppText variant="heading">
          Pontos de Vida · {sheet.hp}/{hpMax}
        </AppText>
        <HealthBar current={sheet.hp} max={hpMax} showValues={false} />
        <View style={row}>
          <Button
            label="−1"
            variant="secondary"
            compact
            disabled={!canEditPlay}
            onPress={() => setHp(Math.max(-99, sheet.hp - 1))}
          />
          <Button
            label="+1"
            variant="secondary"
            compact
            disabled={!canEditPlay || sheet.hp >= hpMax}
            onPress={() => setHp(Math.min(hpMax, sheet.hp + 1))}
          />
        </View>
        <Field
          label="Dano recebido ou cura"
          keyboardType="number-pad"
          value={amount}
          onChangeText={setAmount}
        />
        <View style={row}>
          <Button
            label="Dano"
            variant="danger"
            compact
            disabled={!canEditPlay || !validAmount}
            onPress={() => {
              void save(applyDamage(sheet, Number(amount)));
              setAmount('');
            }}
          />
          <Button
            label="Curar"
            variant="secondary"
            compact
            disabled={!canEditPlay || !validAmount}
            onPress={() => {
              setHp(Math.min(hpMax, sheet.hp + Number(amount)));
              setAmount('');
            }}
          />
        </View>
        {sheet.hp <= 0 ? (
          <View style={{ gap: 6 }}>
            <AppText style={{ color: colors.danger }}>
              Caída. No início do turno, role a morte: 1 ou 6 volta com 1 PV.
            </AppText>
            <View style={row}>
              <Button
                label="Rolar a morte"
                compact
                disabled={!canEditPlay}
                onPress={async () => {
                  const value = (await rollDice('À beira da morte'))?.[0];
                  if (value === undefined) return;
                  const outcome = deathRoll(value);
                  toast({
                    tone: outcome.survives ? 'success' : 'danger',
                    title: outcome.survives
                      ? `${value}: volta com 1 PV!`
                      : `${value}: continua caída`,
                    description: outcome.survives ? undefined : 'A Juíza decide o que acontece.',
                  });
                  if (outcome.survives) void save({ ...sheet, hp: 1, dying: false });
                }}
              />
              {rescued ? (
                <Button
                  label="Fortunate Son: levantar com 3 PV"
                  compact
                  variant="secondary"
                  disabled={!canEditPlay}
                  onPress={() => void save(rescued)}
                />
              ) : sheet.uses[FORTUNATE_SON_USE] ? (
                <AppText variant="small">Fortunate Son já usada neste combate.</AppText>
              ) : null}
            </View>
          </View>
        ) : null}
        <View style={row}>
          <Button
            label="Descansar no mato (1d3+1)"
            compact
            variant="secondary"
            disabled={!canEditPlay}
            onPress={() => void rest('mato')}
          />
          <Button
            label="Descansar na cama (1d6+2)"
            compact
            variant="secondary"
            disabled={!canEditPlay}
            onPress={() => void rest('cama')}
          />
        </View>
      </Card>

      <Card>
        <AppText variant="heading">Ataques · Defesa do alvo {defense}</AppText>
        <View style={row}>
          <Button
            label="−"
            compact
            variant="ghost"
            onPress={() => setDefense(Math.max(1, defense - 1))}
          />
          <AppText variant="number">{defense}</AppText>
          <Button
            label="+"
            compact
            variant="ghost"
            onPress={() => setDefense(Math.min(15, defense + 1))}
          />
        </View>
        <AppText variant="small">Cobertura do alvo</AppText>
        <ChipRow>
          {([0, 1, 2] as const).map((value) => (
            <Chip
              key={value}
              label={['Nenhuma', 'Parcial (+1 na Defesa)', 'Completa (+2 na Defesa)'][value]!}
              selected={cover === value}
              onPress={() => setCover(value)}
            />
          ))}
        </ChipRow>
        <AppText variant="small">Neste ataque</AppText>
        <ChipRow>
          <Chip
            role="checkbox"
            label="Alvo surpreso (−2 na Defesa)"
            selected={surprised}
            onPress={() => setSurprised(!surprised)}
          />
          <Chip
            role="checkbox"
            label="Mirou (+1, gasta 2 ações a mais)"
            selected={aimed}
            onPress={() => setAimed(!aimed)}
          />
          {sheet.weapons.some((entry) => sdsWeaponByKey.get(entry.key)?.closeAttack) ? (
            <Chip
              role="checkbox"
              label="Alvo perto"
              selected={close}
              onPress={() => setClose(!close)}
            />
          ) : null}
          {sheet.weapons.some((entry) => sdsWeaponByKey.get(entry.key)?.farDamage) ? (
            <Chip role="checkbox" label="Alvo longe" selected={far} onPress={() => setFar(!far)} />
          ) : null}
        </ChipRow>
        {sheet.weapons.map((weapon) => (
          <View key={weapon.id} style={{ gap: 4 }}>
            <Button
              variant="secondary"
              label={`${weapon.name} · ${weaponDamage(sheet, weapon, { far })}${weapon.broken ? ' (quebrada)' : ''}`}
              disabled={!canEditPlay || weapon.broken}
              onPress={() => void attack(weapon)}
            />
            <AppText variant="small">{bonusLine(weapon)}</AppText>
            {weapon.ammo !== null ? (
              <View style={row}>
                <AppText variant="small">
                  Tambor {weapon.loaded}/{weapon.ammo}
                </AppText>
                <Button
                  label="Recarregar"
                  compact
                  variant="ghost"
                  disabled={!canEditPlay || weapon.loaded >= weapon.ammo}
                  onPress={() => updateWeapon(reload(weapon))}
                />
              </View>
            ) : null}
          </View>
        ))}
        <Button
          variant="ghost"
          label={`Desarmado · ${weaponDamage(sheet, null)}`}
          disabled={!canEditPlay}
          onPress={() => void attack(null)}
        />
        <AppText variant="small">{bonusLine(null)}</AppText>
        <Button
          variant="secondary"
          label="Fim do combate"
          disabled={!canEditPlay}
          onPress={() => void finishCombat()}
        />
        <AppText variant="small">
          Fim do combate renova os usos por combate e rola a quebra das armas modificadas.
        </AppText>
      </Card>

      {last ? (
        <Card>
          <AppText variant="heading">{last.title}</AppText>
          {last.success !== null ? (
            <AppText style={{ color: last.success ? colors.success : colors.danger }}>
              {last.success ? 'Sucesso' : 'Falha'}
            </AppText>
          ) : null}
          <AppText variant="muted">{last.detail}</AppText>
          {pendingCrit !== null ? (
            <Button
              label={pendingCrit === 6 ? 'Confirmar o crítico' : 'Confirmar a falha crítica'}
              compact
              onPress={() => void confirm()}
            />
          ) : null}
          {pendingDamage ? (
            <Button label={`Rolar dano (${pendingDamage})`} compact onPress={() => void damage()} />
          ) : null}
        </Card>
      ) : null}

      <Card>
        <AppText variant="heading">Ajustes do teste</AppText>
        <AppText variant="small">
          Valem para os próximos testes, até você mudar. Ficam guardados neste aparelho.
        </AppText>
        <AppText variant="small">Alvo dos Antecedentes (7 é o padrão; a Juíza diz se muda)</AppText>
        <ChipRow>
          {[5, 6, 7, 8, 9, 10, 11].map((value) => (
            <Chip
              key={value}
              label={value === SDS_DEFAULT_TARGET ? `${value} (padrão)` : String(value)}
              selected={target === value}
              onPress={() =>
                changeSettings({ ...settings, target: value }, `Alvo dos testes: ${value}`)
              }
            />
          ))}
        </ChipRow>
        <AppText variant="small">Bônus ou penalidade da situação ou da reputação</AppText>
        <ChipRow>
          {[-2, -1, 0, 1, 2].map((value) => (
            <Chip
              key={value}
              label={value === 0 ? '0' : signed(value)}
              selected={situation === value}
              onPress={() =>
                changeSettings(
                  { ...settings, situation: value },
                  `Bônus da situação: ${value === 0 ? 0 : signed(value)}`,
                  'Volte para 0 quando a situação passar.',
                )
              }
            />
          ))}
        </ChipRow>
        <CheckRow
          label="Forçar a Rolagem"
          description="Alvo −1 neste teste, e a Juíza cria uma consequência ruim."
          checked={forced}
          onChange={setForced}
        />
        <Button
          label="Teste de Sorte (1d6: par = SIM)"
          compact
          variant="secondary"
          disabled={!canEditPlay}
          onPress={async () => {
            const value = (await rollDice('Teste de Sorte'))?.[0];
            if (value === undefined) return;
            setPendingCrit(null);
            setPendingDamage(null);
            setLast({
              title: `Teste de Sorte: ${luckTest(value) ? 'SIM' : 'NÃO'}`,
              detail: `1d6 ${value}. Par é SIM, ímpar é NÃO.`,
              success: null,
            });
          }}
        />
      </Card>

      <Card>
        <AppText variant="heading">Antecedentes</AppText>
        <AppText variant="small">1d6 + pontos contra o alvo escolhido acima.</AppText>
        {SDS_BACKGROUNDS.map((key) => (
          <View key={key} style={row}>
            <AppText style={{ minWidth: 96, flex: 1 }}>{sdsBackgroundLabels[key]}</AppText>
            <Pips
              label={sdsBackgroundLabels[key]}
              value={sheet.backgrounds[key]}
              onChange={
                canEditSheet
                  ? (value) =>
                      void saveScore(sdsBackgroundLabels[key], value, {
                        ...sheet,
                        backgrounds: { ...sheet.backgrounds, [key]: value },
                      })
                  : undefined
              }
            />
            <Button
              compact
              variant="secondary"
              label="Testar"
              accessibilityLabel={`Testar ${sdsBackgroundLabels[key]}`}
              disabled={!canEditPlay}
              onPress={() => testBackground(key)}
            />
          </View>
        ))}
      </Card>

      <Card>
        <AppText variant="heading">Atributos</AppText>
        <AppText variant="small">1d6 + atributo, sempre contra 7. Não dá para forçar.</AppText>
        {SDS_ATTRIBUTES.map((key) => (
          <View key={key} style={row}>
            <AppText style={{ minWidth: 96, flex: 1 }}>{sdsAttributeLabels[key]}</AppText>
            <Pips
              label={sdsAttributeLabels[key]}
              value={sheet.attributes[key]}
              onChange={
                canEditSheet
                  ? (value) =>
                      void saveScore(sdsAttributeLabels[key], value, {
                        ...sheet,
                        attributes: { ...sheet.attributes, [key]: value },
                      })
                  : undefined
              }
            />
            <Button
              compact
              variant="secondary"
              label="Testar"
              accessibilityLabel={`Testar ${sdsAttributeLabels[key]}`}
              disabled={!canEditPlay}
              onPress={() => testAttribute(key)}
            />
          </View>
        ))}
      </Card>

      <DefenseCard {...part} rollDice={rollDice} />
      <WeaponsCard {...part} />
    </>
  );
}

// ------------------------------------------------------------------------------------- Sina

function FateTab({
  sheet,
  save,
  canEditPlay,
  hpMax,
  lastTest,
  reroll,
  rollDice,
}: Shared & {
  hpMax: number;
  lastTest: { spec: TestSpec; label: string } | null;
  reroll: (index: number) => Promise<void>;
}) {
  const toast = useToast();
  return (
    <Card>
      <AppText variant="heading">Cartas de Sina</AppText>
      <AppText variant="small">
        Interpretou o Tormento de forma dramática? Com a permissão da Juíza, puxe uma carta. Máximo
        de 2 por sessão.
      </AppText>
      {sheet.fate.cards.length === 0 ? <AppText variant="muted">Nenhuma guardada.</AppText> : null}
      {sheet.fate.cards.length > 0 && !lastTest ? (
        <AppText variant="small">
          Para refazer um teste, role primeiro na aba Jogo: a carta refaz o último.
        </AppText>
      ) : null}
      {sheet.fate.cards.map((card, index) => (
        <View key={`${card.rank}-${card.suit}`} style={{ gap: 4 }}>
          <AppText variant="number">{cardLabel(card)}</AppText>
          <View style={row}>
            <Button
              label={lastTest ? `Refazer: ${lastTest.label}` : 'Refazer teste'}
              compact
              variant="secondary"
              disabled={!canEditPlay || !lastTest}
              onPress={() => void reroll(index)}
            />
            <Button
              label="Reduzir 1d6 do meu dano"
              compact
              variant="secondary"
              disabled={!canEditPlay}
              onPress={async () => {
                const value = (await rollDice('Carta de Sina: reduzir dano'))?.[0];
                if (value === undefined) return;
                const result = fateReduceDamage(sheet, index, value, hpMax);
                void save(result.sheet);
                toast({
                  tone: 'success',
                  title: `Carta usada: ${result.restored} PV de volta`,
                  description: `PV ${result.sheet.hp}/${hpMax}.`,
                });
              }}
            />
            <Button
              label="Para uma companheira"
              compact
              variant="ghost"
              disabled={!canEditPlay}
              onPress={async () => {
                const value = (
                  await rollDice('Carta de Sina: reduzir dano de uma companheira')
                )?.[0];
                if (value === undefined) return;
                void save(spendFate(sheet, index));
                toast({
                  tone: 'info',
                  title: `A companheira reduz ${value} do dano`,
                  description: 'Ela tira esse valor na ficha dela.',
                });
              }}
            />
          </View>
        </View>
      ))}
      <AppText variant="small">
        Puxadas nesta sessão: {sheet.fate.drawnThisSession}/2. As cartas também valem na aba Duelo.
      </AppText>
      <View style={row}>
        <Button
          label="Puxar Carta de Sina"
          disabled={!canEditPlay || !canDrawFate(sheet)}
          onPress={() => void save(drawFate(sheet, randomCard(sheet.fate.cards)))}
        />
        <Button
          label="Fim da sessão"
          variant="secondary"
          disabled={!canEditPlay}
          onPress={() => void save(endSession(sheet))}
        />
      </View>
      <AppText variant="small">
        Fim da sessão: as cartas voltam ao baralho e os usos por sessão das habilidades recomeçam.
      </AppText>
    </Card>
  );
}

// --------------------------------------------------------------------------------- Evolução

function GrowthTab({
  sheet,
  save,
  tryAction,
  canEditPlay,
  rollDice,
  xpPerLevel,
  extra,
}: Shared & { xpPerLevel: number; extra: readonly string[] }) {
  const toast = useToast();
  const questions = [...SDS_XP_QUESTIONS, ...extra];
  const [answers, setAnswers] = useState<boolean[]>(() => questions.map(() => false));
  const [abilityKey, setAbilityKey] = useState('');
  const [maneuver, setManeuver] = useState('');
  const available = sdsAvailableAbilities(sheet);
  const maneuvers = sdsAvailableManeuvers(sheet);
  const chosen = available.find((item) => item.key === abilityKey);

  return (
    <Card>
      <AppText variant="heading">XP do fim da sessão</AppText>
      {questions.map((question, index) => (
        <CheckRow
          key={question}
          label={question}
          checked={answers[index] ?? false}
          onChange={(checked) =>
            setAnswers(answers.map((value, position) => (position === index ? checked : value)))
          }
        />
      ))}
      <View style={row}>
        <Button
          label={`Somar XP (${xpFromAnswers(answers)})`}
          disabled={!canEditPlay}
          onPress={() => {
            const gained = xpFromAnswers(answers);
            void save({ ...sheet, xp: sheet.xp + gained });
            setAnswers(questions.map(() => false));
            toast({ tone: 'success', title: `+${gained} XP` });
          }}
        />
        <Button
          label={sdsLevelRequirement(sheet, xpPerLevel) || 'Subir de nível'}
          variant="secondary"
          disabled={!canEditPlay || !canLevelUp(sheet, xpPerLevel)}
          onPress={() => tryAction(() => levelUp(sheet, xpPerLevel))}
        />
      </View>
      <AppText variant="small">
        {SDS_HOUSE_RULES.levelUp} XP por nível nesta mesa: {xpPerLevel} × nível atual.
      </AppText>

      {sheet.pendingAttributePoints ? (
        <View style={{ gap: 6 }}>
          <AppText>Ponto de atributo do nível ({sheet.pendingAttributePoints})</AppText>
          <View style={row}>
            {SDS_ATTRIBUTES.map((key) => (
              <Button
                key={key}
                compact
                variant="secondary"
                label={
                  sheet.attributes[key] >= SDS_MAX_SCORE
                    ? `${sdsAttributeLabels[key]} no máximo`
                    : `+1 ${sdsAttributeLabels[key]}`
                }
                disabled={!canEditPlay || sheet.attributes[key] >= SDS_MAX_SCORE}
                onPress={async () => {
                  if (key !== 'fisico') return tryAction(() => spendAttributePoint(sheet, key));
                  const value = (await rollDice('PV do novo ponto de Físico (1d6+2)'))?.[0];
                  if (value !== undefined)
                    tryAction(() => spendAttributePoint(sheet, key, hpRollFromD6(value)));
                }}
              />
            ))}
          </View>
          <AppText variant="small">Físico rola 1d6+2 de PV na hora.</AppText>
        </View>
      ) : null}

      {sheet.pendingAbilityPicks ? (
        <View style={{ gap: 6 }}>
          <AppText>Nova habilidade ({sheet.pendingAbilityPicks})</AppText>
          <View style={row}>
            {available.map((ability) => (
              <Chip
                key={ability.key}
                label={ability.name}
                selected={abilityKey === ability.key}
                onPress={() => {
                  setAbilityKey(ability.key);
                  setManeuver('');
                }}
              />
            ))}
          </View>
          {chosen ? <AppText variant="small">{chosen.text}</AppText> : null}
          {chosen?.repeatable ? (
            <View style={row}>
              {maneuvers.map((item) => (
                <Chip
                  key={item.key}
                  label={item.name}
                  selected={maneuver === item.key}
                  onPress={() => setManeuver(item.key)}
                />
              ))}
            </View>
          ) : null}
          <Button
            label="Aprender"
            disabled={
              !canEditPlay ||
              !chosen ||
              Boolean(chosen.repeatable && !maneuvers.some((item) => item.key === maneuver))
            }
            onPress={() => {
              tryAction(() => addAbility(sheet, abilityKey, maneuver));
              setAbilityKey('');
              setManeuver('');
            }}
          />
        </View>
      ) : null}
    </Card>
  );
}

// ------------------------------------------------------------------------------------ Duelo

function CardFace({ label }: { label: string | null }) {
  return (
    <View
      style={{
        minWidth: 44,
        paddingVertical: 10,
        paddingHorizontal: 6,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: label ? colors.card : colors.sunken,
        alignItems: 'center',
      }}
    >
      <AppText variant="number">{label ?? '?'}</AppText>
    </View>
  );
}

function DuelTab({ sheet, save, canEditPlay }: Shared) {
  const toast = useToast();
  const [opponent, setOpponent] = useState('');
  const [bet, setBet] = useState('Revólver (tiro de desarme)');
  const [useFate, setUseFate] = useState(sheet.fate.cards.length === 2);
  const [duel, setDuel] = useState<SdsDuel | null>(null);
  const result = duel?.revealed ? duelWinner(duel.mine, duel.theirs, duel.board) : null;

  return (
    <Card>
      <AppText variant="heading">Duelo ao pôr do sol</AppText>
      <AppText variant="small">
        Poker Texas Hold’em: 2 cartas para cada duelista e 5 na mesa. A Juíza decide o momento do
        duelo. As apostas vão das partes menos vitais às mais importantes.
      </AppText>
      <AppText variant="small">{SDS_DUEL_HELP}</AppText>
      <AppText variant="small">Da mão mais forte para a mais fraca:</AppText>
      {SDS_HAND_RANKING.map((hand, index) => (
        <AppText key={hand.name} variant="small">
          {index + 1}. {hand.name}: {hand.example}
        </AppText>
      ))}
      {!duel ? (
        <>
          <Field label="Oponente" value={opponent} onChangeText={setOpponent} maxLength={120} />
          <Field
            label="Aposta (onde o tiro vai acertar)"
            value={bet}
            onChangeText={setBet}
            maxLength={80}
          />
          <CheckRow
            label="Usar minhas 2 Cartas de Sina (podem ser trocadas)"
            checked={useFate && sheet.fate.cards.length === 2}
            disabled={sheet.fate.cards.length < 2}
            onChange={setUseFate}
          />
          <Button
            label="Embaralhar e dar as cartas"
            disabled={!canEditPlay}
            onPress={() =>
              setDuel(startDuel(useFate && sheet.fate.cards.length === 2 ? sheet.fate.cards : []))
            }
          />
        </>
      ) : (
        <>
          <AppText variant="eyebrow">{opponent.trim() || 'Oponente'}</AppText>
          <View style={row}>
            {duel.theirs.map((card) => (
              <CardFace
                key={`${card.rank}-${card.suit}`}
                label={duel.revealed ? cardLabel(card) : null}
              />
            ))}
          </View>
          <AppText variant="eyebrow">Mesa · aposta: {bet || '—'}</AppText>
          <View style={row}>
            {duel.board.map((card, index) => (
              <CardFace
                key={`${card.rank}-${card.suit}`}
                label={index < duel.shown ? cardLabel(card) : null}
              />
            ))}
          </View>
          <AppText variant="eyebrow">Suas cartas</AppText>
          <View style={row}>
            {duel.mine.map((card, index) => (
              <View key={`${card.rank}-${card.suit}`} style={{ alignItems: 'center', gap: 4 }}>
                <CardFace label={cardLabel(card)} />
                {duel.usedFate && !duel.revealed ? (
                  <Button
                    label="Trocar"
                    compact
                    variant="ghost"
                    onPress={() => setDuel(swapDuelCard(duel, index))}
                  />
                ) : null}
              </View>
            ))}
          </View>
          {result ? (
            <View style={{ gap: 4 }}>
              <AppText
                variant="heading"
                style={{
                  color:
                    result.result > 0
                      ? colors.success
                      : result.result < 0
                        ? colors.danger
                        : colors.fg,
                }}
              >
                {result.result > 0
                  ? 'Você vence o duelo'
                  : result.result < 0
                    ? 'O oponente vence o duelo'
                    : 'Empate'}
              </AppText>
              <AppText variant="small">
                Sua mão: {sdsPokerHandLabels[result.first.name]} (
                {result.first.cards.map(cardLabel).join(' ')}). Oponente:{' '}
                {sdsPokerHandLabels[result.second.name]} (
                {result.second.cards.map(cardLabel).join(' ')}). Aposta: {bet}.
              </AppText>
            </View>
          ) : null}
          <View style={row}>
            {!duel.revealed ? (
              <Button
                label={
                  duel.shown < 5
                    ? `Puxar a ${duel.shown === 3 ? 'quarta' : 'quinta'} carta`
                    : 'Revelar as cartas'
                }
                compact
                onPress={() => setDuel(advanceDuel(duel))}
              />
            ) : null}
            {!duel.revealed ? (
              <Button
                label="Correr do duelo"
                compact
                variant="danger"
                disabled={!canEditPlay}
                onPress={() => {
                  void save(fleeDuel(sheet, opponent));
                  setDuel(null);
                  toast({
                    tone: 'warning',
                    title: 'Você correu do duelo',
                    description:
                      'Tiro no revólver: a ferida é na honra. −1 em todos os testes contra esse oponente.',
                  });
                }}
              />
            ) : null}
            <Button label="Novo duelo" compact variant="secondary" onPress={() => setDuel(null)} />
          </View>
        </>
      )}
    </Card>
  );
}

// ------------------------------------------------------------------------- Montaria e bolsa

function MountTab({
  sheet,
  save,
  tryAction,
  canEditPlay,
  canEditSheet,
  characterId,
  rollDice,
}: Shared) {
  const toast = useToast();
  const mount = sheet.mount;
  const mountImage = useSignedImage(mount.imagePath);
  const stats = mountDerived(mount);
  const [amount, setAmount] = useState('');
  const [item, setItem] = useState('');
  const [search, setSearch] = useState('');
  const [mountName, setMountName] = useState(mount.name);
  const [mountKind, setMountKind] = useState(mount.kind);
  const [savingMount, setSavingMount] = useState(false);
  const mountDirty = mountName.trim() !== mount.name || mountKind.trim() !== mount.kind;
  useUnsavedWork(canEditPlay && mount.has && (mountDirty || savingMount));
  useUnsavedWork(item.trim().length > 0);
  const query = search.trim().toLowerCase();
  const shop = query
    ? sdsShopItems()
        .filter((entry) => entry.name.toLowerCase().includes(query))
        .slice(0, 8)
    : [];
  const setMount = (patch: Partial<SdsSheet['mount']>) =>
    void save({ ...sheet, mount: { ...mount, ...patch } });
  const cents = Math.round(Number(amount.replace(',', '.')) * 100);
  const validAmount = Number.isFinite(cents) && cents > 0;

  return (
    <>
      <Card>
        <AppText variant="heading">Montaria</AppText>
        {mount.has ? (
          <>
            {mountImage ? (
              <Image
                source={{ uri: mountImage }}
                accessibilityLabel={`Foto de ${mount.name || 'a montaria'}`}
                style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 8 }}
                resizeMode="cover"
              />
            ) : null}
            {canEditSheet ? (
              <ImageUploadButtons
                preset="portrait"
                label="Enviar foto da montaria"
                currentPath={mount.imagePath}
                pathFor={(fileName) => characterPortraitPath(characterId, `montaria-${fileName}`)}
                apply={async (imagePath) => {
                  if (!(await save({ ...sheet, mount: { ...mount, imagePath } })))
                    throw new Error('A ficha não foi salva. Tente de novo.');
                }}
                onDone={() => toast({ tone: 'success', title: 'Foto da montaria atualizada.' })}
              />
            ) : null}
            <AppText>
              {mount.name || 'Sem nome'}
              {mount.kind ? ` · ${mount.kind}` : ''}
            </AppText>
            <AppText>
              Potência {stats.potencia} · Vigor {stats.vigor} · Defesa {stats.defense} · Dano{' '}
              {stats.damage}
            </AppText>
            <View style={row}>
              <AppText>
                Vida {mount.life}/{stats.lifeMax}
              </AppText>
              <Button
                label="−1"
                compact
                variant="ghost"
                disabled={!canEditPlay}
                onPress={() => setMount({ life: mount.life - 1 })}
              />
              <Button
                label="+1"
                compact
                variant="ghost"
                disabled={!canEditPlay || mount.life >= stats.lifeMax}
                onPress={() => setMount({ life: Math.min(stats.lifeMax, mount.life + 1) })}
              />
            </View>
            <AppText>Fidelidade {mount.loyalty}/4</AppText>
            <View style={row}>
              {[0, 1, 2, 3, 4].map((level) => (
                <Chip
                  key={level}
                  label={String(level)}
                  selected={mount.loyalty === level}
                  disabled={!canEditPlay}
                  onPress={() => setMount({ loyalty: level })}
                />
              ))}
            </View>
            {SDS_LOYALTY.map((entry) => (
              <AppText
                key={entry.level}
                variant="small"
                style={{ color: entry.level <= mount.loyalty ? colors.fg : colors.fgMuted }}
              >
                {entry.level}. {entry.text}
              </AppText>
            ))}
            <AppText variant="small">{SDS_HOUSE_RULES.mount}</AppText>
          </>
        ) : (
          <>
            <AppText variant="muted">Sem montaria.</AppText>
            <Button
              label="Tenho uma montaria"
              compact
              variant="secondary"
              disabled={!canEditPlay}
              onPress={() => setMount({ has: true })}
            />
          </>
        )}
      </Card>

      {mount.has ? (
        <Card>
          <AppText variant="heading">Montar a montaria</AppText>
          <Field label="Nome" value={mountName} onChangeText={setMountName} maxLength={80} />
          <Field
            label="Tipo (ex.: cavalo, mula)"
            value={mountKind}
            onChangeText={setMountKind}
            maxLength={40}
          />
          <Button
            label="Salvar nome e tipo"
            compact
            variant="secondary"
            disabled={!canEditPlay || !mountDirty || savingMount}
            onPress={() => {
              setSavingMount(true);
              void save({
                ...sheet,
                mount: { ...mount, name: mountName.trim(), kind: mountKind.trim() },
              }).finally(() => setSavingMount(false));
            }}
          />
          <AppText>
            Distribua {SDS_MOUNT_POINTS} pontos ({mount.potencia + mount.vigor}/{SDS_MOUNT_POINTS})
          </AppText>
          {(['potencia', 'vigor'] as const).map((key) => (
            <View key={key} style={row}>
              <AppText style={{ width: 80 }}>{key === 'potencia' ? 'Potência' : 'Vigor'}</AppText>
              {[0, 1, 2, 3].map((value) => (
                <Chip
                  key={value}
                  label={String(value)}
                  selected={mount[key] === value}
                  disabled={!canEditPlay}
                  onPress={() => tryAction(() => setMountPoints(sheet, key, value))}
                />
              ))}
            </View>
          ))}
          <AppText variant="small">
            Vida (1d6+6 por Vigor):{' '}
            {mount.lifeRolls.length
              ? `${mount.lifeRolls.join(' + ')} = ${mount.lifeRolls.reduce((a, b) => a + b, 0)}`
              : '—'}
          </AppText>
          <Button
            label={mount.lifeRolls.length ? 'Rolar a vida de novo' : 'Rolar a vida'}
            compact
            disabled={!canEditPlay || mount.vigor === 0}
            onPress={async () => {
              const values = await rollDice('Vida da montaria (1d6+6 por Vigor)', mount.vigor);
              if (values) void save(rollMountLife(sheet, () => values.shift()!));
            }}
          />
          <Button
            label="Não tenho mais montaria"
            compact
            variant="ghost"
            disabled={!canEditPlay}
            onPress={() => setMount({ has: false })}
          />
        </Card>
      ) : null}

      <Card>
        <AppText variant="heading">Bolsa · {money(sheet.moneyCents)}</AppText>
        <Field
          label="Valor em dólares"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          placeholder="Ex.: 2,50"
        />
        <View style={row}>
          <Button
            label="Gastar"
            compact
            variant="secondary"
            disabled={!canEditPlay || !validAmount}
            onPress={() => {
              void save({ ...sheet, moneyCents: sheet.moneyCents - cents });
              setAmount('');
            }}
          />
          <Button
            label="Receber"
            compact
            variant="secondary"
            disabled={!canEditPlay || !validAmount}
            onPress={() => {
              void save({ ...sheet, moneyCents: sheet.moneyCents + cents });
              setAmount('');
            }}
          />
        </View>
      </Card>

      <Card>
        <AppText variant="heading">Equipamento</AppText>
        {sdsPossessions(sheet)
          .filter((entry) => entry.kind === 'arma')
          .map((entry, index) => (
            <View key={`arma-${entry.name}-${index}`} style={{ gap: 2 }}>
              <AppText>{entry.name}</AppText>
              <AppText variant="small">arma · {entry.detail} · na aba Jogo</AppText>
            </View>
          ))}
        {sheet.equipment.length === 0 && sheet.weapons.length === 0 ? (
          <AppText variant="muted">Nada anotado.</AppText>
        ) : null}
        {sheet.equipment.map((entry, index) => (
          <View key={`${entry.name}-${index}`} style={row}>
            <AppText style={{ flex: 1 }}>
              {entry.quantity > 1 ? `${entry.quantity}× ` : ''}
              {entry.name}
            </AppText>
            <Button
              label="Tirar"
              compact
              variant="ghost"
              disabled={!canEditPlay}
              onPress={() =>
                void save({
                  ...sheet,
                  equipment: sheet.equipment.filter((_, position) => position !== index),
                })
              }
            />
          </View>
        ))}
        <Field label="Novo item" value={item} onChangeText={setItem} maxLength={120} />
        <Button
          label="Anotar item"
          compact
          disabled={!canEditPlay || !item.trim()}
          onPress={() => {
            void save({
              ...sheet,
              equipment: [...sheet.equipment, { name: item.trim(), quantity: 1, notes: '' }],
            });
            setItem('');
          }}
        />
        <AppText variant="heading">Loja</AppText>
        <Field
          label="Procurar item da loja"
          value={search}
          onChangeText={setSearch}
          placeholder="Ex.: corda, whisky, sela"
        />
        {query && shop.length === 0 ? (
          <AppText variant="muted">Nenhum item com esse nome.</AppText>
        ) : null}
        {shop.map((entry) => {
          const price = Math.round(entry.price! * 100);
          const affordable = sdsCanAfford(sheet, price);
          return (
            <View key={entry.name} style={row}>
              <AppText style={{ flex: 1 }}>
                {entry.name} · {money(price)}
              </AppText>
              <Button
                label={affordable ? 'Comprar' : 'Sem dinheiro'}
                compact
                variant="secondary"
                disabled={!canEditPlay || !affordable}
                onPress={() => {
                  try {
                    void save(buyShopItem(sheet, entry.name));
                    toast({ tone: 'success', title: `Comprou ${entry.name}` });
                  } catch (error) {
                    toast({ tone: 'warning', title: (error as Error).message });
                  }
                }}
              />
            </View>
          );
        })}
        <AppText variant="small">
          Itens de preço variável (cavalo, ferreiro, etc.) você combina com a Juíza e anota acima.
        </AppText>
      </Card>
    </>
  );
}
