import {
  characterPortraitPath,
  mirrorHealthResource,
  saveCharacterSheet,
  setCharacterPortrait,
  signedMediaUrls,
} from '@codexveil/database';
import {
  FORTUNATE_SON_USE,
  SDS_ABILITIES,
  SDS_ATTRIBUTES,
  SDS_BACKGROUNDS,
  SDS_CRITICAL_FAIL,
  SDS_CRITICAL_HIT,
  SDS_DEFAULT_TARGET,
  SDS_HOUSE_RULES,
  SDS_LOYALTY,
  SDS_MANEUVERS,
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
  attackBonus,
  canDrawFate,
  canLevelUp,
  cardLabel,
  confirmCritical,
  createDeck,
  damageTotal,
  deathRoll,
  defaultRandom,
  defenseItemBreaks,
  drawFate,
  endCombat,
  endSession,
  fateReduceDamage,
  formatBreakdown,
  fire,
  fortunateSon,
  hpRollFromD6,
  levelUp,
  mountDerived,
  parseDamage,
  parseSdsCampaignRules,
  reload,
  reputationLabel,
  resolveAttack,
  resolveAttributeTest,
  resolveTest,
  restHealing,
  sdsAbilityByKey,
  sdsAttributeLabels,
  sdsBackgroundLabels,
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
  type SdsSheet,
  type SdsWeaponEntry,
  SDS_DRUNK_STATE,
  SDS_DUEL_HELP,
  SDS_HAND_RANKING,
} from '@codexveil/rpg-systems/som-das-seis';
import { useEffect, useState, type ReactNode } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { CheckRow, Chip } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { HealthBar } from '@/components/ui/health-bar';
import { ImageUploadButtons } from '@/components/ui/image-upload';
import { AppText, Card } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/segmented';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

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
  | { kind: 'background'; key: SdsBackground; target: number; forced: boolean }
  | { kind: 'attribute'; key: SdsAttribute };
type Tab = 'jogo' | 'sina' | 'duelo' | 'evolucao' | 'montaria' | 'ficha';

const row = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 } as const;

/**
 * Ficha de O Som das Seis no app. Abas: Jogo (PV, morte, descanso, testes, ataques com munição e
 * fim do combate), Sina (Cartas de Sina e fim da sessão), Evolução (XP e subida de nível),
 * Montaria e bolsa, e Ficha (habilidades, Tormento, reputação). As rolagens são locais. O duelo de
 * poker, o catálogo de compras e a Fronteira ficam no site.
 */
