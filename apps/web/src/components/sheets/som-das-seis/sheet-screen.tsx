'use client';

import { sheetTabs, type SheetTab } from '@codexveil/rpg-systems';
import { mirrorHealthResource, saveCharacterSheet, signedMediaUrls } from '@codexveil/database';
import {
  FORTUNATE_SON_USE,
  SDS_DRUNK_STATE,
  SDS_DUEL_HELP,
  SDS_HAND_RANKING,
  SDS_ATTRIBUTES,
  SDS_MAX_SCORE,
  SDS_BACKGROUNDS,
  SDS_CRIMES,
  SDS_CRITICAL_FAIL,
  SDS_CRITICAL_HIT,
  SDS_DEFAULT_TARGET,
  SDS_DEFENSE_MODS,
  SDS_DRUNK,
  SDS_HOUSE_RULES,
  SDS_LOYALTY,
  SDS_MANEUVERS,
  SDS_SHOP,
  SDS_SURRENDER,
  SDS_WEAPONS,
  SDS_WEAPON_MODS,
  SDS_XP_QUESTIONS,
  addAbility,
  applyDamage,
  attackBonus,
  attackBonusBreakdown,
  bountyFor,
  canDrawFate,
  canLevelUp,
  cardLabel,
  confirmCritical,
  createDeck,
  deathRoll,
  defenseItemBreaks,
  drawFate,
  duelWinner,
  endCombat,
  endSession,
  fire,
  fleeDuel,
  fortunateSon,
  hpRollFromD6,
  levelUp,
  luckTest,
  mountDerived,
  mountSpeedBonus,
  reload,
  reloadCost,
  reputationLabel,
  resolveAttack,
  resolveAttributeTest,
  resolveTest,
  fateReduceDamage,
  formatBonusParts,
  formatBreakdown,
  sdsCanAfford,
  sdsDerivedBreakdown,
  sdsPossessions,
  restHealing,
  sdsAbilityByKey,
  sdsAvailableAbilities,
  sdsAvailableManeuvers,
  sdsLevelRequirement,
  sdsAttributeLabels,
  sdsBackgroundLabels,
  sdsDerived,
  sdsPokerHandLabels,
  sdsWeaponByKey,
  sessionUses,
  startDuel,
  swapDuelCard,
  advanceDuel,
  buyShopItem,
  addEquipment,
  type SdsDuel,
  spendAttributePoint,
  spendFate,
  weaponBreaks,
  weaponDamage,
  xpForNextLevel,
  xpFromAnswers,
  type SdsAttackResult,
  type SdsCampaignRules,
  type SdsCard,
  type SdsCover,
  type SdsSheet,
  type SdsTestResult,
  type SdsWeaponEntry,
} from '@codexveil/rpg-systems/som-das-seis';
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Portrait } from '@/components/characters/portrait';
import { PortraitCard } from '@/components/characters/portrait-card';
import { TokenImageCard } from '@/components/characters/token-image-card';
import { DiceProvider, useDice } from '@/components/dice/dice-roller';
import {
  HouseRule,
  Pips,
  PlayingCard,
  RevolverDrum,
  SdsCredit,
  formatMoney,
  rollN,
} from '@/components/som-das-seis/ui';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField, TextareaField, TextField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

interface Props {
  character: {
    id: string;
    name: string;
    version: number;
    campaign: { id: string; name: string } | null;
    portraitPath: string | null;
    portraitUrl: string | null;
  };
  sheet: SdsSheet;
  rules: SdsCampaignRules;
  permissions: { canEditSheet: boolean; canEditPlay: boolean; isGm: boolean; isOwner: boolean };
  variant?: 'full' | 'campaign';
  /** Excluir a ficha: só na aba Evolução. */
  deleteCard?: ReactNode;
}

/** As mesmas abas do app (fonte única em `sheet-tabs.ts`). */
const TABS = sheetTabs('som-das-seis');
type Tab = SheetTab<'som-das-seis'>;

const pick = <T,>(list: readonly T[], value: number) => list[Math.max(0, value - 1)]!;

export function SomDasSeisSheetScreen(props: Props) {
  return (
    <DiceProvider
      campaignId={props.variant === 'campaign' ? (props.character.campaign?.id ?? null) : null}
      characterId={props.character.id}
      enabled={props.permissions.canEditPlay}
      sessionGate={props.variant === 'campaign'}
    >
      <div className="sds-theme sds-sky -m-2 rounded-lg p-2 sm:-m-4 sm:p-4">
        <SdsSheetBody {...props} />
      </div>
    </DiceProvider>
  );
}

