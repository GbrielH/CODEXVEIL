'use client';

import {
  CP_DIFFICULTIES,
  CP_SPEEDWARE_HELP,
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
  describeCheck,
  rollCheck,
  rollInjury,
  skillRollParts,
  rollTherapy,
  signed,
  soloEffect,
  speedwareOf,
  CRITICAL_INJURY_DAMAGE,
  type CpBook,
  chromeInUse,
  toggleChromeUse,
  CP_SP_RULE,
  therapyBlock,
  toggleSandevistan,
  woundState,
  type CpAttackMode,
  type CpAttackOption,
  type CpCheck,
  type CpDamageRoll,
  type CpRollPart,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Brain, Crosshair, Dices, HeartPulse, Minus, Plus, Shield, Skull, Zap } from 'lucide-react';
import { useId, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { CpGlossary } from '@/components/cyberpunk-red/glossary';
import { CheckboxField, SelectField, TextField } from '@/components/ui/field';
import { SavedNumber, Stat, type CpSheetApi } from './api';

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

/** Um teste rolado na ficha, com a conta aberta (para o histórico da sessão). */
export interface CpCheckEntry {
  check: CpCheck;
  parts: CpRollPart[];
  secret: boolean;
  at: string;
}
interface TabProps {
  api: CpSheetApi;
  situation: CpSituation;
  onSituation: (value: CpSituation) => void;
}
export const penaltyOf = (api: CpSheetApi, situation: CpSituation): number =>
  situation.penalty ? actionPenaltyFor(api.sheet, api.hp, api.derived.maxHp) : 0;

/**
 * Rola um teste com a situação atual, gasta a Sorte e devolve o resultado. `parts` abre a conta
 * do bônus (STAT, perícia, bônus); Sorte, modificador e ferimentos entram separados.
 */
export function useCheck({ api, situation, onSituation }: TabProps) {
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
export function SituationSummary({ api, situation }: { api: CpSheetApi; situation: CpSituation }) {
  const dv = CP_DIFFICULTIES.find((item) => item.dv === situation.dv);
  const penalty = penaltyOf(api, situation);
  const luck = Math.min(situation.luck, api.luck?.current ?? 0);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-sunken px-4 py-3 text-sm">
      <p className="min-w-0 flex-1 basis-60 text-fg-secondary">
        Próximo teste:{' '}
        <strong className="text-fg">
          {situation.dv ? `DV ${situation.dv}${dv ? ` (${dv.label})` : ''}` : 'sem DV'}
        </strong>
        {situation.modifier ? ` · modificador ${signed(situation.modifier)}` : ''}
        {luck ? ` · Sorte +${luck}` : ''}
        {penalty ? ` · ferimentos −${penalty}` : ''}. A DV quem diz é o mestre.
      </p>
      <Button size="sm" variant="ghost" onClick={() => api.goTo('jogo')}>
        Ajustar na aba Jogo
      </Button>
    </div>
  );
}
const whole = (value: string, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.trunc(Number(value) || 0)));

