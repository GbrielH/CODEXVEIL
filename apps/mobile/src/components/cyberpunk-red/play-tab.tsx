import { withoutFumble } from '@codexveil/domain';
import {
  CP_DIFFICULTIES,
  CP_SP_RULE,
  CP_SPEEDWARE_HELP,
  CRITICAL_INJURY_DAMAGE,
  chromeInUse,
  chromePassives,
  describeCheck,
  type CpStabilizationSkill,
  toggleChromeUse,
  type CpBook,
  type CpRollPart,
  CP_THERAPY_COST,
  CP_THERAPY_HELP,
  addInjury,
  afterAttack,
  applyDamage,
  applyHealing,
  attackModes,
  attackOptions,
  cpAttackModeLabels,
  cpWoundLabels,
  deathSave,
  initiativeBreakdown,
  logMoneyChange,
  CP_STABILIZATION_SKILLS,
  attackOptionLabel,
  moveNow,
  partsText,
  partsTotal,
  penaltyParts,
  planAttack,
  rollStabilization,
  stabilizedSheet,
  reloadWeapon,
  restDay,
  rollAttackDamage,
  rollCheck,
  rollInjury,
  rollTherapy,
  setEmbeddedLoaded,
  signed,
  situationParts,
  situationalModifiers,
  soloEffect,
  speedwareOf,
  therapyBlock,
  toggleSandevistan,
  woundState,
  type CpAttackMode,
  type CpAttackOption,
  type CpCheck,
  type CpDamageRoll,
  rebaseSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { CheckRow } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/segmented';
import { Notice } from '@/components/ui/states';
import { fonts, spacing } from '@/lib/theme';
import { CpGlossary } from './glossary';
import { WeaponPicture } from './weapon-picture';
import { Box, NeonCard, Row, SavedNumberField, Stat, Stepper, neon, type CpMobileApi } from './ui';

/** Ajustes do próximo teste, divididos entre Jogo, Perícias e NET. */
export interface CpSituation {
  dv: number;
  modifier: number;
  luck: number;
  /** Desconta ferimento e lesões. Sempre ligado; dá para ignorar numa rolagem só. */
  penalty: boolean;
  stabilizationSpent?: boolean;
  /** Mantém a arma escolhida ao trocar de aba. */
  attackId?: string;
  /** Situações marcadas para o próximo teste (ouvindo, cantando, usa a mão ferida…). */
  active: readonly string[];
  /** Próxima rolagem secreta: só quem rolou e o mestre veem no mural. Volta a pública depois. */
  secret: boolean;
}
/** Um teste feito na ficha, com a conta aberta (STAT, perícia, bônus, Sorte, modificador). */
export interface CpCheckEntry {
  check: CpCheck;
  parts: CpRollPart[];
  secret: boolean;
  at: string;
}
export interface SituationProps {
  api: CpMobileApi;
  situation: CpSituation;
  onSituation: (value: CpSituation) => void;
}

/** O próximo teste volta ao normal depois de cada rolagem. */
const afterRoll = (situation: CpSituation): CpSituation => ({
  ...situation,
  luck: 0,
  secret: false,
  penalty: true,
  active: [],
});
const woundParts = (api: CpMobileApi) => penaltyParts(api.sheet, api.hp, api.derived.maxHp);
/** Sorte, modificador, situações e ferimentos do próximo teste, cada um com nome. */
const extraParts = (api: CpMobileApi, situation: CpSituation, skill = ''): CpRollPart[] =>
  situationParts(
    api.sheet,
    api.hp,
    api.derived.maxHp,
    { ...situation, luck: Math.min(situation.luck, api.luck?.current ?? 0) },
    skill,
  );

/** Rola um teste com a situação atual, gasta a Sorte e devolve o resultado. */
export function useCheck({ api, situation, onSituation }: SituationProps) {
  const [last, setLast] = useState<CpCheckEntry | null>(null);
  const luck = Math.min(situation.luck, api.luck?.current ?? 0);
  const extraFor = (skill = '') => partsTotal(extraParts(api, situation, skill));
  const test = (label: string, base: number, parts?: CpRollPart[], skill = '') =>
    void api.run(async () => {
      const added = extraParts(api, situation, skill);
      const check = await rollCheck(api.roll, {
        label: situation.secret ? `${label} (secreta)` : label,
        bonus: base + partsTotal(added),
        target: api.showHumanity ? situation.dv || null : null,
      });
      if (!check) return;
      const entry: CpCheckEntry = {
        check: { ...check, label },
        parts: [...(parts ?? [{ label, value: base }]), ...added],
        secret: situation.secret,
        at: new Date().toISOString(),
      };
      setLast(entry);
      api.record(entry);
      if (luck) await api.adjust('sorte', 'spend', luck);
      onSituation(afterRoll(situation));
    });
  return { last, test, extraFor };
}

/** Resumo do próximo teste nas abas que rolam; os ajustes ficam na aba Jogo. */
export function SituationSummary({ api, situation }: Omit<SituationProps, 'onSituation'>) {
  if (!api.showHumanity) return null;
  const dv = CP_DIFFICULTIES.find((item) => item.dv === situation.dv);
  const wounds = woundParts(api);
  const luck = Math.min(situation.luck, api.luck?.current ?? 0);
  return (
    <Box>
      <AppText variant="small">
        Próximo teste: {situation.dv ? `DV ${situation.dv}${dv ? ` (${dv.label})` : ''}` : 'sem DV'}
        {situation.modifier ? ` · modificador ${signed(situation.modifier)}` : ''}
        {luck ? ` · Sorte +${luck}` : ''}
        {wounds.map((part) => ` · ${part.label} ${signed(part.value)}`).join('')}. A DV quem diz é o
        mestre.
      </AppText>
      <Button
        compact
        variant="ghost"
        label="Ajustar na aba Jogo"
        onPress={() => api.goTo('jogo')}
      />
    </Box>
  );
}

export function SituationCard({
  api,
  situation,
  onSituation,
  withDv = true,
}: SituationProps & { withDv?: boolean }) {
  const luck = api.luck?.current ?? 0;
  const wounds = woundParts(api);
  return (
    <NeonCard
      title={api.showHumanity ? 'Próximo teste' : 'Sorte e modificadores'}
      description={
        api.showHumanity
          ? 'STAT + perícia + 1d10 deve passar da DV. Empate falha.'
          : 'Escolha a Sorte e os ajustes antes de rolar.'
      }
    >
      {api.showHumanity && withDv ? (
        <PickerField
          label="DV"
          value={String(situation.dv)}
          options={[
            { value: '0', label: 'Sem DV' },
            ...CP_DIFFICULTIES.map((item) => ({
              value: String(item.dv),
              label: `${item.dv} · ${item.label}`,
            })),
          ]}
          onChange={(value) => onSituation({ ...situation, dv: Number(value) })}
        />
      ) : null}
      <Stepper
        label="Modificador (bônus ou penalidade que o mestre der)"
        value={situation.modifier}
        min={-20}
        max={20}
        onChange={(modifier) => onSituation({ ...situation, modifier })}
      />
      <Stepper
        label={`Sorte (${luck} restantes)`}
        value={Math.min(situation.luck, luck)}
        max={luck}
        onChange={(value) => onSituation({ ...situation, luck: value })}
      />
      {situationalModifiers(api.sheet).map((item) => (
        <CheckRow
          key={item.id}
          label={`${item.label} (${item.source} ${signed(item.value)})`}
          checked={situation.active.includes(item.id)}
          onChange={(on) =>
            onSituation({
              ...situation,
              active: on
                ? [...situation.active, item.id]
                : situation.active.filter((entry) => entry !== item.id),
            })
          }
        />
      ))}
      {wounds.length ? (
        <Box>
          <AppText style={{ color: neon.red }}>
            Já descontado em todos os testes e ataques.{' '}
            {wounds.map((part) => `${part.label} ${signed(part.value)}`).join(' · ')}
          </AppText>
        </Box>
      ) : (
        <AppText variant="small">
          Ferimentos e lesões entram sozinhos na conta quando existirem.
        </AppText>
      )}
      <CheckRow
        label="Próxima rolagem secreta (só você e o mestre veem no mural)"
        checked={situation.secret}
        onChange={(secret) => onSituation({ ...situation, secret })}
      />
    </NeonCard>
  );
}

/** Resultado de um teste com o crítico e o alvo. */
export function CheckResult({
  check,
  parts,
  secret = false,
}: {
  check: CpCheck;
  parts?: CpRollPart[];
  secret?: boolean;
}) {
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: spacing[2] }}>
      <Row style={{ flexWrap: 'nowrap' }}>
        <AppText
          style={{ fontSize: 34, lineHeight: 42, color: neon.cyan, fontFamily: fonts.sansSemiBold }}
        >
          {check.total}
        </AppText>
        <View style={{ flex: 1 }}>
          <AppText>
            {check.label}
            {secret ? ' (secreta)' : ''}
          </AppText>
          <AppText variant="small">
            {parts
              ? describeCheck(check, parts)
              : `d10: ${check.dice.join(check.critical === 'falha' ? ' − ' : ' + ')} · bônus ${signed(check.bonus)}`}
            {check.target !== null ? ` · alvo ${check.target}` : ''}
          </AppText>
        </View>
      </Row>
      <Row>
        {check.critical ? (
          <Badge
            label={check.critical === 'sucesso' ? 'Sucesso crítico' : 'Falha crítica'}
            tone={check.critical === 'sucesso' ? 'success' : 'danger'}
          />
        ) : null}
        {check.success !== null ? (
          <Badge
            label={check.success ? 'Passou' : 'Falhou'}
            tone={check.success ? 'success' : 'danger'}
          />
        ) : null}
      </Row>
    </View>
  );
}