function SdsSheetBody({ character, sheet: initial, rules, permissions, deleteCard }: Props) {
  const { toast } = useToast();
  const dice = useDice();
  const [sheet, setSheet] = useState(initial);
  const [version, setVersion] = useState(character.version);
  const [tab, setTab] = useState<Tab>('jogo');
  const [busy, setBusy] = useState(false);
  const [lastTest, setLastTest] = useState<LastTest | null>(null);
  const derived = sdsDerived(sheet, rules.backgroundPoints);
  const breakdown = sdsDerivedBreakdown(sheet);
  const canPlay = permissions.canEditPlay;
  const canEdit = permissions.canEditSheet;

  const save = async (next: SdsSheet): Promise<boolean> => {
    const previous = sheet;
    setSheet(next);
    try {
      const saved = await saveCharacterSheet(getSupabaseBrowserClient(), character.id, version, {
        sheet: next,
      });
      setVersion(saved.version);
      const max = sdsDerived(next).hpMax;
      if (next.hp !== previous.hp || max !== sdsDerived(previous).hpMax)
        // O PV mora na ficha; a trilha de vida acompanha para o grupo e os avisos da mesa.
        await mirrorHealthResource(
          getSupabaseBrowserClient(),
          character.id,
          'hp',
          next.hp,
          max,
        ).catch(() => undefined);
      return true;
    } catch (error) {
      setSheet(previous);
      toast({
        tone: 'danger',
        title: 'A ficha não foi salva',
        description: failureMessage(error, 'Recarregue a página e tente de novo.'),
      });
      return false;
    }
  };

  /** Rola `count`d`sides` na caixinha de dados (e no mural da mesa, na campanha). */
  const rollDice = async (label: string, count = 1, sides = 6): Promise<number[] | null> => {
    if (!dice) return null;
    setBusy(true);
    try {
      const shown = await dice.roll({
        expression: `${count}d${sides}`,
        label: `Som das Seis · ${label}`,
      });
      const values = shown?.dice.flatMap((group) => group.values) ?? [];
      return values.length === count ? values : null;
    } finally {
      setBusy(false);
    }
  };

  const rollExpression = async (label: string, expression: string): Promise<number | null> => {
    if (!dice) return null;
    setBusy(true);
    try {
      const shown = await dice.roll({ expression, label: `Som das Seis · ${label}` });
      return shown ? shown.total : null;
    } finally {
      setBusy(false);
    }
  };

  /** Faz (ou refaz) um teste e guarda o último, para a Carta de Sina poder refazê-lo. */
  const runTest = async (spec: TestSpec, note = ''): Promise<boolean> => {
    const label =
      spec.kind === 'background'
        ? `${sdsBackgroundLabels[spec.key]}${spec.forced ? ' (Forçou a Rolagem)' : ''}`
        : `Atributo: ${sdsAttributeLabels[spec.key]}`;
    const values = await rollDice(
      `Teste de ${spec.kind === 'background' ? sdsBackgroundLabels[spec.key] : sdsAttributeLabels[spec.key]}${note}`,
    );
    if (!values) return false;
    const result =
      spec.kind === 'background'
        ? resolveTest({
            roll: values[0]!,
            // Bêbada: −1 nos testes de Antecedente (SDS_DRUNK_STATE, igual no app).
            bonus: sheet.backgrounds[spec.key] + spec.situation - (sheet.drunk ? 1 : 0),
            target: spec.target,
            forced: spec.forced,
          })
        : resolveAttributeTest(values[0]!, sheet.attributes[spec.key], spec.situation);
    setLastTest({ spec, label: `${label}${note}`, result });
    return true;
  };

  const shared = {
    sheet,
    save,
    rollDice,
    rollExpression,
    busy,
    canPlay,
    canEdit,
    toast,
    characterId: character.id,
    characterName: character.name,
  };

  return (
    <div className="flex flex-col gap-6">
      <Card ornate>
        {character.portraitUrl ? (
          <Portrait
            name={character.name}
            url={character.portraitUrl}
            size="lg"
            zoomable
            className="float-right ml-4"
          />
        ) : null}
        <CardHeader
          title={character.name}
          description={[
            `Nível ${sheet.level}`,
            sheet.reputation.name || reputationLabel(sheet.reputation.value),
            sheet.bounty ? `Procurada: $${sheet.bounty}` : null,
            sheet.torment.text ? `Tormento: ${sheet.torment.text}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          action={<FirstDrum sheet={sheet} />}
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          <HpBox sheet={sheet} hpMax={derived.hpMax} canPlay={canPlay} save={save} />
          <Stat label="Defesa" value={derived.defense} />
          <Stat label="Iniciativa" value={derived.initiative} />
          <Stat label="Ações" value={derived.actions} />
          <Stat label="Bolsa" value={formatMoney(sheet.moneyCents)} />
          <Stat label="Cartas na mão" value={sheet.fate.cards.length} />
        </div>
        <p className="mt-2 text-xs text-fg-muted">
          Defesa {derived.defense} = {formatBreakdown(breakdown.defense)} · Iniciativa{' '}
          {derived.initiative} = {formatBreakdown(breakdown.initiative)} · Ações {derived.actions} ={' '}
          {formatBreakdown(breakdown.actions)}
        </p>
        {sheet.dying ? (
          <Alert tone="danger" title="À beira da morte" className="mt-4">
            0 PV. Na aba Jogo, em Vida, role 1d6: 1 ou 6 volta com 1 PV.
          </Alert>
        ) : null}
        {sheet.pendingAttributePoints || sheet.pendingAbilityPicks ? (
          <Alert tone="info" className="mt-4">
            Subida de nível pendente: {sheet.pendingAttributePoints} ponto(s) de atributo e{' '}
            {sheet.pendingAbilityPicks} habilidade(s). Veja a aba Evolução.
          </Alert>
        ) : null}
      </Card>

      <nav className="flex flex-wrap gap-2" aria-label="Seções da ficha">
        {TABS.map((item) => (
          <Button
            key={item.value}
            size="sm"
            variant={tab === item.value ? 'primary' : 'secondary'}
            aria-pressed={tab === item.value}
            onClick={() => setTab(item.value)}
          >
            {item.label}
          </Button>
        ))}
      </nav>

      {tab === 'jogo' ? (
        <>
          <CombatTab {...shared} hpMax={derived.hpMax} />
          <TestsTab {...shared} lastTest={lastTest} runTest={runTest} />
        </>
      ) : null}
      {tab === 'sina' ? (
        <FateTab
          {...shared}
          hpMax={derived.hpMax}
          lastTest={lastTest}
          reroll={async (index) => {
            if (!lastTest) return;
            if (await runTest(lastTest.spec, ' · Carta de Sina')) {
              await save(spendFate(sheet, index));
              setTab('jogo');
            }
          }}
        />
      ) : null}
      {tab === 'habilidades' ? <AbilitiesTab {...shared} /> : null}
      {tab === 'montaria' ? <MountTab {...shared} /> : null}
      {tab === 'evolucao' ? (
        <div className="flex flex-col gap-5">
          <ProgressTab {...shared} rules={rules} />
          {deleteCard}
        </div>
      ) : null}
      {tab === 'duelo' ? <DuelTab {...shared} /> : null}
      {tab === 'personagem' ? (
        <div className="flex flex-col gap-5">
          {canEdit ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <PortraitCard
                characterId={character.id}
                name={character.name}
                portraitPath={character.portraitPath}
                portraitUrl={character.portraitUrl}
                version={version}
                onVersion={setVersion}
                description="A foto da personagem: aparece na ficha, na lista de personagens e na mesa. Visível para quem pode ver a ficha. PNG, JPEG ou WebP, até 5 MB."
              />
              <TokenImageCard characterId={character.id} portraitUrl={character.portraitUrl} />
            </div>
          ) : null}
          <Card>
            <CardHeader
              title="Quem é a personagem"
              description="Só para interpretar: nada aqui muda os números."
            />
            <NotesFields sheet={sheet} save={save} canEdit={canEdit || canPlay} />
          </Card>
        </div>
      ) : null}

      <SdsCredit />
    </div>
  );
}

type TestSpec =
  | {
      kind: 'background';
      key: (typeof SDS_BACKGROUNDS)[number];
      target: number;
      forced: boolean;
      situation: number;
    }
  | { kind: 'attribute'; key: (typeof SDS_ATTRIBUTES)[number]; situation: number };

interface LastTest {
  spec: TestSpec;
  label: string;
  result: SdsTestResult;
}

interface Shared {
  sheet: SdsSheet;
  save: (next: SdsSheet) => Promise<boolean>;
  characterId: string;
  characterName: string;
  rollDice: (label: string, count?: number, sides?: number) => Promise<number[] | null>;
  rollExpression: (label: string, expression: string) => Promise<number | null>;
  busy: boolean;
  canPlay: boolean;
  canEdit: boolean;
  toast: ReturnType<typeof useToast>['toast'];
}

// ------------------------------------------------------------------------------------ testes

interface TestSettings {
  target: number;
  situation: number;
}
const DEFAULT_SETTINGS: TestSettings = { target: SDS_DEFAULT_TARGET, situation: 0 };
const SETTINGS_CHANGE = 'codexveil:sds-ajustes';

function subscribeSettings(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(SETTINGS_CHANGE, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(SETTINGS_CHANGE, callback);
  };
}

/** Ajustes do teste, lembrados por personagem neste navegador. */
function useTestSettings(characterId: string) {
  const key = `codexveil:sds-ajustes:${characterId}`;
  const raw = useSyncExternalStore(
    subscribeSettings,
    () => {
      try {
        return window.localStorage.getItem(key) ?? '';
      } catch {
        return '';
      }
    },
    () => '',
  );
  const settings = useMemo(() => {
    try {
      const saved = JSON.parse(raw || '{}') as Partial<TestSettings>;
      return {
        target: Number(saved.target) || DEFAULT_SETTINGS.target,
        situation: Number(saved.situation) || 0,
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  }, [raw]);
  const save = (next: TestSettings) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(SETTINGS_CHANGE));
    } catch {
      // Sem armazenamento (modo privado): o ajuste não é lembrado.
    }
  };
  return [settings, save] as const;
}

function TestsTab({
  sheet,
  save,
  rollDice,
  busy,
  canPlay,
  canEdit,
  characterId,
  toast,
  lastTest: last,
  runTest,
}: Shared & {
  lastTest: LastTest | null;
  runTest: (spec: TestSpec) => Promise<boolean>;
}) {
  const [settings, setSettings] = useTestSettings(characterId);
  const { target, situation } = settings;
  const [forced, setForced] = useState(false);
  const [luck, setLuck] = useState<{ roll: number; yes: boolean } | null>(null);

  /** Grava os pontos e avisa: a bolinha muda a ficha na hora. */
  const saveScore = async (label: string, value: number, next: SdsSheet) => {
    if (await save(next))
      toast({ tone: 'success', title: `${label}: ${value}`, description: 'Salvo na ficha.' });
  };

  const testBackground = async (key: (typeof SDS_BACKGROUNDS)[number]) => {
    if (await runTest({ kind: 'background', key, target, forced, situation })) setForced(false);
  };

  const testAttribute = async (key: (typeof SDS_ATTRIBUTES)[number]) => {
    await runTest({ kind: 'attribute', key, situation });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader
            title="Antecedentes"
            description="1d6 + pontos contra o alvo (7 por padrão). A Juíza pode mudar a dificuldade."
          />
          <ul className="flex flex-col divide-y divide-line">
            {SDS_BACKGROUNDS.map((key) => (
              <li key={key} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span className="min-w-28 font-medium">{sdsBackgroundLabels[key]}</span>
                <Pips
                  label={sdsBackgroundLabels[key]}
                  value={sheet.backgrounds[key]}
                  onChange={
                    canEdit
                      ? (value) =>
                          void saveScore(sdsBackgroundLabels[key], value, {
                            ...sheet,
                            backgrounds: { ...sheet.backgrounds, [key]: value },
                          })
                      : undefined
                  }
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!canPlay || busy}
                  onClick={() => void testBackground(key)}
                >
                  Testar
                </Button>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader
            title="Atributos"
            description="Teste de Atributo: 1d6 + atributo, alvo 7. Não pode Forçar a Rolagem nem mudar a dificuldade."
          />
          <ul className="flex flex-col divide-y divide-line">
            {SDS_ATTRIBUTES.map((key) => (
              <li key={key} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span className="min-w-28 font-medium">{sdsAttributeLabels[key]}</span>
                <Pips
                  label={sdsAttributeLabels[key]}
                  value={sheet.attributes[key]}
                  onChange={
                    canEdit
                      ? (value) =>
                          void saveScore(sdsAttributeLabels[key], value, {
                            ...sheet,
                            attributes: { ...sheet.attributes, [key]: value },
                          })
                      : undefined
                  }
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!canPlay || busy}
                  onClick={() => void testAttribute(key)}
                >
                  Testar
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader
            title="Ajustes do teste"
            description="Valem para os próximos testes, até você mudar. Ficam guardados neste navegador."
          />
          <div className="flex flex-col gap-3">
            <SelectField
              id="sds-target"
              label="Alvo (Antecedentes)"
              value={String(target)}
              onChange={(event) => {
                setSettings({ ...settings, target: Number(event.target.value) });
                toast({ tone: 'success', title: `Alvo dos testes: ${event.target.value}` });
              }}
            >
              {[5, 6, 7, 8, 9, 10, 11].map((value) => (
                <option key={value} value={value}>
                  {value}
                  {value === 7 ? ' (padrão)' : ''}
                </option>
              ))}
            </SelectField>
            <SelectField
              id="sds-situation"
              label="Bônus ou penalidade da situação/reputação"
              value={String(situation)}
              onChange={(event) => {
                setSettings({ ...settings, situation: Number(event.target.value) });
                toast({
                  tone: 'success',
                  title: `Bônus da situação: ${event.target.value}`,
                  description: 'Volte para 0 quando a situação passar.',
                });
              }}
            >
              {[-2, -1, 0, 1, 2].map((value) => (
                <option key={value} value={value}>
                  {value > 0 ? `+${value}` : value}
                </option>
              ))}
            </SelectField>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={forced}
                onChange={(event) => setForced(event.target.checked)}
              />
              <span>
                Forçar a Rolagem: alvo −1 neste teste, e a Juíza cria uma consequência ruim.
              </span>
            </label>
          </div>
        </Card>
        {last ? <TestResult label={last.label} result={last.result} /> : null}
        <Card>
          <CardHeader title="Teste de Sorte" description="1d6: par = SIM, ímpar = NÃO." />
          <Button
            variant="secondary"
            disabled={!canPlay || busy}
            onClick={async () => {
              const values = await rollDice('Teste de Sorte');
              if (values) setLuck({ roll: values[0]!, yes: luckTest(values[0]!) });
            }}
          >
            Perguntar à sorte
          </Button>
          {luck ? (
            <p className="mt-3 font-serif text-2xl text-fg-accent">
              {luck.roll}: {luck.yes ? 'SIM' : 'NÃO'}
            </p>
          ) : null}
        </Card>
      </div>
    </div>
  );
}

function TestResult({ label, result }: { label: string; result: SdsTestResult }) {
  return (
    <Alert
      tone={result.success ? 'success' : 'danger'}
      title={result.success ? 'Sucesso' : 'Falha'}
    >
      {label}: {result.roll} no dado {result.bonus >= 0 ? '+' : '−'} {Math.abs(result.bonus)} ={' '}
      <strong>{result.total}</strong> contra {result.target}
      {result.naturalOne ? ' (1 no dado sempre falha)' : ''}.
    </Alert>
  );
}

// ----------------------------------------------------------------------------------- combate

const UNARMED = 'desarmado';

function CombatTab({
  sheet,
  save,
  rollDice,
  rollExpression,
  busy,
  canPlay,
  canEdit,
  toast,
  hpMax,
}: Shared & { hpMax: number }) {
  const [weaponId, setWeaponId] = useState(sheet.weapons[0]?.id ?? UNARMED);
  const [targetDefense, setTargetDefense] = useState(5);
  const [cover, setCover] = useState<SdsCover>(0);
  const [surprised, setSurprised] = useState(false);
  const [aimed, setAimed] = useState(false);
  const [close, setClose] = useState(false);
  const [far, setFar] = useState(false);
  const [attack, setAttack] = useState<SdsAttackResult | null>(null);
  const [critical, setCritical] = useState<string | null>(null);
  const [damage, setDamage] = useState<number | null>(null);
  const [incoming, setIncoming] = useState('');
  const [spin, setSpin] = useState(0);
  const [newWeapon, setNewWeapon] = useState(SDS_WEAPONS[0]!.key);
  const weapon = sheet.weapons.find((entry) => entry.id === weaponId) ?? null;
  const base = weapon ? sdsWeaponByKey.get(weapon.key) : undefined;
  const bonus = attackBonus(sheet, weapon, { close });
  const damageExpression = weaponDamage(sheet, weapon, { far });

  const updateWeapon = (next: SdsWeaponEntry) =>
    save({
      ...sheet,
      weapons: sheet.weapons.map((entry) => (entry.id === next.id ? next : entry)),
    });

  const doAttack = async () => {
    let afterShot = sheet;
    if (weapon) {
      try {
        const fired = fire(weapon);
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
    setCritical(null);
    setDamage(null);
    setAttack(
      resolveAttack({
        roll: values[0]!,
        attackBonus: bonus,
        targetDefense,
        cover,
        surprised,
        aimed,
      }),
    );
    setSurprised(false);
    setAimed(false);
    if (afterShot !== sheet) {
      setSpin((value) => value + 1);
      await save(afterShot);
    }
  };

  const confirm = async () => {
    if (!attack) return;
    const values = await rollDice('Confirmação do crítico');
    if (!values) return;
    const outcome = confirmCritical(attack.roll, values[0]!);
    if (!outcome) {
      setCritical(`Segundo dado: ${values[0]}. Sem crítico: o ataque vale como rolado.`);
      return;
    }
    const table = await rollDice(
      outcome === 'critical' ? 'Tabela de acerto crítico' : 'Tabela de falha crítica',
    );
    if (!table) return;
    const text = pick(outcome === 'critical' ? SDS_CRITICAL_HIT : SDS_CRITICAL_FAIL, table[0]!);
    setCritical(
      `${outcome === 'critical' ? 'ACERTO CRÍTICO' : 'FALHA CRÍTICA'} (${table[0]}): ${text}`,
    );
  };

  const finishCombat = async () => {
    const modded = sheet.weapons.filter(
      (entry) => entry.mods.some((mod) => mod !== 'aparencia') && !entry.broken,
    );
    const count = modded.length + (sheet.defenseItem ? 1 : 0);
    let next = endCombat(sheet);
    const notes: string[] = [];
    if (count) {
      const values = await rollDice('Fim do combate: modificações aguentaram?', count);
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
    }
    await save(next);
    toast({
      tone: notes.length ? 'warning' : 'success',
      title: 'Fim do combate',
      description: notes.length ? notes.join(' ') : 'Usos por combate renovados. Nada quebrou.',
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader
            title="Atacar"
            description={`1d6 ${bonus < 0 ? '−' : '+'} ${Math.abs(bonus)} contra a Defesa do alvo. 6 ou 1 no dado: role de novo para confirmar o crítico.`}
          />
          <p className="-mt-2 mb-3 text-sm text-fg-secondary">
            Seu bônus é{' '}
            <strong className="text-fg-accent">
              {bonus < 0 ? '−' : '+'}
              {Math.abs(bonus)}
            </strong>{' '}
            = {formatBonusParts(attackBonusBreakdown(sheet, weapon, { close }))}
            {aimed ? ', mirou +1' : ''}.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              id="sds-weapon"
              label="Arma"
              value={weaponId}
              onChange={(event) => setWeaponId(event.target.value)}
            >
              <option value={UNARMED}>Desarmada ({weaponDamage(sheet, null)})</option>
              {sheet.weapons.map((entry) => (
                <option key={entry.id} value={entry.id} disabled={entry.broken}>
                  {entry.name}
                  {entry.ammo !== null ? ` · ${entry.loaded}/${entry.ammo}` : ''}
                  {entry.broken ? ' (quebrada)' : ''}
                </option>
              ))}
            </SelectField>
            <TextField
              id="sds-target-defense"
              label="Defesa do alvo"
              type="number"
              min={0}
              max={30}
              value={String(targetDefense)}
              onChange={(event) => setTargetDefense(Number(event.target.value) || 0)}
            />
            <SelectField
              id="sds-cover"
              label="Cobertura do alvo"
              value={String(cover)}
              onChange={(event) => setCover(Number(event.target.value) as SdsCover)}
            >
              <option value="0">Nenhuma</option>
              <option value="1">Parcial (+1 na Defesa)</option>
              <option value="2">Completa (+2 na Defesa)</option>
            </SelectField>
            <div className="flex flex-col gap-1.5 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={surprised}
                  onChange={(event) => setSurprised(event.target.checked)}
                />
                Alvo surpreso (−2 na Defesa)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={aimed}
                  onChange={(event) => setAimed(event.target.checked)}
                />
                Mirou (+1, gasta 2 ações a mais)
              </label>
              {base?.closeAttack ? (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={close}
                    onChange={(event) => setClose(event.target.checked)}
                  />
                  Alvo perto ({base.closeAttack})
                </label>
              ) : null}
              {base?.farDamage ? (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={far}
                    onChange={(event) => setFar(event.target.checked)}
                  />
                  Alvo longe (dano {base.farDamage})
                </label>
              ) : null}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              disabled={!canPlay || busy || Boolean(weapon?.broken)}
              onClick={() => void doAttack()}
            >
              {weapon?.ammo !== null && weapon ? 'Atirar' : 'Atacar'}
            </Button>
            {weapon && weapon.ammo !== null ? (
              <RevolverDrum
                loaded={weapon.loaded}
                capacity={weapon.ammo}
                size={56}
                spinKey={spin}
              />
            ) : null}
          </div>
          {attack ? (
            <div className="mt-4 flex flex-col gap-3">
              <Alert
                tone={attack.hit ? 'success' : 'danger'}
                title={attack.hit ? 'Acertou' : 'Errou'}
              >
                {attack.roll} no dado + {attack.bonus} = <strong>{attack.total}</strong> contra
                Defesa {attack.defense}
                {attack.naturalOne ? ' (1 no dado sempre falha)' : ''}.
              </Alert>
              <div className="flex flex-wrap gap-2">
                {(attack.criticalCandidate || attack.fumbleCandidate) && !critical ? (
                  <Button variant="secondary" disabled={busy} onClick={() => void confirm()}>
                    {attack.criticalCandidate
                      ? 'Rolar de novo (acerto crítico?)'
                      : 'Rolar de novo (falha crítica?)'}
                  </Button>
                ) : null}
                {attack.hit ? (
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={async () => setDamage(await rollExpression('Dano', damageExpression))}
                  >
                    Rolar dano ({damageExpression})
                  </Button>
                ) : null}
              </div>
              {critical ? <p className="text-sm text-fg-accent">{critical}</p> : null}
              {damage !== null ? (
                <p className="font-serif text-2xl text-fg-accent">{damage} de dano</p>
              ) : null}
            </div>
          ) : null}
        </Card>

        <Card>
          <CardHeader
            title="Armas"
            description="Recarregar 1 ou todas as balas leva o mesmo tempo."
          />
          <ul className="flex flex-col gap-3">
            {sheet.weapons.map((entry) => {
              const cost = reloadCost(entry);
              return (
                <li key={entry.id} className="rounded-md border border-line bg-card p-3">
                  <div className="flex flex-wrap items-center gap-3">
                    {entry.ammo !== null ? (
                      <RevolverDrum loaded={entry.loaded} capacity={entry.ammo} size={44} />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {entry.name}{' '}
                        {entry.broken ? <span className="text-danger">(quebrada)</span> : null}
                      </p>
                      <p className="text-xs text-fg-muted">
                        Dano {weaponDamage(sheet, entry)}
                        {entry.ammo !== null ? ` · ${entry.loaded}/${entry.ammo} balas` : ''}
                        {cost !== null
                          ? ` · recarga ${cost === 'turn' ? '1 turno' : `${cost} ações`}`
                          : ''}
                      </p>
                    </div>
                    {entry.ammo !== null ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!canPlay || entry.loaded === entry.ammo}
                        onClick={() => {
                          setSpin((value) => value + 1);
                          void updateWeapon(reload(entry));
                        }}
                      >
                        Recarregar
                      </Button>
                    ) : null}
                    {canEdit ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          void save({
                            ...sheet,
                            weapons: sheet.weapons.filter((item) => item.id !== entry.id),
                          })
                        }
                      >
                        Remover
                      </Button>
                    ) : null}
                  </div>
                  {canEdit ? (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      {SDS_WEAPON_MODS.map((mod) => (
                        <label key={mod.key} className="flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={entry.mods.includes(mod.key)}
                            onChange={(event) =>
                              void updateWeapon({
                                ...entry,
                                mods: event.target.checked
                                  ? [...entry.mods, mod.key]
                                  : entry.mods.filter((item) => item !== mod.key),
                              })
                            }
                          />
                          {mod.name} (${mod.cost})
                        </label>
                      ))}
                      {entry.broken ? (
                        <button
                          type="button"
                          className="underline"
                          onClick={() => void updateWeapon({ ...entry, broken: false })}
                        >
                          Consertada ($500)
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {canEdit ? (
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <SelectField
                id="sds-new-weapon"
                label="Nova arma"
                value={newWeapon}
                onChange={(event) => setNewWeapon(event.target.value)}
              >
                {SDS_WEAPONS.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.name} (${item.price})
                  </option>
                ))}
              </SelectField>
              {[true, false].map((pay) => (
                <Button
                  key={String(pay)}
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const item = sdsWeaponByKey.get(newWeapon)!;
                    void save({
                      ...sheet,
                      moneyCents: sheet.moneyCents - (pay ? item.price * 100 : 0),
                      weapons: [
                        ...sheet.weapons,
                        {
                          id: `${item.key}-${Date.now().toString(36)}`,
                          key: item.key,
                          name: item.name,
                          damage: item.damage,
                          ammo: item.ammo,
                          loaded: item.ammo ?? 0,
                          mods: [],
                          broken: false,
                          notes: item.notes ?? '',
                        },
                      ],
                    });
                  }}
                >
                  {pay ? 'Comprar' : 'Pegar (sem pagar)'}
                </Button>
              ))}
            </div>
          ) : null}
        </Card>
      </div>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader title="Vida" description={`PV ${sheet.hp}/${hpMax}`} />
          <div className="flex flex-wrap items-end gap-2">
            <TextField
              id="sds-incoming"
              label="Dano recebido ou cura"
              type="number"
              min={0}
              value={incoming}
              onChange={(event) => setIncoming(event.target.value)}
            />
            <Button
              size="sm"
              variant="danger"
              disabled={!canPlay || !Number(incoming)}
              onClick={() => {
                void save(applyDamage(sheet, Number(incoming)));
                setIncoming('');
              }}
            >
              Dano
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!canPlay || !Number(incoming)}
              onClick={() => {
                const hp = Math.min(hpMax, sheet.hp + Number(incoming));
                void save({ ...sheet, hp, dying: hp <= 0 });
                setIncoming('');
              }}
            >
              Curar
            </Button>
          </div>
          {sheet.hp <= 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={!canPlay || busy}
                onClick={async () => {
                  const values = await rollDice('À beira da morte');
                  if (!values) return;
                  const outcome = deathRoll(values[0]!);
                  toast({
                    tone: outcome.survives ? 'success' : 'danger',
                    title: outcome.survives
                      ? `${values[0]}: volta com 1 PV!`
                      : `${values[0]}: continua caída`,
                    description: outcome.survives ? undefined : 'A Juíza decide o que acontece.',
                  });
                  if (outcome.survives) await save({ ...sheet, hp: 1, dying: false });
                }}
              >
                Rolar a morte (1 ou 6 volta)
              </Button>
              {fortunateSon(sheet) ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void save(fortunateSon(sheet)!)}
                >
                  Fortunate Son: levantar com 3 PV
                </Button>
              ) : sheet.uses[FORTUNATE_SON_USE] ? (
                <span className="text-xs text-fg-muted">Fortunate Son já usada neste combate.</span>
              ) : null}
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {(['mato', 'cama'] as const).map((place) => (
              <Button
                key={place}
                size="sm"
                variant="secondary"
                disabled={!canPlay || busy}
                onClick={async () => {
                  const values = await rollDice(
                    place === 'mato' ? 'Descanso no mato' : 'Descanso na cama',
                  );
                  if (!values) return;
                  const heal = restHealing(sheet, place, values[0]!);
                  const hp = Math.min(hpMax, sheet.hp + heal);
                  await save({ ...sheet, hp, dying: hp <= 0 });
                  toast({ tone: 'success', title: `Recuperou ${heal} PV` });
                }}
              >
                {place === 'mato' ? 'Descansar no mato (1d3+1)' : 'Descansar na cama (1d6+2)'}
              </Button>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Defesa e estado" />
          <div className="flex flex-col gap-3 text-sm">
            <SelectField
              id="sds-defense-item"
              label="Item de defesa improvisado"
              value={String(sheet.defenseItem)}
              disabled={!canEdit}
              onChange={(event) => void save({ ...sheet, defenseItem: Number(event.target.value) })}
            >
              <option value="0">Nenhum</option>
              {SDS_DEFENSE_MODS.map((mod) => (
                <option key={mod.bonus} value={mod.bonus}>
                  +{mod.bonus} (${mod.cost}) — {mod.penalty}
                </option>
              ))}
            </SelectField>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={sheet.drunk}
                disabled={!canPlay}
                onChange={(event) => void save({ ...sheet, drunk: event.target.checked })}
              />
              {SDS_DRUNK_STATE.label} ({SDS_DRUNK_STATE.effect})
            </label>
            <p className="text-xs text-fg-muted">{SDS_DRUNK_STATE.note}</p>
            <Button
              size="sm"
              variant="secondary"
              disabled={!canPlay || busy}
              onClick={async () => {
                const values = await rollDice('Nível de Porre', 2);
                if (!values) return;
                const total = values[0]! + values[1]!;
                toast({
                  tone: 'info',
                  title: `Nível de Porre ${total}`,
                  description: SDS_DRUNK[total - 2],
                });
              }}
            >
              Nível de Porre (2d6)
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!canPlay || busy}
              onClick={async () => {
                const values = await rollDice('Mãos ao Alto');
                if (!values) return;
                toast({
                  tone: 'info',
                  title: `Mãos ao Alto: ${values[0]}`,
                  description: pick(SDS_SURRENDER, values[0]!),
                });
              }}
            >
              Mãos ao Alto (render-se, 1d6)
            </Button>
            <Button
              variant="secondary"
              disabled={!canPlay || busy}
              onClick={() => void finishCombat()}
            >
              Fim do combate
            </Button>
            <p className="text-xs text-fg-muted">
              Renova os usos por combate (Fortunate Son) e rola 1d6 por arma modificada e pelo item
              de defesa para ver se quebraram.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------ Cartas de Sina

function randomCard(exclude: readonly SdsCard[]): SdsCard {
  const deck = createDeck().filter(
    (card) => !exclude.some((other) => other.rank === card.rank && other.suit === card.suit),
  );
  return deck[rollN(deck.length) - 1]!;
}

function FateTab({
  sheet,
  save,
  rollDice,
  busy,
  canPlay,
  toast,
  hpMax,
  lastTest,
  reroll,
}: Shared & {
  hpMax: number;
  lastTest: LastTest | null;
  reroll: (index: number) => Promise<void>;
}) {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title="Cartas de Sina"
          description="Interpretou o Tormento de forma dramática? Com a permissão da Juíza, puxe uma carta. Máximo de 2 por sessão."
        />
        <div className="flex flex-wrap gap-4">
          {sheet.fate.cards.map((card, index) => (
            <div key={`${card.rank}-${card.suit}`} className="flex flex-col items-center gap-2">
              <PlayingCard card={card} />
              <Button
                size="sm"
                variant="secondary"
                disabled={!canPlay || busy || !lastTest}
                title={lastTest ? undefined : 'Faça um teste na aba Jogo primeiro.'}
                onClick={() => void reroll(index)}
              >
                {lastTest ? `Refazer: ${lastTest.label}` : 'Refazer teste (faça um teste antes)'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={!canPlay || busy}
                onClick={async () => {
                  const values = await rollDice('Carta de Sina: reduzir dano');
                  if (!values) return;
                  const outcome = fateReduceDamage(sheet, index, values[0]!, hpMax);
                  await save(outcome.sheet);
                  toast({
                    tone: 'success',
                    title: `Dano reduzido em ${values[0]}: +${outcome.restored} PV`,
                  });
                }}
              >
                Reduzir 1d6 do meu dano
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!canPlay || busy}
                onClick={async () => {
                  const values = await rollDice('Carta de Sina: reduzir dano de uma companheira');
                  if (!values) return;
                  await save(spendFate(sheet, index));
                  toast({
                    tone: 'info',
                    title: `A companheira reduz ${values[0]} de dano`,
                    description: 'Ela (ou a Juíza) ajusta o PV na ficha dela.',
                  });
                }}
              >
                Para uma companheira
              </Button>
            </div>
          ))}
          {sheet.fate.cards.length === 0 ? <PlayingCard card={null} hidden /> : null}
        </div>
        <p className="mt-4 text-sm text-fg-muted">
          Na mão agora: {sheet.fate.cards.length}. Já puxadas nesta sessão:{' '}
          {sheet.fate.drawnThisSession} de 2
          {canDrawFate(sheet) ? '' : ' (não dá para puxar mais até o fim da sessão)'}. Carta usada
          sai da mão, mas continua contando como puxada. As cartas também valem no Duelo.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            disabled={!canPlay || !canDrawFate(sheet)}
            onClick={() => void save(drawFate(sheet, randomCard(sheet.fate.cards)))}
          >
            Puxar Carta de Sina
          </Button>
          <Button
            variant="secondary"
            disabled={!canPlay}
            onClick={() => void save(endSession(sheet))}
          >
            Fim da sessão
          </Button>
        </div>
        <p className="mt-2 text-xs text-fg-muted">
          Fim da sessão: as cartas voltam ao baralho e os usos por sessão das habilidades recomeçam.
        </p>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------------- habilidades

function AbilitiesTab({ sheet, save, canPlay, canEdit }: Shared) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_22rem]">
      <Card>
        <CardHeader
          title="Habilidades"
          description="Os usos por sessão voltam no fim da sessão (aba Cartas de Sina)."
        />
        <ul className="flex flex-col gap-3">
          {sheet.abilities.map((entry, index) => {
            const ability = sdsAbilityByKey.get(entry.key);
            const limit = sessionUses(entry.key, sheet.level);
            const used = sheet.uses[entry.key] ?? 0;
            const maneuver = SDS_MANEUVERS.find((item) => item.key === entry.maneuver);
            return (
              <li
                key={`${entry.key}-${index}`}
                className="rounded-md border border-line bg-card p-3"
              >
                <p className="font-serif text-lg text-fg-accent">♪ {ability?.name ?? entry.key}</p>
                <p className="text-sm text-fg-muted">{ability?.text}</p>
                {maneuver ? (
                  <p className="mt-1 text-sm">
                    Manobra: <strong>{maneuver.name}</strong> — {maneuver.text}
                  </p>
                ) : null}
                {limit !== null ? (
                  <div className="mt-2 flex items-center gap-2 text-sm">
                    <span>
                      Usos nesta sessão: {used}/{limit}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!canPlay || used >= limit}
                      onClick={() =>
                        void save({ ...sheet, uses: { ...sheet.uses, [entry.key]: used + 1 } })
                      }
                    >
                      Usar
                    </Button>
                  </div>
                ) : null}
                {canEdit ? (
                  <button
                    type="button"
                    className="mt-2 text-xs text-fg-subtle underline"
                    onClick={() =>
                      void save({
                        ...sheet,
                        abilities: sheet.abilities.filter((_, position) => position !== index),
                      })
                    }
                  >
                    Remover
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>
      <Card>
        <CardHeader
          title="Tormento"
          description="A mácula que nunca deixa a personagem em paz. Quando ela atrapalha uma cena, a Juíza pode dar uma Carta de Sina."
        />
        <p className="font-serif text-xl text-fg-accent">
          {sheet.torment.text || 'Sem Tormento definido.'}
        </p>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={sheet.torment.redeemed}
            disabled={!canPlay}
            onChange={(event) =>
              void save({ ...sheet, torment: { ...sheet.torment, redeemed: event.target.checked } })
            }
          />
          Tormento resolvido (a Juíza pode dar um novo)
        </label>
      </Card>
    </div>
  );
}

function NotesFields({ sheet, save, canEdit }: Pick<Shared, 'sheet' | 'save' | 'canEdit'>) {
  const [draft, setDraft] = useState({
    appearance: sheet.appearance,
    history: sheet.history,
    notes: sheet.notes,
  });
  const dirty =
    draft.appearance !== sheet.appearance ||
    draft.history !== sheet.history ||
    draft.notes !== sheet.notes;
  return (
    <div className="flex flex-col gap-3">
      {(['appearance', 'history', 'notes'] as const).map((field) => (
        <TextareaField
          key={field}
          id={`sds-${field}`}
          label={field === 'appearance' ? 'Aparência' : field === 'history' ? 'História' : 'Notas'}
          rows={3}
          disabled={!canEdit}
          value={draft[field]}
          onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
        />
      ))}
      {canEdit ? (
        <Button size="sm" disabled={!dirty} onClick={() => void save({ ...sheet, ...draft })}>
          Salvar textos
        </Button>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------------- montaria e bolsa

/** URL assinada (curta) de uma imagem privada da pasta do personagem; refaz quando o caminho muda. */
function useSignedImage(path: string | null): string | null {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!path || urls[path]) return;
    let alive = true;
    void signedMediaUrls(getSupabaseBrowserClient(), [path]).then((found) => {
      if (alive) setUrls((current) => ({ ...current, ...found }));
    });
    return () => {
      alive = false;
    };
  }, [path, urls]);
  return path ? (urls[path] ?? null) : null;
}

function MountTab({ sheet, save, rollDice, busy, canPlay, canEdit, toast, characterId }: Shared) {
  const mount = sheet.mount;
  const mountImage = useSignedImage(mount.imagePath);
  const stats = mountDerived(mount);
  const [money, setMoney] = useState('');
  const [item, setItem] = useState(SDS_SHOP.find((entry) => entry.price !== null)!.name);
  const [custom, setCustom] = useState('');
  const setMount = (patch: Partial<SdsSheet['mount']>) =>
    void save({ ...sheet, mount: { ...mount, ...patch } });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader
          title="Montaria"
          description={mount.has ? mount.name || 'Sem nome' : 'Sem montaria'}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={mount.has}
            disabled={!canEdit}
            onChange={(event) => setMount({ has: event.target.checked })}
          />
          Tem montaria
        </label>
        {mount.has ? (
          <div className="mt-4 flex flex-col gap-4">
            {canEdit ? (
              <PortraitCard
                characterId={characterId}
                name={mount.name || 'Montaria'}
                portraitPath={mount.imagePath}
                portraitUrl={mountImage}
                title="Foto da montaria"
                description="Aparece aqui, junto da montaria, para quem pode ver a ficha. PNG, JPEG ou WebP, até 5 MB."
                noun="foto da montaria"
                filePrefix="montaria-"
                save={async (imagePath) => {
                  if (!(await save({ ...sheet, mount: { ...mount, imagePath } })))
                    throw new Error('A ficha não foi salva. Recarregue a página e tente de novo.');
                }}
              />
            ) : mountImage ? (
              <Portrait name={mount.name || 'Montaria'} url={mountImage} size="lg" zoomable />
            ) : null}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Potência" value={stats.potencia} />
              <Stat label="Vigor" value={stats.vigor} />
              <Stat label="Defesa" value={stats.defense} />
              <Stat label="Dano" value={stats.damage} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>
                Vida {mount.life}/{stats.lifeMax}
              </span>
              <Button
                size="sm"
                variant="ghost"
                disabled={!canPlay}
                onClick={() => setMount({ life: mount.life - 1 })}
              >
                −1
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!canPlay}
                onClick={() => setMount({ life: Math.min(stats.lifeMax, mount.life + 1) })}
              >
                +1
              </Button>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Fidelidade</span>
                <Pips
                  label="Fidelidade"
                  value={mount.loyalty}
                  max={4}
                  onChange={canPlay ? (value) => setMount({ loyalty: value }) : undefined}
                />
              </div>
              <ul className="mt-2 flex flex-col gap-1 text-xs">
                {SDS_LOYALTY.map((row) => (
                  <li
                    key={row.level}
                    className={row.level <= mount.loyalty ? 'text-fg' : 'text-fg-subtle'}
                  >
                    {row.level}. {row.text}
                  </li>
                ))}
              </ul>
            </div>
            <Button
              variant="secondary"
              disabled={!canPlay || busy}
              onClick={async () => {
                const values = await rollDice('Corrida / perseguição');
                if (!values) return;
                const result = resolveTest({ roll: values[0]!, bonus: mountSpeedBonus(sheet) });
                toast({
                  tone: result.success ? 'success' : 'danger',
                  title: result.success ? 'Alcançou / escapou' : 'Ficou para trás',
                  description: `${result.roll} + ${result.bonus} = ${result.total} contra ${result.target}`,
                });
              }}
            >
              Correr: 1d6 + Potência + Montaria ({mountSpeedBonus(sheet)})
            </Button>
            <HouseRule>{SDS_HOUSE_RULES.mount}</HouseRule>
          </div>
        ) : null}
      </Card>
      <Card>
        <CardHeader title="Bolsa e equipamento" description={formatMoney(sheet.moneyCents)} />
        <div className="flex flex-wrap items-end gap-2">
          <TextField
            id="sds-money"
            label="Dólares"
            type="number"
            step="0.01"
            min={0}
            value={money}
            onChange={(event) => setMoney(event.target.value)}
          />
          {[1, -1].map((sign) => (
            <Button
              key={sign}
              size="sm"
              variant="secondary"
              disabled={!canPlay || !Number(money)}
              onClick={() => {
                void save({
                  ...sheet,
                  moneyCents: sheet.moneyCents + sign * Math.round(Number(money) * 100),
                });
                setMoney('');
              }}
            >
              {sign > 0 ? 'Ganhar' : 'Gastar'}
            </Button>
          ))}
        </div>
        <ul className="mt-4 flex flex-col divide-y divide-line text-sm">
          {sdsPossessions(sheet)
            .filter((entry) => entry.kind === 'arma')
            .map((entry, index) => (
              <li
                key={`arma-${entry.name}-${index}`}
                className="flex items-center justify-between gap-2 py-1.5"
              >
                <span>
                  {entry.name} <span className="text-xs text-fg-muted">({entry.detail})</span>
                </span>
                <span className="text-xs text-fg-subtle">arma · na aba Jogo</span>
              </li>
            ))}
          {sheet.equipment.map((entry, index) => (
            <li
              key={`${entry.name}-${index}`}
              className="flex items-center justify-between gap-2 py-1.5"
            >
              <span>
                {entry.quantity > 1 ? `${entry.quantity}× ` : ''}
                {entry.name}
              </span>
              {canPlay ? (
                <button
                  type="button"
                  className="text-xs text-fg-subtle underline"
                  onClick={() =>
                    void save({
                      ...sheet,
                      equipment:
                        entry.quantity > 1
                          ? sheet.equipment.map((item, position) =>
                              position === index ? { ...item, quantity: item.quantity - 1 } : item,
                            )
                          : sheet.equipment.filter((_, position) => position !== index),
                    })
                  }
                >
                  Usar/remover 1
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        {canPlay ? (
          <div className="mt-4 flex flex-col gap-2">
            <div className="flex flex-wrap items-end gap-2">
              <SelectField
                id="sds-shop-item"
                label="Da loja"
                value={item}
                onChange={(event) => setItem(event.target.value)}
              >
                {SDS_SHOP.filter((entry) => entry.price !== null).map((entry) => (
                  <option key={entry.name} value={entry.name}>
                    {entry.name} ({formatMoney(Math.round(entry.price! * 100))})
                  </option>
                ))}
              </SelectField>
              <Button
                size="sm"
                variant="secondary"
                disabled={
                  !sdsCanAfford(
                    sheet,
                    Math.round(
                      (SDS_SHOP.find((shopItem) => shopItem.name === item)?.price ?? 0) * 100,
                    ),
                  )
                }
                onClick={() => {
                  try {
                    void save(buyShopItem(sheet, item));
                  } catch (error) {
                    toast({ tone: 'warning', title: (error as Error).message });
                  }
                }}
              >
                Comprar
              </Button>
            </div>
            {!sdsCanAfford(
              sheet,
              Math.round((SDS_SHOP.find((shopItem) => shopItem.name === item)?.price ?? 0) * 100),
            ) ? (
              <p className="text-xs text-danger">Dinheiro insuficiente para este item.</p>
            ) : null}
            <div className="flex flex-wrap items-end gap-2">
              <TextField
                id="sds-custom-item"
                label="Outro item"
                value={custom}
                maxLength={120}
                onChange={(event) => setCustom(event.target.value)}
              />
              <Button
                size="sm"
                variant="secondary"
                disabled={!custom.trim()}
                onClick={() => {
                  void save(addEquipment(sheet, custom.trim()));
                  setCustom('');
                }}
              >
                Adicionar
              </Button>
            </div>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------------- XP e reputação

function ProgressTab({
  sheet,
  save,
  rollDice,
  busy,
  canPlay,
  canEdit,
  toast,
  rules,
}: Shared & { rules: SdsCampaignRules }) {
  const questions = [...SDS_XP_QUESTIONS, ...rules.extraXpQuestions];
  const [answers, setAnswers] = useState<boolean[]>(() => questions.map(() => false));
  const [crime, setCrime] = useState<string>(SDS_CRIMES[0].crime);
  const [abilityKey, setAbilityKey] = useState('');
  const [maneuver, setManeuver] = useState('');
  const next = xpForNextLevel(sheet.level, rules.xpPerLevel);
  const available = sdsAvailableAbilities(sheet);
  const maneuvers = sdsAvailableManeuvers(sheet);
  const chosen = available.find((item) => item.key === abilityKey);
  const crimesBounty = (list: readonly string[]) =>
    bountyFor(
      list.map((name) => ({
        bounty: SDS_CRIMES.find((entry) => entry.crime === name)?.bounty ?? 0,
      })),
    );

  const tryAction = (action: () => SdsSheet) => {
    try {
      void save(action());
    } catch (error) {
      toast({ tone: 'warning', title: (error as Error).message });
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader
          title="Experiência"
          description={`Nível ${sheet.level} · ${sheet.xp}/${next} XP`}
        />
        <p className="text-sm text-fg-muted">Perguntas do fim da sessão: 1 XP por SIM.</p>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {questions.map((question, index) => (
            <li key={question}>
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={answers[index] ?? false}
                  onChange={(event) =>
                    setAnswers(
                      answers.map((value, position) =>
                        position === index ? event.target.checked : value,
                      ),
                    )
                  }
                />
                {question}
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            disabled={!canPlay}
            onClick={() => {
              const gained = xpFromAnswers(answers);
              void save({ ...sheet, xp: sheet.xp + gained });
              setAnswers(questions.map(() => false));
              toast({ tone: 'success', title: `+${gained} XP` });
            }}
          >
            Somar XP ({xpFromAnswers(answers)})
          </Button>
          <Button
            variant="secondary"
            disabled={!canPlay || !canLevelUp(sheet, rules.xpPerLevel)}
            onClick={() => tryAction(() => levelUp(sheet, rules.xpPerLevel))}
          >
            {sdsLevelRequirement(sheet, rules.xpPerLevel) || 'Subir de nível'}
          </Button>
        </div>
        <div className="mt-3">
          <HouseRule>
            {SDS_HOUSE_RULES.levelUp} XP por nível nesta mesa: {rules.xpPerLevel} × nível atual.
          </HouseRule>
        </div>
        {sheet.pendingAttributePoints ? (
          <div className="mt-4 flex flex-col gap-2">
            <p className="text-sm font-medium">
              Ponto de atributo do nível ({sheet.pendingAttributePoints})
            </p>
            <div className="flex flex-wrap gap-2">
              {SDS_ATTRIBUTES.map((key) => (
                <Button
                  key={key}
                  size="sm"
                  variant="secondary"
                  disabled={!canPlay || busy || sheet.attributes[key] >= SDS_MAX_SCORE}
                  onClick={async () => {
                    if (key !== 'fisico') return tryAction(() => spendAttributePoint(sheet, key));
                    const values = await rollDice('PV do novo ponto de Físico (1d6+2)');
                    if (values)
                      tryAction(() => spendAttributePoint(sheet, key, hpRollFromD6(values[0]!)));
                  }}
                >
                  {sheet.attributes[key] >= SDS_MAX_SCORE
                    ? `${sdsAttributeLabels[key]} no máximo`
                    : `+1 ${sdsAttributeLabels[key]}`}
                </Button>
              ))}
            </div>
          </div>
        ) : null}
        {sheet.pendingAbilityPicks ? (
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <SelectField
              id="sds-new-ability"
              label="Nova habilidade"
              value={abilityKey}
              onChange={(event) => {
                setAbilityKey(event.target.value);
                setManeuver('');
              }}
            >
              <option value="">Escolha</option>
              {available.map((ability) => (
                <option key={ability.key} value={ability.key}>
                  {ability.name}
                </option>
              ))}
            </SelectField>
            {chosen?.repeatable ? (
              <SelectField
                id="sds-new-maneuver"
                label="Manobra"
                value={maneuver}
                onChange={(event) => setManeuver(event.target.value)}
              >
                <option value="">Escolha</option>
                {maneuvers.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.name}
                  </option>
                ))}
              </SelectField>
            ) : null}
            <Button
              size="sm"
              disabled={
                !canPlay ||
                !chosen ||
                Boolean(chosen.repeatable && !maneuvers.some((item) => item.key === maneuver))
              }
              onClick={() => {
                tryAction(() => addAbility(sheet, abilityKey, maneuver));
                setAbilityKey('');
                setManeuver('');
              }}
            >
              Aprender
            </Button>
          </div>
        ) : null}
        {abilityKey ? (
          <p className="mt-2 text-xs text-fg-muted">{sdsAbilityByKey.get(abilityKey)?.text}</p>
        ) : null}
      </Card>

      <Card>
        <CardHeader title="Reputação" description={reputationLabel(sheet.reputation.value)} />
        <div className="flex gap-1" role="group" aria-label="Barra de reputação">
          {[-1, 0, 1].map((value) => (
            <button
              key={value}
              type="button"
              disabled={!canPlay}
              onClick={() => void save({ ...sheet, reputation: { ...sheet.reputation, value } })}
              aria-pressed={sheet.reputation.value === value}
              className={`flex-1 rounded-md border px-2 py-2 text-sm ${
                sheet.reputation.value === value
                  ? 'border-[#e9a35a] bg-hover text-fg-accent'
                  : 'border-line text-fg-muted'
              }`}
            >
              {value < 0 ? 'Má' : value > 0 ? 'Boa' : 'Nenhuma'}
            </button>
          ))}
        </div>
        <ReputationName sheet={sheet} save={save} canEdit={canPlay} />
        <p className="mt-2 text-xs text-fg-muted">
          A Juíza move a barra conforme as atitudes: +1 onde a reputação ajuda, −1 onde atrapalha.
        </p>

        <h4 className="mt-6 font-serif text-lg text-fg-accent">Recompensa: ${sheet.bounty}</h4>
        <ul className="mt-2 flex flex-col gap-1 text-sm">
          {sheet.crimes.map((name, index) => (
            <li key={`${name}-${index}`} className="flex items-center justify-between">
              <span>
                {name} (${SDS_CRIMES.find((entry) => entry.crime === name)?.bounty ?? 0})
              </span>
              {canEdit ? (
                <button
                  type="button"
                  className="text-xs text-fg-subtle underline"
                  onClick={() => {
                    const crimes = sheet.crimes.filter((_, position) => position !== index);
                    void save({ ...sheet, crimes, bounty: crimesBounty(crimes) });
                  }}
                >
                  Retirar
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        {canPlay ? (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <SelectField
              id="sds-crime"
              label="Crime"
              value={crime}
              onChange={(event) => setCrime(event.target.value)}
            >
              {SDS_CRIMES.map((entry) => (
                <option key={entry.crime} value={entry.crime}>
                  {entry.crime} (${entry.bounty})
                </option>
              ))}
            </SelectField>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const crimes = [...sheet.crimes, crime];
                void save({ ...sheet, crimes, bounty: crimesBounty(crimes) });
              }}
            >
              Registrar crime
            </Button>
          </div>
        ) : null}

        {sheet.dishonor.length ? (
          <div className="mt-6">
            <h4 className="font-serif text-lg text-fg-accent">Honra ferida</h4>
            <p className="text-xs text-fg-muted">
              −1 em todos os testes contra quem venceu você por fuga do duelo.
            </p>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {sheet.dishonor.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

function ReputationName({ sheet, save, canEdit }: Pick<Shared, 'sheet' | 'save' | 'canEdit'>) {
  const [name, setName] = useState(sheet.reputation.name);
  return (
    <div className="mt-3 flex flex-wrap items-end gap-2">
      <TextField
        id="sds-reputation-name"
        label="Nome que a fama deu (ex.: “A Viúva de Tucson”)"
        value={name}
        maxLength={80}
        disabled={!canEdit}
        onChange={(event) => setName(event.target.value)}
      />
      {canEdit ? (
        <Button
          size="sm"
          variant="secondary"
          disabled={name === sheet.reputation.name}
          onClick={() =>
            void save({ ...sheet, reputation: { ...sheet.reputation, name: name.trim() } })
          }
        >
          Salvar
        </Button>
      ) : null}
    </div>
  );
}

// -------------------------------------------------------------------------------------- duelo

function DuelTab({ sheet, save, canPlay, toast }: Shared) {
  const [opponent, setOpponent] = useState('');
  const [bet, setBet] = useState('Revólver (tiro de desarme)');
  const [useFate, setUseFate] = useState(sheet.fate.cards.length === 2);
  const [duel, setDuel] = useState<SdsDuel | null>(null);

  const start = () =>
    setDuel(
      startDuel(useFate && sheet.fate.cards.length === 2 ? sheet.fate.cards : [], (sides) =>
        rollN(sides),
      ),
    );
  const swap = (index: number) => {
    if (duel) setDuel(swapDuelCard(duel, index));
  };

  const result = duel?.revealed ? duelWinner(duel.mine, duel.theirs, duel.board) : null;

  return (
    <Card>
      <CardHeader
        title="Duelo ao pôr do sol"
        description="Poker Texas Hold’em: 2 cartas para cada duelista e 5 na mesa. A Juíza decide o momento do duelo."
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <TextField
          id="sds-duel-opponent"
          label="Oponente"
          value={opponent}
          maxLength={120}
          onChange={(event) => setOpponent(event.target.value)}
        />
        <TextField
          id="sds-duel-bet"
          label="Aposta atual (onde o tiro vai acertar)"
          value={bet}
          maxLength={80}
          onChange={(event) => setBet(event.target.value)}
        />
        <label className="flex items-center gap-2 self-end text-sm">
          <input
            type="checkbox"
            checked={useFate}
            disabled={sheet.fate.cards.length < 2 || Boolean(duel)}
            onChange={(event) => setUseFate(event.target.checked)}
          />
          Usar minhas 2 Cartas de Sina (podem ser trocadas)
        </label>
      </div>
      <p className="mt-2 text-xs text-fg-muted">
        As apostas vão das partes menos vitais às mais importantes (cabeça ou coração). A primeira,
        por padrão, é um tiro de desarme no revólver do oponente.
      </p>
      <details className="mt-3 rounded-lg border border-line p-3 text-sm">
        <summary className="cursor-pointer font-medium">
          Como funciona o duelo (mãos do pôquer)
        </summary>
        <p className="mt-2 text-fg-muted">{SDS_DUEL_HELP}</p>
        <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-fg-muted">
          {SDS_HAND_RANKING.map((hand) => (
            <li key={hand.name}>
              <span className="text-fg">{hand.name}</span>: {hand.example}
            </li>
          ))}
        </ol>
      </details>

      {!duel ? (
        <Button className="mt-4" disabled={!canPlay} onClick={start}>
          Embaralhar e dar as cartas
        </Button>
      ) : (
        <div className="mt-5 flex flex-col gap-5">
          <div>
            <p className="eyebrow">{opponent.trim() || 'Oponente'}</p>
            <div className="mt-2 flex gap-2">
              {duel.theirs.map((card) => (
                <PlayingCard
                  key={`${card.rank}-${card.suit}`}
                  card={card}
                  hidden={!duel.revealed}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="eyebrow">Mesa · aposta: {bet || '—'}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {duel.board.map((card, index) => (
                <PlayingCard
                  key={`${card.rank}-${card.suit}`}
                  card={card}
                  hidden={index >= duel.shown}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="eyebrow">Suas cartas</p>
            <div className="mt-2 flex gap-2">
              {duel.mine.map((card, index) => (
                <div key={`${card.rank}-${card.suit}`} className="flex flex-col items-center gap-1">
                  <PlayingCard card={card} />
                  {duel.usedFate && !duel.revealed ? (
                    <button type="button" className="text-xs underline" onClick={() => swap(index)}>
                      Trocar
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
          {result ? (
            <Alert
              tone={result.result > 0 ? 'success' : result.result < 0 ? 'danger' : 'warning'}
              title={
                result.result > 0
                  ? 'Você vence o duelo'
                  : result.result < 0
                    ? 'O oponente vence o duelo'
                    : 'Empate'
              }
            >
              Sua mão: {sdsPokerHandLabels[result.first.name]} (
              {result.first.cards.map(cardLabel).join(' ')}). Oponente:{' '}
              {sdsPokerHandLabels[result.second.name]} (
              {result.second.cards.map(cardLabel).join(' ')}). Aposta: {bet}.
            </Alert>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {!duel.revealed && duel.shown < 5 ? (
              <Button onClick={() => setDuel(advanceDuel(duel))}>
                Puxar a {duel.shown === 3 ? 'quarta' : 'quinta'} carta
              </Button>
            ) : null}
            {!duel.revealed && duel.shown === 5 ? (
              <Button onClick={() => setDuel(advanceDuel(duel))}>Revelar as cartas</Button>
            ) : null}
            {!duel.revealed ? (
              <Button
                variant="danger"
                disabled={!canPlay}
                onClick={() => {
                  void save(fleeDuel(sheet, opponent));
                  setDuel(null);
                  toast({
                    tone: 'warning',
                    title: 'Você correu do duelo',
                    description:
                      'Tiro no revólver: a ferida é na honra. −1 em todos os testes contra esse oponente.',
                  });
                }}
              >
                Correr do duelo
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => setDuel(null)}>
              Novo duelo
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

// ------------------------------------------------------------------------------------ peças

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md border border-line bg-card p-3 text-center">
      <p className="text-xs uppercase tracking-wider text-fg-muted">{label}</p>
      <p className="font-serif text-2xl text-fg-accent tabular">{value}</p>
    </div>
  );
}

function HpBox({
  sheet,
  hpMax,
  canPlay,
  save,
}: {
  sheet: SdsSheet;
  hpMax: number;
  canPlay: boolean;
  save: (next: SdsSheet) => Promise<unknown>;
}) {
  const change = (delta: number) => {
    const hp = Math.max(0, Math.min(hpMax, sheet.hp + delta));
    void save({ ...sheet, hp, dying: hp === 0 });
  };
  return (
    <div className="rounded-md border border-line bg-card p-3 text-center">
      <p className="text-xs uppercase tracking-wider text-fg-muted">PV</p>
      <p
        className={`font-serif text-2xl tabular ${sheet.hp <= 0 ? 'text-danger' : 'text-fg-accent'}`}
      >
        {sheet.hp}/{hpMax}
      </p>
      {canPlay ? (
        <div className="mt-1 flex justify-center gap-1">
          <button
            type="button"
            className="rounded px-2 text-sm hover:bg-hover"
            aria-label="Perder 1 PV"
            onClick={() => change(-1)}
          >
            −
          </button>
          <button
            type="button"
            className="rounded px-2 text-sm hover:bg-hover"
            aria-label="Recuperar 1 PV"
            onClick={() => change(1)}
          >
            +
          </button>
        </div>
      ) : null}
    </div>
  );
}

function FirstDrum({ sheet }: { sheet: SdsSheet }) {
  const gun = sheet.weapons.find((entry) => entry.ammo !== null && !entry.broken);
  return gun && gun.ammo !== null ? (
    <RevolverDrum loaded={gun.loaded} capacity={gun.ammo} size={52} />
  ) : null;
}