export function SituationCard({
  api,
  situation,
  onSituation,
  withDv = true,
}: TabProps & { withDv?: boolean }) {
  const id = useId();
  const luck = api.luck?.current ?? 0;
  const wound = actionPenaltyFor(api.sheet, api.hp, api.derived.maxHp);
  return (
    <Card>
      <CardHeader
        title="Próximo teste"
        description="STAT + perícia + 1d10 precisa passar da DV; empate falha. A DV (dificuldade) quem diz é o mestre. A Sorte escolhida é gasta ao rolar."
      />
      <p className="mb-3 text-xs text-fg-muted">
        <strong className="text-fg-secondary">Modificador:</strong> bônus ou penalidade que o mestre
        der (cobertura, pressa, ajuda). <strong className="text-fg-secondary">Sorte:</strong> pontos
        somados ao teste, gastos ao rolar; enchem a cada sessão.
      </p>
      <div className="grid items-end gap-3 sm:grid-cols-3">
        {withDv ? (
          <SelectField
            id={`${id}-dv`}
            label="DV"
            value={String(situation.dv)}
            onChange={(event) => onSituation({ ...situation, dv: Number(event.target.value) })}
          >
            <option value={0}>Sem DV</option>
            {CP_DIFFICULTIES.map((item) => (
              <option key={item.dv} value={item.dv}>
                {item.dv} · {item.label}
              </option>
            ))}
          </SelectField>
        ) : null}
        <TextField
          id={`${id}-modifier`}
          label="Modificador"
          type="number"
          min={-20}
          max={20}
          value={situation.modifier}
          onChange={(event) =>
            onSituation({ ...situation, modifier: whole(event.target.value, -20, 20) })
          }
        />
        <TextField
          id={`${id}-luck`}
          label={`Sorte (${luck} restantes)`}
          type="number"
          min={0}
          max={luck}
          value={Math.min(situation.luck, luck)}
          onChange={(event) =>
            onSituation({ ...situation, luck: whole(event.target.value, 0, luck) })
          }
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        <CheckboxField
          id={`${id}-penalty`}
          label={
            wound
              ? `Descontar ferimentos (−${wound})`
              : 'Sem penalidade: só aparece quando ferido ou com lesão'
          }
          checked={situation.penalty && wound > 0}
          disabled={!wound}
          onChange={(event) => onSituation({ ...situation, penalty: event.target.checked })}
        />
        <CheckboxField
          id={`${id}-secret`}
          label="Próxima rolagem secreta (só você e o mestre veem no mural)"
          checked={situation.secret}
          onChange={(event) => onSituation({ ...situation, secret: event.target.checked })}
        />
      </div>
    </Card>
  );
}

/** Resultado de um teste com a conta aberta, o crítico e o alvo. */
export function CheckResult({
  check,
  parts,
  secret = false,
}: {
  check: CpCheck;
  parts?: readonly CpRollPart[];
  secret?: boolean;
}) {
  return (
    <div aria-live="polite" className="flex flex-wrap items-center gap-3">
      <span className="tabular text-3xl font-semibold text-fg-accent">{check.total}</span>
      <div className="min-w-0 text-sm">
        <p className="font-medium text-fg">
          {check.label}
          {secret ? <span className="ml-2 text-xs text-fg-muted">(secreta)</span> : null}
        </p>
        <p className="text-fg-muted">
          {parts?.length
            ? describeCheck(check, parts)
            : `d10: ${check.dice.join(check.critical === 'falha' ? ' − ' : ' + ')} · bônus ${signed(check.bonus)}`}
          {check.target !== null ? ` · alvo (DV) ${check.target}` : ''}
        </p>
      </div>
      {check.critical ? (
        <Badge tone={check.critical === 'sucesso' ? 'success' : 'danger'}>
          {check.critical === 'sucesso' ? 'Sucesso crítico' : 'Falha crítica'}
        </Badge>
      ) : null}
      {check.success !== null ? (
        <Badge tone={check.success ? 'success' : 'danger'}>
          {check.success ? 'Passou' : 'Falhou'}
        </Badge>
      ) : null}
    </div>
  );
}

export function PlayTab(props: TabProps) {
  return (
    <div className="flex flex-col gap-6">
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
        title="Termos do combate"
      />
    </div>
  );
}

/** As perícias de toda cena e as melhores do personagem, com o total já somado. */
function QuickTestsCard(props: TabProps) {
  const { api } = props;
  const { last, test, extra } = useCheck(props);
  const skills = quickSkills(listSkills(api.sheet));
  return (
    <Card>
      <CardHeader
        icon={<Dices className="h-5 w-5" aria-hidden="true" />}
        title="Testes rápidos"
        description="Clicar rola na hora: 1d10 + o número ao lado, contra a DV acima. A lista inteira está em Perícias."
        action={
          <Button size="sm" variant="ghost" onClick={() => api.goTo('pericias')}>
            Todas as perícias
          </Button>
        }
      />
      <div className="flex flex-wrap gap-2">
        {skills.map((item) => (
          <Button
            key={`${item.key}:${item.specialty}`}
            size="sm"
            variant="secondary"
            disabled={!api.canPlay || api.busy}
            onClick={() => test(item.label, item.total, skillRollParts(item))}
          >
            {item.label} {signed(item.total + extra)}
          </Button>
        ))}
      </div>
      {last ? (
        <div className="mt-4">
          <CheckResult check={last.check} parts={last.parts} secret={last.secret} />
        </div>
      ) : null}
    </Card>
  );
}