export function PlayTab(props: SituationProps) {
  return (
    <>
      {props.api.showHumanity ? <SituationCard {...props} /> : null}
      <VitalsCard {...props} />
      {!props.api.showHumanity ? <SituationCard {...props} withDv={false} /> : null}
      <SpeedwareCard api={props.api} />
      <ChromeUseCard api={props.api} />
      <PassivesCard api={props.api} />
      <AttackCard {...props} />
      <TherapyCard api={props.api} />
      <InjuriesCard api={props.api} />
      <CpGlossary
        title="Termos do combate"
        terms={[
          'dv',
          'sp',
          'serious',
          'mortal',
          'deathSave',
          'initiative',
          'luck',
          'evasion',
          'critical',
          'armorPiercing',
          'rof',
          'round',
          'action',
          'fumble',
        ]}
      />
      <HistoryCard api={props.api} />
    </>
  );
}

const RECENT_CHECKS = 5;
/** Rolagens feitas nesta ficha enquanto o app está aberto, do mais novo para o mais antigo. */
function HistoryCard({ api }: { api: CpMobileApi }) {
  const [open, setOpen] = useState(false);
  if (!api.checks.length) return null;
  const older = api.checks.length - RECENT_CHECKS;
  return (
    <NeonCard
      title={`Rolagens desta sessão (${api.checks.length})`}
      description="As 5 últimas, com a conta inteira de cada teste. Fica até você limpar ou fechar a ficha."
    >
      {(open ? api.checks : api.checks.slice(0, RECENT_CHECKS)).map((entry) => (
        <Box key={entry.at}>
          <CheckResult check={entry.check} parts={entry.parts} secret={entry.secret} />
        </Box>
      ))}
      <Row>
        {older > 0 ? (
          <Button
            compact
            variant="ghost"
            label={open ? 'Mostrar só as 5 últimas' : `Ver as ${older} anteriores`}
            onPress={() => setOpen((value) => !value)}
          />
        ) : null}
        <Button compact variant="ghost" label="Limpar" onPress={api.clearChecks} />
      </Row>
    </NeonCard>
  );
}

