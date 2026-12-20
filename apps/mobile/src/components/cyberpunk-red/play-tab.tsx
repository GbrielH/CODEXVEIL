import {
  CP_DIFFICULTIES,
  CP_SP_RULE,
  CP_SPEEDWARE_HELP,
  CRITICAL_INJURY_DAMAGE,
  chromeInUse,
  describeCheck,
  skillRollParts,
  toggleChromeUse,
  type CpBook,
  type CpRollPart,
  CP_THERAPY_COST,
  CP_THERAPY_HELP,
  actionPenaltyFor,
  addInjury,
  afterAttack,
  applyDamage,
  applyHealing,
  attackBreakdown,
  attackModes,
  attackOptions,
  cpAttackModeLabels,
  cpWoundLabels,
  deathSave,
  initiativeBreakdown,
  listSkills,
  planAttack,
  quickSkills,
  reloadWeapon,
  restDay,
  rollAttackDamage,
  rollCheck,
  rollInjury,
  rollTherapy,
  signed,
  soloEffect,
  speedwareOf,
  therapyBlock,
  toggleSandevistan,
  woundState,
  type CpAttackMode,
  type CpAttackOption,
  type CpCheck,
  type CpDamageRoll,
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
import { Box, NeonCard, Row, SavedNumberField, Stat, Stepper, neon, type CpMobileApi } from './ui';

/** Ajustes do próximo teste, divididos entre Jogo, Perícias e NET. */
export interface CpSituation {
  dv: number;
  modifier: number;
  luck: number;
  /** Desconta a penalidade atual de ferimento e lesões. */
  penalty: boolean;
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

const woundPenalty = (api: CpMobileApi) => actionPenaltyFor(api.sheet, api.hp, api.derived.maxHp);
export const penaltyOf = (api: CpMobileApi, situation: CpSituation): number =>
  situation.penalty ? woundPenalty(api) : 0;

/** Rola um teste com a situação atual, gasta a Sorte e devolve o resultado. */
export function useCheck({ api, situation, onSituation }: SituationProps) {
  const [last, setLast] = useState<CpCheckEntry | null>(null);
  const luck = Math.min(situation.luck, api.luck?.current ?? 0);
  const penalty = penaltyOf(api, situation);
  const extra = situation.modifier + luck - penalty;
  const test = (label: string, base: number, parts?: CpRollPart[]) =>
    void api.run(async () => {
      const check = await rollCheck(api.roll, {
        label: situation.secret ? `${label} (secreta)` : label,
        bonus: base + extra,
        target: situation.dv || null,
      });
      if (!check) return;
      const entry: CpCheckEntry = {
        check: { ...check, label },
        parts: [
          ...(parts ?? [{ label, value: base }]),
          ...(luck ? [{ label: 'Sorte', value: luck }] : []),
          ...(situation.modifier ? [{ label: 'Modificador', value: situation.modifier }] : []),
          ...(penalty ? [{ label: 'Ferimentos', value: -penalty }] : []),
        ],
        secret: situation.secret,
        at: new Date().toISOString(),
      };
      setLast(entry);
      api.record(entry);
      if (luck) await api.adjust('sorte', 'spend', luck);
      onSituation({ ...situation, luck: 0, secret: false });
    });
  return { last, test, extra };
}

/** Resumo do próximo teste nas abas que rolam; os ajustes ficam na aba Jogo. */
export function SituationSummary({ api, situation }: Omit<SituationProps, 'onSituation'>) {
  const dv = CP_DIFFICULTIES.find((item) => item.dv === situation.dv);
  const penalty = penaltyOf(api, situation);
  const luck = Math.min(situation.luck, api.luck?.current ?? 0);
  return (
    <Box>
      <AppText variant="small">
        Próximo teste: {situation.dv ? `DV ${situation.dv}${dv ? ` (${dv.label})` : ''}` : 'sem DV'}
        {situation.modifier ? ` · modificador ${signed(situation.modifier)}` : ''}
        {luck ? ` · Sorte +${luck}` : ''}
        {penalty ? ` · ferimentos −${penalty}` : ''}. A DV quem diz é o mestre.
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
  const wound = woundPenalty(api);
  return (
    <NeonCard
      title="Próximo teste"
      description="STAT + perícia + 1d10 precisa passar da DV; empate falha. A DV (dificuldade) quem diz é o mestre. A Sorte escolhida é gasta ao rolar."
    >
      {withDv ? (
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
      {wound ? (
        <CheckRow
          label={`Descontar ferimentos (−${wound})`}
          checked={situation.penalty}
          onChange={(penalty) => onSituation({ ...situation, penalty })}
        />
      ) : (
        <AppText variant="small">Sem penalidade: só aparece quando ferido ou com lesão.</AppText>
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
      <SituationCard {...props} />
      <QuickTestsCard {...props} />
      <HistoryCard api={props.api} />
      <VitalsCard api={props.api} />
      <SpeedwareCard api={props.api} />
      <ChromeUseCard api={props.api} />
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
    </>
  );
}

/** As perícias de toda cena e as melhores do personagem, com o total já somado. */
function QuickTestsCard(props: SituationProps) {
  const { api } = props;
  const { last, test, extra } = useCheck(props);
  const skills = quickSkills(listSkills(api.sheet));
  return (
    <NeonCard
      title="Testes rápidos"
      description="Tocar rola na hora: 1d10 + o número ao lado, contra a DV acima. A lista inteira está em Perícias."
    >
      <Row>
        {skills.map((item) => (
          <Button
            key={`${item.key}:${item.specialty}`}
            compact
            variant="secondary"
            label={`${item.label} ${signed(item.total + extra)}`}
            disabled={!api.canPlay || api.busy}
            onPress={() => test(item.label, item.total, skillRollParts(item))}
          />
        ))}
      </Row>
      <Button
        compact
        variant="ghost"
        label="Todas as perícias"
        onPress={() => api.goTo('pericias')}
      />
      {last ? <CheckResult check={last.check} parts={last.parts} secret={last.secret} /> : null}
    </NeonCard>
  );
}

/** Rolagens feitas nesta ficha enquanto o app está aberto, do mais novo para o mais antigo. */
function HistoryCard({ api }: { api: CpMobileApi }) {
  if (!api.checks.length) return null;
  return (
    <NeonCard
      title={`Rolagens desta sessão (${api.checks.length})`}
      description="A conta inteira de cada teste. Fica até você fechar a ficha."
    >
      {api.checks.slice(0, 10).map((entry) => (
        <Box key={entry.at}>
          <CheckResult check={entry.check} parts={entry.parts} secret={entry.secret} />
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
  const full = derived.humanity >= derived.humanityMax;
  const therapy = (kind: 'padrao' | 'extrema') =>
    void api.run(async () => {
      const blocked = therapyBlock(sheet, kind);
      if (blocked) {
        setNote(blocked);
        return;
      }
      const before = sheet.humanity.current;
      const next = await rollTherapy(showHumanity ? api.roll : api.hiddenRoll, sheet, kind);
      if (!next || !(await api.update(() => next))) return;
      const paid = `Pago: ${CP_THERAPY_COST[kind].toLocaleString('pt-BR')}eb. `;
      setNote(
        showHumanity
          ? `${paid}Terapia ${kind === 'extrema' ? 'extrema' : 'padrão'}: Humanidade ${before} → ${next.humanity.current}.`
          : paid +
              (next.humanity.current > before
                ? 'Uma semana de terapia depois, o mundo parece um pouco mais perto. Você se reconhece melhor no espelho.'
                : 'A semana de terapia passou, mas você não sente diferença. O que o metal levou não volta sem tirar implantes.'),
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

function VitalsCard({ api }: { api: CpMobileApi }) {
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
      if (!(await api.update(() => result.sheet))) return;
      if (result.taken > 0) await api.adjust('pv', 'damage', result.taken);
      setReport(
        `Armadura ${result.armor}: ${result.taken} de dano nos PV${
          result.ablated ? `, SP reduzida em ${piercing ? 2 : 1}` : ''
        }.`,
      );
      setCritical(false);
      setFirst(false);
    });
  const heal = () =>
    api.run(async () => {
      const healed = applyHealing(sheet, hp, amount, derived.maxHp);
      if (healed.sheet !== sheet && !(await api.update(() => healed.sheet))) return;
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
      if (!(await api.update(() => rested.sheet))) return;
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
      await api.update(() => result.sheet);
      setReport(
        `Teste de Morte: ${result.total} contra CORPO ${result.target}. ${
          result.success ? 'Continua vivo.' : 'O personagem morre.'
        }`,
      );
    });
  const stabilize = () =>
    api.run(async () => {
      const done = await api.update((current) => ({
        ...current,
        stabilized: true,
        deathPenalty: 0,
      }));
      if (!done) return;
      if (hp < 1) await api.adjust('pv', 'heal', 1);
      setReport(
        hp < 1
          ? 'Estabilizado: fica inconsciente com 1 PV e pode começar a se recuperar.'
          : 'Estabilizado: o descanso volta a recuperar PV.',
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
        <Stat label="Movimento por turno" value={`${derived.moveMeters} m`} />
      </Row>
      <AppText variant="small">
        Iniciativa: 1d10 + {initiativeBreakdown(sheet)}. Gravemente ferido: metade dos PV,
        arredondada para cima. Teste de Morte = CORPO. A Sorte volta cheia a cada sessão.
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
          <Button
            compact
            variant="secondary"
            label="Foi estabilizado"
            disabled={locked}
            onPress={() => void stabilize()}
          />
        </Box>
      ) : state !== 'ileso' && !sheet.stabilized ? (
        <Box>
          <AppText variant="muted">
            Para recuperar PV descansando, alguém precisa estabilizar (DV {wound.dv}).
          </AppText>
          <Button
            compact
            variant="ghost"
            label="Foi estabilizado"
            disabled={locked}
            onPress={() => void stabilize()}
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
  damage: CpDamageRoll | null;
}

function AttackCard({ api, situation, onSituation }: SituationProps) {
  const { sheet, book, canPlay, busy } = api;
  const options = attackOptions(sheet);
  const [chosen, setChosen] = useState(options[0]!.id);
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
    penalty: penaltyOf(api, situation),
  });
  const weakness = soloEffect(sheet, 'weakness');
  const index = option.index;
  const locked = !canPlay || busy;

  const attack = () =>
    api.run(async () => {
      const check = await rollCheck(api.roll, {
        label: plan.label,
        bonus: plan.bonus,
        target: plan.target,
        ignoreFumble: soloEffect(sheet, 'fumble') > 0,
      });
      if (!check) return;
      setLast({ option, mode: activeMode, check, damage: null });
      if (plan.shots && index !== null)
        await api.update((current) => afterAttack(current, option, plan.shots));
      if (luck) await api.adjust('sorte', 'spend', luck);
      onSituation({ ...situation, luck: 0 });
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
      if (index === null) return;
      const result = reloadWeapon(sheet, index);
      if (result.message) api.notify('warning', 'Não recarregou', result.message);
      else await api.update(() => result.sheet);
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
          label: `${item.weapon.name} (${item.weapon.damage})`,
        }))}
        onChange={setChosen}
      />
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
        {index !== null && option.weapon.magazine
          ? ` · ${option.weapon.loaded}/${option.weapon.magazine} balas`
          : ''}
      </AppText>
      {weakness ? (
        <CheckRow
          label={`Ponto fraco (habilidade do Solo): +${weakness} no primeiro dano que você causa na rodada. Desmarca sozinho depois.`}
          checked={firstHit}
          onChange={setFirstHit}
        />
      ) : null}
      <AppText variant="small">
        Conta do ataque: 1d10 +{' '}
        {attackBreakdown(sheet, option.weapon, {
          autofire: activeMode === 'automatico' || activeMode === 'supressivo',
          aimed: activeMode === 'mirado',
          modifier: situation.modifier + luck,
          penalty: penaltyOf(api, situation),
        })}{' '}
        = 1d10 {signed(plan.bonus)}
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
        {index !== null && option.weapon.magazine ? (
          <Button
            label="Recarregar"
            variant="ghost"
            disabled={locked || option.weapon.loaded >= option.weapon.magazine}
            onPress={() => void reload()}
          />
        ) : null}
      </Row>
      {plan.blocked ? <AppText style={{ color: neon.red }}>{plan.blocked}</AppText> : null}
      {last ? (
        <Box>
          <CheckResult check={last.check} />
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
      description="Quando os dados de dano tiram dois 6 ou mais, além do dano vem uma lesão: um efeito que fica (braço quebrado, olho perdido, costela trincada) até ser tratado. Role na tabela do seu livro ou escolha a que o mestre disser."
    >
      <Row>
        <Button
          compact
          variant="secondary"
          label="Rolar no corpo"
          disabled={locked}
          onPress={() => injury('body')}
        />
        <Button
          compact
          variant="secondary"
          label="Rolar na cabeça"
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