/** Rolagens feitas nesta ficha durante a sessão (fica guardado até fechar a aba do navegador). */
function HistoryCard({ api }: { api: CpSheetApi }) {
  if (!api.checks.length) return null;
  return (
    <Card>
      <CardHeader
        icon={<Dices className="h-5 w-5" aria-hidden="true" />}
        title={`Rolagens desta sessão (${api.checks.length})`}
        description="A conta inteira de cada teste, do mais novo para o mais antigo. Fica até você fechar esta aba do navegador."
      />
      <ol className="flex max-h-80 flex-col gap-2 overflow-y-auto pr-1">
        {api.checks.map((entry) => (
          <li key={entry.at} className="rounded-md border border-line px-3 py-2">
            <CheckResult check={entry.check} parts={entry.parts} secret={entry.secret} />
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Terapia: ação comum de entre sessões. O jogador vê só o efeito, nunca os pontos. */
function TherapyCard({ api }: { api: CpSheetApi }) {
  const { sheet, derived, canPlay, busy, showHumanity } = api;
  const [note, setNote] = useState<string | null>(null);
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
  const full = derived.humanity >= derived.humanityMax;
  return (
    <Card>
      <CardHeader
        icon={<Brain className="h-5 w-5" aria-hidden="true" />}
        title="Terapia"
        description={CP_THERAPY_HELP}
      />
      <div className="flex flex-wrap gap-2">
        {(['padrao', 'extrema'] as const).map((kind) => (
          <Button
            key={kind}
            variant="ghost"
            disabled={!canPlay || busy || full}
            title={therapyBlock(sheet, kind) ?? undefined}
            onClick={() => therapy(kind)}
          >
            Terapia{' '}
            {kind === 'extrema' ? 'extrema (1.000eb, 1 semana)' : 'padrão (500eb, 1 semana)'}
          </Button>
        ))}
      </div>
      <p className="mt-2 text-xs text-fg-muted">
        {!canPlay
          ? 'Só o dono da ficha ou o mestre da campanha marcam a terapia.'
          : full
            ? 'A terapia não tem mais o que devolver agora: você está inteiro, ou o que falta só volta tirando implantes.'
            : `O preço sai do dinheiro da ficha na hora (você tem ${sheet.money.toLocaleString('pt-BR')}eb). Sem dinheiro, a terapia não é marcada.`}
      </p>
      {note ? (
        <Alert tone="info" className="mt-3">
          {note}
        </Alert>
      ) : null}
    </Card>
  );
}

/**
 * Speedware (Kerenzikov ou Sandevistan) no combate. O Kerenzikov está sempre ligado; o Sandevistan
 * liga com uma Ação, dura 1 minuto e recarrega por 1 hora (regras do livro, ver docs/CYBERPUNK_RED.md).
 * O contador de rodadas é só da tela (não vai para a ficha). Usar não custa Humanidade.
 */
function SpeedwareCard({ api }: { api: CpSheetApi }) {
  const { sheet, canPlay, busy } = api;
  const speed = speedwareOf(sheet);
  const [rounds, setRounds] = useState(0);
  if (!speed) return null;
  const sandevistan = speed.key === 'sandevistan';
  const toggle = () =>
    void api.run(async () => {
      if (await api.update(toggleSandevistan)) setRounds(0);
    });
  return (
    <Card>
      <CardHeader
        icon={<Zap className="h-5 w-5" aria-hidden="true" />}
        title={speed.name}
        description={CP_SPEEDWARE_HELP[speed.key]}
        action={
          sandevistan ? (
            <Button
              size="sm"
              variant={speed.active ? 'secondary' : 'primary'}
              disabled={!canPlay || busy}
              onClick={toggle}
            >
              {speed.active ? 'Desligar (acabou o minuto)' : 'Ligar (gasta uma Ação)'}
            </Button>
          ) : (
            <Badge tone="success">Sempre ligado</Badge>
          )
        }
      />
      {sandevistan && speed.active ? (
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="warning">Ligado: +3 na Iniciativa</Badge>
          <span className="tabular text-sm text-fg-secondary">
            Rodada {rounds} de 20 (cerca de 1 minuto)
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setRounds((value) => Math.min(20, value + 1))}
            disabled={rounds >= 20}
          >
            Passou uma rodada
          </Button>
          {rounds >= 20 ? (
            <span className="text-sm text-fg-brand">
              O minuto acabou: desligue e conte 1 hora de recarga.
            </span>
          ) : null}
        </div>
      ) : sandevistan ? (
        <p className="text-sm text-fg-muted">
          Desligado. Depois de usar, ele precisa de 1 hora parado antes de ligar de novo.
        </p>
      ) : null}
    </Card>
  );
}

/** Cromo com uso na cena (além do speedware): mostrar/esconder, disparo único, tempo de uso. */
function ChromeUseCard({ api }: { api: CpSheetApi }) {
  const { sheet, canPlay, busy } = api;
  const pieces = chromeInUse(sheet);
  if (!pieces.length) return null;
  return (
    <Card>
      <CardHeader
        icon={<Zap className="h-5 w-5" aria-hidden="true" />}
        title="Cromo em uso"
        description="Peças instaladas que você usa na cena. O estado fica salvo na ficha para a mesa ver. As peças que só funcionam sozinhas ficam na aba Cromo."
      />
      <ul className="flex flex-col gap-2">
        {pieces.map(({ piece, use }) => (
          <li
            key={piece.id}
            className="flex flex-wrap items-center gap-3 rounded-md border border-line px-3 py-2"
          >
            <div className="min-w-0 flex-1 basis-60">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {piece.name}
                {use.states ? (
                  <Badge tone={piece.active ? 'warning' : 'neutral'}>
                    {piece.active ? use.states.on : use.states.off}
                  </Badge>
                ) : (
                  <Badge tone="info">Gasta uma Ação</Badge>
                )}
              </p>
              <p className="text-xs text-fg-muted">{use.help}</p>
            </div>
            {use.states ? (
              <Button
                size="sm"
                variant={piece.active ? 'ghost' : 'secondary'}
                disabled={!canPlay || busy}
                onClick={() =>
                  void api.run(
                    async () =>
                      void (await api.update((current) => toggleChromeUse(current, piece.id))),
                  )
                }
              >
                {piece.active ? use.states.turnOff : use.states.turnOn}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function VitalsCard({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, derived, hp, canPlay, busy } = api;
  const [amount, setAmount] = useState(0);
  const [location, setLocation] = useState<'body' | 'head'>('body');
  const [armor, setArmor] = useState<'cheia' | 'metade' | 'nenhuma'>('cheia');
  const [piercing, setPiercing] = useState(false);
  const [critical, setCritical] = useState(false);
  const [first, setFirst] = useState(true);
  const [report, setReport] = useState<string | null>(null);
  const state = woundState(hp, derived.maxHp);
  const wound = cpWoundLabels[state];
  const deflection = soloEffect(sheet, 'deflection');
  const luck = api.luck?.current ?? 0;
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
      const sp = rested.sheet.cyberware.filter(
        (piece, index) => piece.sp > (sheet.cyberware[index]?.sp ?? piece.sp),
      ).length;
      if (!(await api.update(() => rested.sheet))) return;
      if (healed) await api.adjust('pv', 'heal', healed);
      setReport(
        `Um dia de descanso: ${healed} PV recuperados${sp ? ` e +1 de SP na blindagem implantada` : ''}.`,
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
  const initiative = () =>
    api.run(async () => {
      const bonus = derived.initiative ? `+${derived.initiative}` : '';
      await api.roll(`1d10${bonus}`, 'Iniciativa');
    });

  return (
    <Card ornate>
      <CardHeader
        icon={<HeartPulse className="h-5 w-5" aria-hidden="true" />}
        title={`${hp} de ${derived.maxHp} PV`}
        description={wound.effect ? `${wound.name}: ${wound.effect}` : wound.name}
        action={
          <Button
            size="sm"
            variant="secondary"
            disabled={!canPlay || busy}
            onClick={() => void initiative()}
          >
            Iniciativa {signed(derived.initiative)}
          </Button>
        }
      />
      <dl className="grid grid-cols-3 gap-2">
        <Stat label="Gravemente ferido abaixo de" value={`${derived.seriousThreshold} PV`} />
        <Stat label="Teste de Morte: tirar menos que" value={derived.deathSave} />
        <Stat label="Movimento por turno" value={`${derived.moveMeters} m`} />
      </dl>
      <p className="mt-2 text-xs text-fg-muted">
        Iniciativa: 1d10 + {initiativeBreakdown(sheet)}. Gravemente ferido: metade dos PV,
        arredondada para cima. Teste de Morte = CORPO. A Sorte volta cheia a cada sessão.
        {derived.sp.head === 0 ? ' Cabeça sem armadura: um tiro na cabeça entra inteiro.' : ''}
      </p>

      <div className="mt-4 grid items-end gap-3 sm:grid-cols-4">
        <TextField
          id={`${id}-amount`}
          label="Dano ou cura"
          type="number"
          min={0}
          max={999}
          value={amount}
          onChange={(event) => setAmount(whole(event.target.value, 0, 999))}
        />
        <SelectField
          id={`${id}-location`}
          label="Local"
          value={location}
          onChange={(event) => setLocation(event.target.value as typeof location)}
        >
          <option value="body">Corpo</option>
          <option value="head">Cabeça (dobra o que passar)</option>
        </SelectField>
        <SelectField
          id={`${id}-armor`}
          label="Armadura"
          value={armor}
          onChange={(event) => setArmor(event.target.value as typeof armor)}
        >
          <option value="cheia">Inteira (o normal)</option>
          <option value="metade">Metade (faca, soco, arte marcial)</option>
          <option value="nenhuma">Nenhuma (o golpe ignora a armadura)</option>
        </SelectField>
        <div className="flex flex-col gap-1">
          <CheckboxField
            id={`${id}-critical`}
            label="Lesão crítica (+5 direto nos PV)"
            checked={critical}
            onChange={(event) => setCritical(event.target.checked)}
          />
          <CheckboxField
            id={`${id}-piercing`}
            label="Munição antiblindagem (gasta 2 de SP)"
            checked={piercing}
            onChange={(event) => setPiercing(event.target.checked)}
          />
          {deflection ? (
            <CheckboxField
              id={`${id}-first`}
              label={`Primeiro dano da rodada (−${deflection})`}
              checked={first}
              onChange={(event) => setFirst(event.target.checked)}
            />
          ) : null}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button disabled={!canPlay || busy || (!amount && !critical)} onClick={() => void damage()}>
          Sofrer dano
        </Button>
        <Button
          variant="secondary"
          disabled={!canPlay || busy || !amount}
          onClick={() => void heal()}
        >
          Curar
        </Button>
        <Button
          variant="ghost"
          disabled={
            !canPlay || busy || ((!sheet.stabilized || hp >= derived.maxHp) && !implantWorn)
          }
          onClick={() => void rest()}
        >
          Descansar um dia
        </Button>
        <Button
          variant="ghost"
          disabled={!canPlay || busy || luck >= derived.stats.luck}
          onClick={() => void api.run(() => api.adjust('sorte', 'heal', derived.stats.luck))}
        >
          Nova sessão: recuperar Sorte
        </Button>
      </div>
      <p className="mt-2 text-xs text-fg-muted">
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
      </p>
      {state === 'mortal' ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-ember-400/45 bg-danger-bg p-3">
          <Skull className="h-5 w-5 text-fg-brand" aria-hidden="true" />
          <p className="min-w-0 flex-1 basis-60 text-sm text-fg">
            1d10 + {sheet.deathPenalty + derived.deathPenaltyBase} precisa ficar abaixo de{' '}
            {derived.deathSave}; 10 natural sempre falha. Estabilizar: DV {wound.dv}.
          </p>
          <Button
            size="sm"
            variant="danger"
            disabled={!canPlay || busy}
            onClick={() => void save()}
          >
            Teste de Morte
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!canPlay || busy}
            onClick={() => void stabilize()}
          >
            Foi estabilizado
          </Button>
        </div>
      ) : state !== 'ileso' && !sheet.stabilized ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-fg-muted">
          <p>Para recuperar PV descansando, alguém precisa estabilizar (DV {wound.dv}).</p>
          <Button
            size="sm"
            variant="ghost"
            disabled={!canPlay || busy}
            onClick={() => void stabilize()}
          >
            Foi estabilizado
          </Button>
        </div>
      ) : null}
      {report ? (
        <Alert tone="info" className="mt-3">
          {report}
        </Alert>
      ) : null}
      {sheet.armor.shield ? (
        <div className="mt-3 flex items-end gap-3">
          <Shield className="mb-3 h-5 w-5 text-fg-muted" aria-hidden="true" />
          <SavedNumber
            id={`${id}-shield`}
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
        </div>
      ) : null}
    </Card>
  );
}

interface LastAttack {
  option: CpAttackOption;
  mode: CpAttackMode;
  check: CpCheck;
  damage: CpDamageRoll | null;
}

function AttackCard({ api, situation, onSituation }: TabProps) {
  const id = useId();
  const { sheet, book, canPlay, busy } = api;
  const options = attackOptions(sheet);
  const [chosen, setChosen] = useState(options[0]!.id);
  const [mode, setMode] = useState<CpAttackMode>('normal');
  const [meters, setMeters] = useState(6);
  const [defense, setDefense] = useState('');
  const [last, setLast] = useState<LastAttack | null>(null);
  const [firstHit, setFirstHit] = useState(true);
  const option = options.find((item) => item.id === chosen) ?? options[0]!;
  const modes = attackModes(option.weapon);
  const activeMode = modes.includes(mode) ? mode : 'normal';
  const luck = Math.min(situation.luck, api.luck?.current ?? 0);
  const plan = planAttack(sheet, book, option, {
    mode: activeMode,
    meters,
    defense: defense.trim() ? Number(defense) : null,
    modifier: situation.modifier + luck,
    penalty: penaltyOf(api, situation),
  });
  const weakness = soloEffect(sheet, 'weakness');
  const index = option.index;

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
      if (result.message) {
        api.notify('warning', 'Não recarregou', result.message);
        return;
      }
      await api.update(() => result.sheet);
    });

  return (
    <Card>
      <CardHeader
        icon={<Crosshair className="h-5 w-5" aria-hidden="true" />}
        title="Ataques"
        description="No tiro, o alvo (DV) vem da distância: quanto mais longe, maior, pela tabela de alcance do livro. Corpo a corpo, o alvo é a Evasão de quem leva o golpe."
      />
      <div className="grid items-end gap-3 sm:grid-cols-4">
        <SelectField
          id={`${id}-weapon`}
          label="Arma"
          value={option.id}
          onChange={(event) => setChosen(event.target.value)}
        >
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.weapon.name} ({item.weapon.damage})
            </option>
          ))}
        </SelectField>
        <SelectField
          id={`${id}-mode`}
          label="Tipo de ataque"
          value={activeMode}
          onChange={(event) => setMode(event.target.value as CpAttackMode)}
        >
          {modes.map((item) => (
            <option key={item} value={item}>
              {cpAttackModeLabels[item].name}
            </option>
          ))}
        </SelectField>
        {option.weapon.mode === 'ranged' ? (
          <TextField
            id={`${id}-meters`}
            label="Distância (m)"
            type="number"
            min={0}
            max={800}
            value={meters}
            onChange={(event) => setMeters(whole(event.target.value, 0, 800))}
          />
        ) : null}
        <TextField
          id={`${id}-defense`}
          label={option.weapon.mode === 'melee' ? 'Defesa do alvo' : 'Evasão do alvo (opcional)'}
          type="number"
          min={0}
          max={60}
          value={defense}
          onChange={(event) => setDefense(event.target.value)}
        />
      </div>
      <p className="mt-2 text-xs text-fg-muted">
        {cpAttackModeLabels[activeMode].hint} CDT {option.weapon.rof} (ataques por Ação)
        {option.weapon.hands === 2 ? ' · duas mãos' : ''}
        {option.halfArmor ? ' · ignora metade da armadura' : ''}
        {index !== null && option.weapon.magazine
          ? ` · ${option.weapon.loaded}/${option.weapon.magazine} balas`
          : ''}
      </p>
      {weakness ? (
        <CheckboxField
          id={`${id}-weakness`}
          className="mt-2"
          label={`Ponto fraco (habilidade do Solo): +${weakness} no primeiro dano que você causa na rodada. Desmarca sozinho depois.`}
          checked={firstHit}
          onChange={(event) => setFirstHit(event.target.checked)}
        />
      ) : null}
      <p className="mt-2 text-xs text-fg-secondary">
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
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button disabled={!canPlay || busy || Boolean(plan.blocked)} onClick={() => void attack()}>
          Atacar {signed(plan.bonus)}
          {plan.target !== null ? ` contra ${plan.target}` : ''}
        </Button>
        {index !== null && option.weapon.magazine ? (
          <Button
            variant="ghost"
            disabled={!canPlay || busy || option.weapon.loaded >= option.weapon.magazine}
            onClick={() => void reload()}
          >
            Recarregar
          </Button>
        ) : null}
        {plan.blocked ? <span className="text-sm text-fg-brand">{plan.blocked}</span> : null}
      </div>
      {last ? (
        <div className="mt-4 flex flex-col gap-3 rounded-md border border-line bg-sunken p-3">
          <CheckResult check={last.check} />
          {last.mode !== 'supressivo' && last.check.success !== false ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                variant="secondary"
                disabled={!canPlay || busy}
                onClick={() => void damage()}
              >
                Rolar dano (
                {last.mode === 'automatico' ? '2d6 × margem' : last.option.weapon.damage})
              </Button>
              {last.damage ? (
                <span className="text-sm text-fg" aria-live="polite">
                  <strong className="tabular text-xl text-fg-accent">{last.damage.total}</strong> de
                  dano ({last.damage.dice.join(' + ')})
                  {last.damage.halfArmor ? ', metade da armadura' : ''}
                  {last.damage.critical ? '. Lesão crítica: +5 direto e 2d6 na tabela!' : ''}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

function InjuriesCard({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, book, canPlay, busy } = api;
  const [key, setKey] = useState('');
  // Lesão anotada aqui (fora do dano da aba Jogo) também tira os 5 PV diretos do livro.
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
    <Card>
      <CardHeader
        title="Lesões críticas"
        description="Quando os dados de dano tiram dois 6 ou mais, além do dano vem uma lesão: um efeito que fica (braço quebrado, olho perdido, costela trincada) até ser tratado. Role na tabela do seu livro ou escolha a que o mestre disser. Anotar uma lesão aqui já tira os 5 PV diretos dela."
      />
      <div className="flex flex-wrap items-end gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={!canPlay || busy}
          onClick={() => injury('body')}
        >
          Rolar no corpo
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={!canPlay || busy}
          onClick={() => injury('head')}
        >
          Rolar na cabeça
        </Button>
        {book.injuries.length ? (
          <>
            <SelectField
              id={`${id}-pick`}
              label="Escolher"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              fieldClassName="min-w-60"
            >
              <option value="">Lesão…</option>
              {book.injuries.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.data.location === 'head' ? 'Cabeça' : 'Corpo'} {item.data.roll}: {item.name}
                </option>
              ))}
            </SelectField>
            <Button
              size="sm"
              variant="ghost"
              disabled={!canPlay || busy || !key}
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                const found = book.injuries.find((item) => item.key === key);
                if (found) void api.run(() => record(found));
                setKey('');
              }}
            >
              Anotar
            </Button>
          </>
        ) : null}
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {sheet.injuries.map((item, index) => (
          <li key={index} className="rounded-md border border-line p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-fg">
                {item.name} ({item.location === 'head' ? 'cabeça' : 'corpo'})
              </span>
              <span className="flex items-center gap-2">
                <CheckboxField
                  id={`${id}-fix-${index}`}
                  label="Reparo rápido"
                  checked={item.quickFixed}
                  disabled={!canPlay || busy}
                  onChange={(event) => {
                    const quickFixed = event.target.checked;
                    void api.update((current) => ({
                      ...current,
                      injuries: current.injuries.map((entry, position) =>
                        position === index ? { ...entry, quickFixed } : entry,
                      ),
                    }));
                  }}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!canPlay || busy}
                  icon={<Minus className="h-4 w-4" aria-hidden="true" />}
                  onClick={() =>
                    void api.update((current) => ({
                      ...current,
                      injuries: current.injuries.filter((_, position) => position !== index),
                    }))
                  }
                >
                  Curada
                </Button>
              </span>
            </div>
            <p className="mt-1 text-fg-secondary">{item.text}</p>
            {item.treatment ? <p className="mt-1 text-fg-muted">{item.treatment}</p> : null}
          </li>
        ))}
      </ul>
    </Card>
  );
}