/** Implantes sem número no livro, mas que mudam o que o personagem percebe, resiste ou consegue. */
function PassivesCard({ api }: { api: CpMobileApi }) {
  const pieces = chromePassives(api.sheet);
  if (!pieces.length) return null;
  return (
    <NeonCard
      title="Sempre ligado no seu corpo"
      description="Implantes que funcionam sozinhos. Não somam número: lembre a mesa quando a cena pedir. Os que somam já estão na conta dos testes, da iniciativa, dos PV e da proteção."
    >
      {pieces.map((piece) => (
        <Box key={piece.key}>
          <AppText style={{ fontFamily: fonts.sansSemiBold }}>{piece.name}</AppText>
          <AppText variant="small">{piece.text}</AppText>
        </Box>
      ))}
    </NeonCard>
  );
}

/** Cromo que se usa na cena (armas escondidas, tiro único, oxigênio, gancho…). */
function ChromeUseCard({ api }: { api: CpMobileApi }) {
  const { sheet, canPlay, busy } = api;
  const pieces = chromeInUse(sheet);
  if (!pieces.length) return null;
  return (
    <NeonCard
      title="Cromo em uso"
      description="Peças instaladas que você usa na cena. O estado fica salvo na ficha para a mesa ver."
    >
      {pieces.map(({ piece, use }) => (
        <Box key={piece.id}>
          <AppText style={{ fontFamily: fonts.sansSemiBold }}>
            {piece.name} ·{' '}
            {use.states ? (piece.active ? use.states.on : use.states.off) : 'Gasta uma Ação'}
          </AppText>
          <AppText variant="small">{use.help}</AppText>
          {use.states ? (
            <Button
              compact
              variant={piece.active ? 'ghost' : 'secondary'}
              label={piece.active ? use.states.turnOff : use.states.turnOn}
              disabled={!canPlay || busy}
              onPress={() =>
                void api.run(async () => {
                  await api.update((current) => toggleChromeUse(current, piece.id));
                })
              }
            />
          ) : null}
        </Box>
      ))}
    </NeonCard>
  );
}

/** Terapia: ação comum de entre sessões. O jogador vê só o efeito, nunca os pontos. */
function TherapyCard({ api }: { api: CpMobileApi }) {
  const { sheet, derived, canPlay, busy, showHumanity } = api;
  const [note, setNote] = useState<string | null>(null);
  const full = sheet.humanity.masked
    ? sheet.humanity.healable === false
    : derived.humanity >= derived.humanityMax;
  const therapy = (kind: 'padrao' | 'extrema') =>
    void api.run(async () => {
      const blocked = therapyBlock(sheet, kind);
      if (blocked) {
        setNote(blocked);
        return;
      }
      const before = sheet.humanity.current;
      const next = await rollTherapy(showHumanity ? api.roll : api.hiddenRoll, sheet, kind);
      const text = `Terapia ${kind === 'extrema' ? 'extrema' : 'padrão'}`;
      const saved =
        next &&
        (await api.update((current) =>
          logMoneyChange(current, rebaseSheet(sheet, next, current), { text }),
        ));
      if (!next || !saved) return;
      const paid = `Pago: ${CP_THERAPY_COST[kind].toLocaleString('pt-BR')}eb. `;
      setNote(
        showHumanity
          ? `${paid}Terapia ${kind === 'extrema' ? 'extrema' : 'padrão'}: Humanidade ${before} → ${next.humanity.current}.`
          : paid +
              'Uma semana de terapia depois, o mundo parece um pouco mais perto. A frase "Como você se sente", no topo da ficha, já conta com isso.',
      );
    });
  return (
    <NeonCard title="Terapia" description={CP_THERAPY_HELP}>
      {(['padrao', 'extrema'] as const).map((kind) => (
        <Button
          key={kind}
          compact
          variant="ghost"
          label={`Terapia ${kind === 'extrema' ? 'extrema (1.000eb, 1 semana)' : 'padrão (500eb, 1 semana)'}`}
          disabled={!canPlay || busy || full}
          onPress={() => therapy(kind)}
        />
      ))}
      <AppText variant="small">
        {!canPlay
          ? 'Só o dono da ficha ou o mestre da campanha marcam a terapia.'
          : full
            ? 'A terapia não tem mais o que devolver agora: você está inteiro, ou o que falta só volta tirando implantes.'
            : `O preço sai do dinheiro da ficha na hora (você tem ${sheet.money.toLocaleString('pt-BR')}eb). Sem dinheiro, a terapia não é marcada.`}
      </AppText>
      {note ? <Notice title="Terapia" message={note} /> : null}
    </NeonCard>
  );
}