export function SomDasSeisMobileSheet({
  character,
  sheet: initial,
  campaignId,
  canEditPlay,
  canEditSheet = false,
  portraitPath = null,
  portraitUrl = null,
  onReload,
  footer,
}: {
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
}) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('jogo');
  const [sheet, setSheet] = useState(initial);
  const [version, setVersion] = useState(character.version);
  const [rulesData, setRulesData] = useState<unknown>(null);
  const rules = parseSdsCampaignRules(rulesData ?? {});
  const derived = sdsDerived(sheet, rules.backgroundPoints);
  const breakdown = sdsDerivedBreakdown(sheet);
  const [last, setLast] = useState<Last | null>(null);
  const [lastTest, setLastTest] = useState<TestSpec | null>(null);

  /** Rola um teste e guarda como foi feito (a Carta de Sina refaz o mesmo). */
  const runTest = (spec: TestSpec, note = '') => {
    if (spec.kind === 'background') {
      const result = resolveTest({
        roll: defaultRandom(6),
        bonus: sheet.backgrounds[spec.key] - (sheet.drunk ? 1 : 0),
        target: spec.target,
        forced: spec.forced,
      });
      setLast({
        title: `${sdsBackgroundLabels[spec.key]}${result.forced ? ' (forçado)' : ''}${note}`,
        detail: `1d6 ${result.roll} + ${result.bonus} = ${result.total} contra ${result.target}`,
        success: result.success,
      });
    } else {
      const result = resolveAttributeTest(defaultRandom(6), sheet.attributes[spec.key]);
      setLast({
        title: `${sdsAttributeLabels[spec.key]}${note}`,
        detail: `1d6 ${result.roll} + ${result.bonus} = ${result.total} contra ${result.target}`,
        success: result.success,
      });
    }
    setLastTest(spec);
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
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ padding: spacing[4], gap: spacing[4] }}
    >
      <Card ornate>
        {portraitUrl || canEditSheet ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {portraitUrl ? (
              <Image
                source={{ uri: portraitUrl }}
                accessibilityLabel={`Foto de ${character.name}`}
                style={{ width: 72, height: 72, borderRadius: 36 }}
              />
            ) : null}
            {canEditSheet ? (
              <View style={{ flex: 1 }}>
                <ImageUploadButtons
                  preset="portrait"
                  label="Enviar foto"
                  currentPath={portraitPath}
                  pathFor={(fileName) => characterPortraitPath(character.id, fileName)}
                  apply={async (path) =>
                    setVersion(await setCharacterPortrait(getSupabase(), character.id, path))
                  }
                  onDone={() => {
                    toast({ tone: 'success', title: 'Foto atualizada.' });
                    onReload?.();
                  }}
                />
              </View>
            ) : null}
          </View>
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
        options={[
          { value: 'jogo', label: 'Jogo' },
          { value: 'sina', label: 'Sina' },
          { value: 'duelo', label: 'Duelo' },
          { value: 'evolucao', label: 'Evolução' },
          { value: 'montaria', label: 'Montaria e bolsa' },
          { value: 'ficha', label: 'Ficha' },
        ]}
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
          reroll={(index) => {
            if (!lastTest) return;
            runTest(lastTest, ' · Carta de Sina');
            void save(spendFate(sheet, index));
            setTab('jogo');
          }}
        />
      ) : null}
      {tab === 'evolucao' ? (
        <GrowthTab {...shared} xpPerLevel={rules.xpPerLevel} extra={rules.extraXpQuestions} />
      ) : null}
      {tab === 'duelo' ? <DuelTab {...shared} /> : null}
      {tab === 'montaria' ? <MountTab {...shared} /> : null}
      {tab === 'ficha' ? <InfoTab sheet={sheet} /> : null}
      {footer}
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
  hpMax,
  last,
  setLast,
  runTest,
}: Shared & {
  hpMax: number;
  last: Last | null;
  setLast: (next: Last | null) => void;
  runTest: (spec: TestSpec) => void;
}) {
  const toast = useToast();
  const [target, setTarget] = useState(SDS_DEFAULT_TARGET);
  const [forced, setForced] = useState(false);
  const [defense, setDefense] = useState(5);
  const [pendingCrit, setPendingCrit] = useState<number | null>(null);

  const testBackground = (key: SdsBackground) => {
    setPendingCrit(null);
    runTest({ kind: 'background', key, target, forced });
    setForced(false);
  };
  const testAttribute = (key: SdsAttribute) => {
    setPendingCrit(null);
    runTest({ kind: 'attribute', key });
  };

  const attack = (weapon: SdsWeaponEntry | null) => {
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
    const result = resolveAttack({
      roll: defaultRandom(6),
      attackBonus: attackBonus(sheet, weapon),
      targetDefense: defense,
    });
    let detail = `1d6 ${result.roll} + ${result.bonus} = ${result.total} contra Defesa ${result.defense}`;
    if (result.hit) {
      const formula = weaponDamage(sheet, weapon);
      const parsed = parseDamage(formula);
      if (parsed) {
        const values = Array.from({ length: parsed.count }, () => defaultRandom(6));
        detail += ` · dano ${formula} = ${damageTotal(parsed, values)}`;
      }
    }
    if (result.naturalOne) detail += ' · 1 no dado: falha';
    setPendingCrit(result.criticalCandidate || result.fumbleCandidate ? result.roll : null);
    setLast({ title: `Ataque · ${weapon?.name ?? 'Desarmado'}`, detail, success: result.hit });
    if (afterShot !== sheet) void save(afterShot);
  };

  const confirm = () => {
    if (pendingCrit === null) return;
    const second = defaultRandom(6);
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
    const table = defaultRandom(6);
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

  const finishCombat = () => {
    let next = endCombat(sheet);
    const notes: string[] = [];
    next = {
      ...next,
      weapons: next.weapons.map((entry) => {
        if (entry.broken || !entry.mods.some((mod) => mod !== 'aparencia')) return entry;
        if (!weaponBreaks(entry, defaultRandom(6))) return entry;
        notes.push(`${entry.name} quebrou (conserto $500).`);
        return { ...entry, broken: true };
      }),
    };
    if (sheet.defenseItem && defenseItemBreaks(sheet.defenseItem, defaultRandom(6))) {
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

  const rest = (place: 'mato' | 'cama') => {
    const heal = restHealing(sheet, place, defaultRandom(6));
    const hp = Math.min(hpMax, sheet.hp + heal);
    void save({ ...sheet, hp, dying: hp <= 0 });
    toast({ tone: 'success', title: `Recuperou ${heal} PV` });
  };

  const setHp = (hp: number) => void save({ ...sheet, hp, dying: hp <= 0 });
  const rescued = fortunateSon(sheet);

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
          <Chip
            role="checkbox"
            label={`${SDS_DRUNK_STATE.label} (${SDS_DRUNK_STATE.effect})`}
            selected={sheet.drunk}
            disabled={!canEditPlay}
            onPress={() => void save({ ...sheet, drunk: !sheet.drunk })}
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
                onPress={() => {
                  const value = defaultRandom(6);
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
            onPress={() => rest('mato')}
          />
          <Button
            label="Descansar na cama (1d6+2)"
            compact
            variant="secondary"
            disabled={!canEditPlay}
            onPress={() => rest('cama')}
          />
        </View>
      </Card>

      <Card>
        <AppText variant="heading">Testes · alvo {target}</AppText>
        <View style={row}>
          <Button
            label="−"
            compact
            variant="ghost"
            onPress={() => setTarget(Math.max(2, target - 1))}
          />
          <AppText variant="number">{target}</AppText>
          <Button
            label="+"
            compact
            variant="ghost"
            onPress={() => setTarget(Math.min(12, target + 1))}
          />
          <Chip
            role="checkbox"
            label="Forçar a rolagem (−1 no alvo)"
            selected={forced}
            onPress={() => setForced(!forced)}
          />
        </View>
        <AppText variant="small">Antecedentes (a Juíza define o alvo; 7 por padrão)</AppText>
        <View style={row}>
          {SDS_BACKGROUNDS.map((key) => (
            <Button
              key={key}
              compact
              variant="secondary"
              label={`${sdsBackgroundLabels[key]} +${sheet.backgrounds[key]}`}
              disabled={!canEditPlay}
              onPress={() => testBackground(key)}
            />
          ))}
        </View>
        <AppText variant="small">Atributos (sempre contra 7, sem forçar)</AppText>
        <View style={row}>
          {SDS_ATTRIBUTES.map((key) => (
            <Button
              key={key}
              compact
              variant="secondary"
              label={`${sdsAttributeLabels[key]} +${sheet.attributes[key]}`}
              disabled={!canEditPlay}
              onPress={() => testAttribute(key)}
            />
          ))}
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
        {sheet.weapons.map((weapon) => (
          <View key={weapon.id} style={{ gap: 4 }}>
            <Button
              variant="secondary"
              label={`${weapon.name} · ${weaponDamage(sheet, weapon)}${weapon.broken ? ' (quebrada)' : ''}`}
              disabled={!canEditPlay || weapon.broken}
              onPress={() => attack(weapon)}
            />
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
          onPress={() => attack(null)}
        />
        <Button
          variant="secondary"
          label="Fim do combate"
          disabled={!canEditPlay}
          onPress={finishCombat}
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
              onPress={confirm}
            />
          ) : null}
        </Card>
      ) : null}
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
}: Shared & {
  hpMax: number;
  lastTest: { spec: TestSpec; label: string } | null;
  reroll: (index: number) => void;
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
              onPress={() => reroll(index)}
            />
            <Button
              label="Reduzir 1d6 do meu dano"
              compact
              variant="secondary"
              disabled={!canEditPlay}
              onPress={() => {
                const result = fateReduceDamage(sheet, index, defaultRandom(6), hpMax);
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
              onPress={() => {
                const value = defaultRandom(6);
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
        Puxadas nesta sessão: {sheet.fate.drawnThisSession}/2. As cartas também valem no Duelo (no
        site).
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
  xpPerLevel,
  extra,
}: Shared & { xpPerLevel: number; extra: readonly string[] }) {
  const toast = useToast();
  const questions = [...SDS_XP_QUESTIONS, ...extra];
  const [answers, setAnswers] = useState<boolean[]>(() => questions.map(() => false));
  const [abilityKey, setAbilityKey] = useState('');
  const [maneuver, setManeuver] = useState('');
  const chosen = sdsAbilityByKey.get(abilityKey);
  const available = SDS_ABILITIES.filter(
    (ability) => ability.repeatable || !sheet.abilities.some((entry) => entry.key === ability.key),
  );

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
          label="Subir de nível"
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
                label={`+1 ${sdsAttributeLabels[key]}`}
                disabled={!canEditPlay}
                onPress={() =>
                  tryAction(() =>
                    key === 'fisico'
                      ? spendAttributePoint(sheet, key, hpRollFromD6(defaultRandom(6)))
                      : spendAttributePoint(sheet, key),
                  )
                }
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
              {SDS_MANEUVERS.map((item) => (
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
            disabled={!canEditPlay || !abilityKey || Boolean(chosen?.repeatable && !maneuver)}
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

function MountTab({ sheet, save, tryAction, canEditPlay, canEditSheet, characterId }: Shared) {
  const toast = useToast();
  const mount = sheet.mount;
  const mountImage = useSignedImage(mount.imagePath);
  const stats = mountDerived(mount);
  const [amount, setAmount] = useState('');
  const [item, setItem] = useState('');
  const [search, setSearch] = useState('');
  const [mountName, setMountName] = useState(mount.name);
  const [mountKind, setMountKind] = useState(mount.kind);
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
            disabled={!canEditPlay || (mountName === mount.name && mountKind === mount.kind)}
            onPress={() => setMount({ name: mountName.trim(), kind: mountKind.trim() })}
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
            onPress={() => void save(rollMountLife(sheet))}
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

// ------------------------------------------------------------------------------------ Ficha

function InfoTab({ sheet }: { sheet: SdsSheet }) {
  return (
    <>
      <Card>
        <AppText variant="heading">Habilidades</AppText>
        {sheet.abilities.length === 0 ? <AppText variant="muted">Nenhuma.</AppText> : null}
        {sheet.abilities.map((entry, index) => {
          const ability = sdsAbilityByKey.get(entry.key);
          const maneuver = SDS_MANEUVERS.find((item) => item.key === entry.maneuver);
          return (
            <View key={`${entry.key}-${index}`} style={{ gap: 2 }}>
              <AppText>
                {ability?.name ?? entry.key}
                {entry.maneuver ? ` · ${maneuver?.name ?? entry.maneuver}` : ''}
                {ability?.limit ? ` (${ability.limit})` : ''}
              </AppText>
              {ability ? <AppText variant="small">{ability.summary}</AppText> : null}
            </View>
          );
        })}
      </Card>
      <Card>
        <AppText variant="heading">Tormento</AppText>
        <AppText>{sheet.torment.text || 'Sem Tormento anotado.'}</AppText>
        {sheet.torment.redeemed ? <AppText variant="small">Redimido.</AppText> : null}
      </Card>
      <Card>
        <AppText variant="heading">Reputação e recompensa</AppText>
        <AppText>
          {reputationLabel(sheet.reputation.value)}
          {sheet.reputation.name ? ` · ${sheet.reputation.name}` : ''}
        </AppText>
        <AppText>Recompensa pela cabeça: ${sheet.bounty}</AppText>
        {sheet.crimes.length ? (
          <AppText variant="small">Crimes: {sheet.crimes.join(', ')}</AppText>
        ) : null}
        {sheet.dishonor.length ? (
          <AppText variant="small">Fugiu de duelo contra: {sheet.dishonor.join(', ')}</AppText>
        ) : null}
      </Card>
    </>
  );
}