/**
 * Speedware (Kerenzikov ou Sandevistan) no combate, igual ao site. O contador de rodadas é só da
 * tela; usar não custa Humanidade.
 */
function SpeedwareCard({ api }: { api: CpMobileApi }) {
  const { sheet, canPlay, busy } = api;
  const speed = speedwareOf(sheet);
  const [rounds, setRounds] = useState(0);
  if (!speed) return null;
  const sandevistan = speed.key === 'sandevistan';
  return (
    <NeonCard title={speed.name} description={CP_SPEEDWARE_HELP[speed.key]}>
      {sandevistan ? (
        <>
          <Button
            compact
            variant={speed.active ? 'secondary' : 'primary'}
            label={speed.active ? 'Desligar (acabou o minuto)' : 'Ligar (gasta uma Ação)'}
            disabled={!canPlay || busy}
            onPress={() =>
              void api.run(async () => {
                if (await api.update(toggleSandevistan)) setRounds(0);
              })
            }
          />
          {speed.active ? (
            <>
              <Badge tone="warning" label="Ligado: +3 na Iniciativa" />
              <AppText>Rodada {rounds} de 20 (cerca de 1 minuto)</AppText>
              <Button
                compact
                variant="ghost"
                label="Passou uma rodada"
                disabled={rounds >= 20}
                onPress={() => setRounds((value) => Math.min(20, value + 1))}
              />
              {rounds >= 20 ? (
                <AppText style={{ color: neon.red }}>
                  O minuto acabou: desligue e conte 1 hora de recarga.
                </AppText>
              ) : null}
            </>
          ) : (
            <AppText variant="small">
              Desligado. Depois de usar, ele precisa de 1 hora parado antes de ligar de novo.
            </AppText>
          )}
        </>
      ) : (
        <Badge tone="success" label="Sempre ligado" />
      )}
    </NeonCard>
  );
}

function VitalsCard({ api, situation, onSituation }: SituationProps) {
  const { sheet, derived, hp, canPlay, busy } = api;
  const [text, setText] = useState('');
  const [location, setLocation] = useState<'body' | 'head'>('body');
  const [armor, setArmor] = useState<'cheia' | 'metade' | 'nenhuma'>('cheia');
  const [piercing, setPiercing] = useState(false);
  const [critical, setCritical] = useState(false);
  const [first, setFirst] = useState(true);
  const [report, setReport] = useState<string | null>(null);
  const amount = Math.min(999, Math.max(0, Math.trunc(Number(text) || 0)));
  const state = woundState(hp, derived.maxHp);
  const wound = cpWoundLabels[state];
  const move = moveNow(sheet, hp, derived.maxHp);
  const deflection = soloEffect(sheet, 'deflection');
  const luck = api.luck?.current ?? 0;
  const locked = !canPlay || busy;
  const implantWorn = sheet.cyberware.some((piece) => piece.sp < piece.maxSp);

  const damage = () =>
    api.run(async () => {
      const result = applyDamage(sheet, {
        hp,
        damage: amount,
        location,
        halfArmor: armor === 'metade',
        ignoreArmor: armor === 'nenhuma',
        ablation: piercing ? 2 : 1,
        critical,
        deflected: !first,
      });
      // Mortalmente ferido e atingido: a lesão crítica vem sozinha, já rolada na tabela (p. 187).
      const injury = result.autoInjury ? await rollInjury(api.roll, api.book, location) : undefined;
      const hurt = injury ? addInjury(result.sheet, injury) : result.sheet;
      if (!(await api.update((current) => rebaseSheet(sheet, hurt, current)))) return;
      if (result.taken > 0) await api.adjust('pv', 'damage', result.taken);
      setReport(
        `Armadura ${result.armor}: ${result.taken} de dano nos PV${
          result.ablated ? `, SP reduzida em ${piercing ? 2 : 1}` : ''
        }.${
          result.autoInjury
            ? ` Você já estava mortalmente ferido: lesão crítica automática${
                injury ? ` (${injury.name})` : ' (role na tabela do livro)'
              }, com +${CRITICAL_INJURY_DAMAGE} direto nos PV, e o Teste de Morte ficou 1 mais difícil.`
            : ''
        }`,
      );
      setCritical(false);
      setFirst(false);
    });
  const heal = () =>
    api.run(async () => {
      const healed = applyHealing(sheet, hp, amount, derived.maxHp);
      if (
        healed.sheet !== sheet &&
        !(await api.update((current) => rebaseSheet(sheet, healed.sheet, current)))
      )
        return;
      await api.adjust('pv', 'heal', amount);
      setReport(null);
    });
  const rest = () =>
    api.run(async () => {
      const rested = restDay(sheet, hp);
      // PV só voltam depois de estabilizado; a blindagem implantada recupera 1 SP por dia sempre.
      const healed = sheet.stabilized ? rested.hp - hp : 0;
      const sp = rested.sheet.cyberware.some(
        (piece, index) => piece.sp > (sheet.cyberware[index]?.sp ?? piece.sp),
      );
      if (!(await api.update((current) => rebaseSheet(sheet, rested.sheet, current)))) return;
      if (healed) await api.adjust('pv', 'heal', healed);
      setReport(
        `Um dia de descanso: ${healed} PV recuperados${sp ? ' e +1 de SP na blindagem implantada' : ''}.`,
      );
    });
  const save = () =>
    api.run(async () => {
      const die = (await api.roll('1d10', 'Teste de Morte'))?.[0];
      if (!die) return;
      const result = deathSave(sheet, die);
      await api.update((current) => rebaseSheet(sheet, result.sheet, current));
      setReport(
        `Teste de Morte: ${result.total} contra CORPO ${result.target}. ${
          result.success ? 'Continua vivo.' : 'O personagem morre.'
        }`,
      );
    });
  const stabilize = (skill: CpStabilizationSkill) =>
    api.run(async () => {
      const spentLuck = Math.min(situation.luck, luck);
      const result = await rollStabilization(api.roll, sheet, hp, derived.maxHp, skill, {
        ...situation,
        luck: spentLuck,
      });
      if (!result) return;
      api.record({
        check: result.check,
        parts: result.parts,
        secret: situation.secret,
        at: new Date().toISOString(),
      });
      onSituation({ ...afterRoll(situation), stabilizationSpent: result.actionSpent });
      if (spentLuck) await api.adjust('sorte', 'spend', spentLuck);
      if (!result.check.success) {
        setReport(`Falhou com ${result.check.total} contra DV ${wound.dv}. Ação gasta.`);
        return;
      }
      if (!(await api.update(stabilizedSheet))) return;
      if (result.heal) await api.adjust('pv', 'heal', result.heal);
      setReport(
        result.heal
          ? 'Estabilizado com 1 PV. Fica inconsciente por 1 minuto. Ação gasta.'
          : 'Estabilizado. O descanso volta a recuperar PV. Ação gasta.',
      );
    });
  const helped = () =>
    api.run(async () => {
      if (!(await api.update(stabilizedSheet))) return;
      if (hp < 1) await api.adjust('pv', 'heal', 1 - hp);
      setReport(
        hp < 1
          ? 'Outra pessoa estabilizou você. Fica com 1 PV e inconsciente por 1 minuto.'
          : 'Outra pessoa estabilizou você. O descanso volta a recuperar PV.',
      );
    });

  return (
    <NeonCard
      title={`${hp} de ${derived.maxHp} PV`}
      description={wound.effect ? `${wound.name}: ${wound.effect}` : wound.name}
    >
      <Row>
        <Stat label="Gravemente ferido abaixo de" value={`${derived.seriousThreshold} PV`} />
        <Stat label="Teste de Morte: tirar menos que" value={derived.deathSave} />
        <Stat label="Movimento por turno" value={`${move.meters} m`} />
      </Row>
      {move.reduced ? (
        <AppText variant="small" style={{ color: neon.red }}>
          Movimento reduzido: {partsText(move.parts)} = MOVE {move.move} (nunca abaixo de 1), ou{' '}
          {move.meters} m por turno.
        </AppText>
      ) : null}
      <AppText variant="small">
        Iniciativa: 1d10 + {initiativeBreakdown(sheet)}. Abaixo da metade dos PV, você fica
        gravemente ferido. Teste de Morte = CORPO. Correr gasta a Ação e dá mais {move.runMeters} m.
        A Sorte volta cheia a cada sessão.
        {derived.sp.head === 0 ? ' Cabeça sem armadura: um tiro na cabeça entra inteiro.' : ''}
      </AppText>
      <Button
        compact
        variant="secondary"
        label={`Iniciativa ${signed(derived.initiative)}`}
        disabled={locked}
        onPress={() =>
          void api.run(async () => {
            await api.roll(
              `1d10${derived.initiative ? `+${derived.initiative}` : ''}`,
              'Iniciativa',
            );
          })
        }
      />
      <Field
        label="Dano ou cura"
        keyboardType="number-pad"
        maxLength={3}
        value={text}
        editable={canPlay}
        onChangeText={setText}
      />
      <Segmented
        accessibilityLabel="Local do dano"
        value={location}
        options={[
          { value: 'body', label: 'Corpo' },
          { value: 'head', label: 'Cabeça (dobra)' },
        ]}
        onChange={setLocation}
      />
      <PickerField
        label="Armadura"
        value={armor}
        options={[
          { value: 'cheia', label: 'Inteira (o normal)' },
          { value: 'metade', label: 'Metade (faca, soco, arte marcial)' },
          { value: 'nenhuma', label: 'Nenhuma (o golpe ignora a armadura)' },
        ]}
        onChange={(value) => setArmor(value as typeof armor)}
      />
      <CheckRow
        label="Lesão crítica (+5 direto nos PV)"
        checked={critical}
        onChange={setCritical}
      />
      <CheckRow
        label="Munição antiblindagem (gasta 2 de SP)"
        checked={piercing}
        onChange={setPiercing}
      />
      {deflection ? (
        <CheckRow
          label={`Primeiro dano da rodada (−${deflection})`}
          checked={first}
          onChange={setFirst}
        />
      ) : null}
      <Row>
        <Button
          label="Sofrer dano"
          disabled={locked || (!amount && !critical)}
          onPress={() => void damage()}
        />
        <Button
          label="Curar"
          variant="secondary"
          disabled={locked || !amount}
          onPress={() => void heal()}
        />
      </Row>
      <Row>
        <Button
          compact
          variant="ghost"
          label="Descansar um dia"
          disabled={locked || ((!sheet.stabilized || hp >= derived.maxHp) && !implantWorn)}
          onPress={() => void rest()}
        />
        <Button
          compact
          variant="ghost"
          label="Nova sessão: recuperar Sorte"
          disabled={locked || luck >= derived.stats.luck}
          onPress={() => void api.run(() => api.adjust('sorte', 'heal', derived.stats.luck))}
        />
      </Row>
      <AppText variant="small">
        {!canPlay
          ? 'Só o dono da ficha ou o mestre da campanha usam estes botões.'
          : [
              !sheet.stabilized
                ? 'Descansar só recupera PV depois de alguém estabilizar o personagem.'
                : hp >= derived.maxHp
                  ? 'Descansar: os PV já estão cheios.'
                  : 'Descansar: um dia recupera PV iguais ao CORPO.',
              implantWorn ? CP_SP_RULE : '',
              luck >= derived.stats.luck
                ? 'Nova sessão: a Sorte já está cheia.'
                : 'Nova sessão: use no começo de cada sessão para encher a Sorte.',
            ].join(' ')}
      </AppText>
      {state === 'mortal' ? (
        <Box>
          <AppText>
            1d10 + {sheet.deathPenalty + derived.deathPenaltyBase} precisa ficar abaixo de{' '}
            {derived.deathSave}; 10 natural sempre falha. Estabilizar: DV {wound.dv}.
          </AppText>
          <Button
            compact
            variant="danger"
            label="Teste de Morte"
            disabled={locked}
            onPress={() => void save()}
          />
        </Box>
      ) : null}
      {wound.dv !== null && !sheet.stabilized ? (
        <Box>
          <AppText variant="small">
            Estabilizar custa 1 Ação, mesmo se falhar. Role Técnica + perícia + 1d10 e passe da DV{' '}
            {wound.dv} para começar a se recuperar.
          </AppText>
          {CP_STABILIZATION_SKILLS.map((skill) => (
            <Button
              key={skill.key}
              compact
              variant="secondary"
              label={`Estabilizar · ${skill.label} · DV ${wound.dv}`}
              disabled={locked || Boolean(situation.stabilizationSpent)}
              onPress={() => void stabilize(skill.key)}
            />
          ))}
          <Button
            compact
            variant="ghost"
            label="Outra pessoa já me estabilizou"
            disabled={locked}
            onPress={() => void helped()}
          />
        </Box>
      ) : null}
      {situation.stabilizationSpent ? (
        <Box>
          <AppText variant="small">Ação usada para estabilizar.</AppText>
          <Button
            compact
            variant="ghost"
            label="Começar próximo turno"
            disabled={locked}
            onPress={() => onSituation({ ...situation, stabilizationSpent: false })}
          />
        </Box>
      ) : null}
      {report ? <Notice message={report} /> : null}
      {sheet.armor.shield ? (
        <SavedNumberField
          label={`${sheet.armor.shield.name} (máximo ${sheet.armor.shield.maxHp} PV)`}
          value={sheet.armor.shield.hp}
          max={sheet.armor.shield.maxHp}
          disabled={!canPlay}
          onSave={(value) =>
            void api.update((current) => ({
              ...current,
              armor: {
                ...current.armor,
                shield: current.armor.shield && { ...current.armor.shield, hp: value },
              },
            }))
          }
        />
      ) : null}
    </NeonCard>
  );
}

interface LastAttack {
  option: CpAttackOption;
  mode: CpAttackMode;
  check: CpCheck;
  parts: CpRollPart[];
  damage: CpDamageRoll | null;
}

function AttackCard({ api, situation, onSituation }: SituationProps) {
  const { sheet, book, canPlay, busy } = api;
  const options = attackOptions(sheet, book);
  const chosen = situation.attackId;
  const setChosen = (attackId: string) => onSituation({ ...situation, attackId });
  const [mode, setMode] = useState<CpAttackMode>('normal');
  const [distance, setDistance] = useState('6');
  const [defense, setDefense] = useState('');
  const [last, setLast] = useState<LastAttack | null>(null);
  const [firstHit, setFirstHit] = useState(true);
  const option = options.find((item) => item.id === chosen) ?? options[0]!;
  const modes = attackModes(option.weapon);
  const activeMode = modes.includes(mode) ? mode : 'normal';
  const luck = Math.min(situation.luck, api.luck?.current ?? 0);
  const meters = Math.min(800, Math.max(0, Math.trunc(Number(distance) || 0)));
  const plan = planAttack(sheet, book, option, {
    mode: activeMode,
    meters,
    defense: defense.trim() && Number.isFinite(Number(defense)) ? Number(defense) : null,
    modifier: situation.modifier + luck,
    health: { hp: api.hp, maxHp: api.derived.maxHp },
    stabilizationSpent: Boolean(situation.stabilizationSpent),
  });
  const weakness = soloEffect(sheet, 'weakness');
  const index = option.index;
  const locked = !canPlay || busy;

  const attack = () =>
    api.run(async () => {
      const ignoreFumble = soloEffect(sheet, 'fumble') > 0;
      const check = await rollCheck(
        (expression, label) =>
          api.roll(expression, ignoreFumble && label === plan.label ? withoutFumble(label) : label),
        { label: plan.label, bonus: plan.bonus, target: plan.target, ignoreFumble },
      );
      if (!check) return;
      setLast({ option, mode: activeMode, check, parts: plan.parts, damage: null });
      api.record({
        check,
        parts: plan.parts,
        secret: situation.secret,
        at: new Date().toISOString(),
      });
      if (plan.shots && (index !== null || option.weapon.magazine === 1))
        await api.update((current) => afterAttack(current, option, plan.shots));
      if (luck) await api.adjust('sorte', 'spend', luck);
      onSituation(afterRoll(situation));
    });
  const damage = () =>
    api.run(async () => {
      if (!last) return;
      const rolled = await rollAttackDamage(
        api.roll,
        last.option,
        { mode: last.mode, total: last.check.total, target: last.check.target },
        firstHit ? weakness : 0,
      );
      if (!rolled) return;
      setLast({ ...last, damage: rolled });
      setFirstHit(false);
    });
  const reload = () =>
    api.run(async () => {
      if (index === null) {
        await api.update((current) => setEmbeddedLoaded(current, option.id, true));
        return;
      }
      let message: string | null = null;
      const saved = await api.update((current) => {
        const result = reloadWeapon(current, index);
        message = result.message;
        return result.sheet;
      });
      if (saved && message) api.notify('warning', 'Não recarregou', message);
    });

  return (
    <NeonCard
      title="Ataques"
      description="No tiro, o alvo (DV) vem da distância: quanto mais longe, maior, pela tabela de alcance do livro. Corpo a corpo, o alvo é a Evasão de quem leva o golpe."
    >
      <PickerField
        label="Arma"
        value={option.id}
        options={options.map((item) => ({
          value: item.id,
          label: attackOptionLabel(item),
        }))}
        onChange={setChosen}
      />
      {option.source !== 'desarmado' ? <WeaponPicture weapon={option.weapon} /> : null}
      <PickerField
        label="Tipo de ataque"
        value={activeMode}
        options={modes.map((item) => ({ value: item, label: cpAttackModeLabels[item].name }))}
        onChange={(value) => setMode(value as CpAttackMode)}
      />
      {option.weapon.mode === 'ranged' ? (
        <Field
          label="Distância (m)"
          keyboardType="number-pad"
          maxLength={3}
          value={distance}
          onChangeText={setDistance}
        />
      ) : null}
      <Field
        label={option.weapon.mode === 'melee' ? 'Defesa do alvo' : 'Evasão do alvo (opcional)'}
        keyboardType="number-pad"
        maxLength={2}
        value={defense}
        onChangeText={setDefense}
      />
      <AppText variant="small">
        {cpAttackModeLabels[activeMode].hint} CDT {option.weapon.rof} (ataques por Ação)
        {option.weapon.hands === 2 ? ' · duas mãos' : ''}
        {option.halfArmor ? ' · ignora metade da armadura' : ''}
        {option.weapon.magazine ? ` · ${option.weapon.loaded}/${option.weapon.magazine} balas` : ''}
      </AppText>
      {weakness ? (
        <CheckRow
          label={`Ponto fraco (habilidade do Solo): +${weakness} no primeiro dano que você causa na rodada. Desmarca sozinho depois.`}
          checked={firstHit}
          onChange={setFirstHit}
        />
      ) : null}
      <AppText variant="small">
        Conta do ataque: 1d10 + {partsText(plan.parts)} = 1d10 {signed(plan.bonus)}
        {plan.target !== null
          ? `, contra ${plan.target} ${option.weapon.mode === 'ranged' && !defense.trim() ? `(alvo a ${meters} m)` : '(defesa do alvo)'}.`
          : '.'}
      </AppText>
      <Row>
        <Button
          label={`Atacar ${signed(plan.bonus)}${plan.target !== null ? ` contra ${plan.target}` : ''}`}
          disabled={locked || Boolean(plan.blocked)}
          onPress={() => void attack()}
        />
        {option.weapon.magazine && (index !== null || option.weapon.magazine === 1) ? (
          <Button
            label="Recarregar"
            variant="ghost"
            disabled={
              locked ||
              Boolean(situation.stabilizationSpent) ||
              option.weapon.loaded >= option.weapon.magazine
            }
            onPress={() => void reload()}
          />
        ) : null}
      </Row>
      {plan.blocked ? <AppText style={{ color: neon.red }}>{plan.blocked}</AppText> : null}
      {last ? (
        <Box>
          <CheckResult check={last.check} parts={last.parts} />
          {last.mode !== 'supressivo' && last.check.success !== false ? (
            <>
              <Button
                compact
                variant="secondary"
                label={`Rolar dano (${
                  last.mode === 'automatico' ? '2d6 × margem' : last.option.weapon.damage
                })`}
                disabled={locked}
                onPress={() => void damage()}
              />
              {last.damage ? (
                <AppText accessibilityLiveRegion="polite">
                  {last.damage.total} de dano ({last.damage.dice.join(' + ')})
                  {last.damage.halfArmor ? ', metade da armadura' : ''}
                  {last.damage.critical ? '. Lesão crítica: +5 direto e 2d6 na tabela!' : ''}
                </AppText>
              ) : null}
            </>
          ) : null}
        </Box>
      ) : null}
    </NeonCard>
  );
}

function InjuriesCard({ api }: { api: CpMobileApi }) {
  const { sheet, book, canPlay, busy } = api;
  const locked = !canPlay || busy;
  const record = async (found: CpBook['injuries'][number]) => {
    if (!(await api.update((current) => addInjury(current, found)))) return;
    await api.adjust('pv', 'damage', CRITICAL_INJURY_DAMAGE);
    api.notify(
      'warning',
      `${found.name}: −${CRITICAL_INJURY_DAMAGE} PV direto`,
      'Toda lesão crítica tira 5 PV que a armadura não segura. Não marque "Lesão crítica" no dano para não contar duas vezes.',
    );
  };
  const injury = (location: 'body' | 'head') =>
    void api.run(async () => {
      const found = await rollInjury(api.roll, book, location);
      if (found === undefined)
        api.notify(
          'warning',
          'Sem a tabela de lesões',
          'O livro do Cyberpunk RED não está disponível nesta ficha: anote a lesão à mão.',
        );
      else if (found) await record(found);
    });
  return (
    <NeonCard
      title="Lesões críticas"
      description="Dois ou mais 6 no dano causam uma lesão e mais 5 PV de dano direto. Role no corpo para um tiro normal ou na cabeça para um tiro mirado na cabeça. Registre a lesão uma vez."
    >
      <Row>
        <Button
          compact
          variant="secondary"
          label="Rolar no corpo · tiro normal"
          disabled={locked}
          onPress={() => injury('body')}
        />
        <Button
          compact
          variant="secondary"
          label="Rolar na cabeça · tiro mirado"
          disabled={locked}
          onPress={() => injury('head')}
        />
      </Row>
      {book.injuries.length && !locked ? (
        <PickerField
          label="Anotar uma lesão"
          value=""
          options={book.injuries.map((item) => ({
            value: item.key,
            label: item.name,
            description: `${item.data.location === 'head' ? 'Cabeça' : 'Corpo'} ${item.data.roll}`,
          }))}
          onChange={(key) => {
            const found = book.injuries.find((item) => item.key === key);
            if (found) void api.run(() => record(found));
          }}
        />
      ) : null}
      {sheet.injuries.map((item, index) => (
        <Box key={index}>
          <AppText style={{ fontFamily: fonts.sansSemiBold }}>
            {item.name} ({item.location === 'head' ? 'cabeça' : 'corpo'})
          </AppText>
          <AppText variant="muted">{item.text}</AppText>
          {item.treatment ? <AppText variant="small">{item.treatment}</AppText> : null}
          <CheckRow
            label="Reparo rápido"
            checked={item.quickFixed}
            disabled={locked}
            onChange={(quickFixed) =>
              void api.update((current) => ({
                ...current,
                injuries: current.injuries.map((entry, position) =>
                  position === index ? { ...entry, quickFixed } : entry,
                ),
              }))
            }
          />
          <Button
            compact
            variant="ghost"
            label="Curada"
            accessibilityLabel={`${item.name} curada`}
            disabled={locked}
            onPress={() =>
              void api.update((current) => ({
                ...current,
                injuries: current.injuries.filter((_, position) => position !== index),
              }))
            }
          />
        </Box>
      ))}
    </NeonCard>
  );
}
