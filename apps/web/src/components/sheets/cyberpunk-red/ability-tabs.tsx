'use client';

import {
  CP_BODY_REGIONS,
  CP_CHROME_TERMS,
  CP_NET_ACTIONS,
  CP_THERAPY_HELP,
  CP_SKILL_GROUPS,
  chromeRegion,
  chromeState,
  cpCyberwareGroupHelp,
  cpSkillGroupLabels,
  cpStatLabels,
  cyberwareIssues,
  deckSlotsUsed,
  findCpSkill,
  humanityGmLine,
  humanitySign,
  interfaceBonus,
  listSkills,
  removeCyberware,
  rollCheck,
  rollTherapy,
  roleRank,
  signed,
  type CpBodyRegion,
  type CpCheck,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Cpu, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { CheckboxField } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/use-confirm';
import { cx } from '@/lib/cx';
import { SavedNumber, SavedText, Stat, type CpSheetApi } from './api';
import { BodyMap } from './body-map';
import { CheckResult, SituationCard, penaltyOf, type CpSituation } from './play-tab';

interface TabProps {
  api: CpSheetApi;
  situation: CpSituation;
  onSituation: (value: CpSituation) => void;
}

/** Rola um teste com a situação atual, gasta a Sorte e devolve o resultado. */
function useCheck({ api, situation, onSituation }: TabProps) {
  const [last, setLast] = useState<CpCheck | null>(null);
  const luck = Math.min(situation.luck, api.luck?.current ?? 0);
  const extra = situation.modifier + luck - penaltyOf(api, situation);
  const test = (label: string, base: number) =>
    void api.run(async () => {
      const check = await rollCheck(api.roll, {
        label,
        bonus: base + extra,
        target: situation.dv || null,
      });
      if (!check) return;
      setLast(check);
      if (luck) await api.adjust('sorte', 'spend', luck);
      onSituation({ ...situation, luck: 0 });
    });
  return { last, test, extra };
}

export function SkillsTab(props: TabProps) {
  const { api } = props;
  const { last, test, extra } = useCheck(props);
  const [learnedOnly, setLearnedOnly] = useState(false);
  const id = useId();
  const skills = listSkills(api.sheet).filter((item) => !learnedOnly || item.level > 0);
  return (
    <div className="flex flex-col gap-6">
      <SituationCard {...props} />
      {last ? (
        <Card ornate>
          <CheckResult check={last} />
        </Card>
      ) : null}
      <Card>
        <CardHeader
          title="Perícias"
          description="Clicar numa perícia rola o dado na hora, com a DV e o modificador acima. Sem treino, o teste usa só o STAT."
          action={
            <CheckboxField
              id={`${id}-learned`}
              label="Só as treinadas"
              checked={learnedOnly}
              onChange={(event) => setLearnedOnly(event.target.checked)}
            />
          }
        />
        <div className="grid gap-5 lg:grid-cols-2">
          {CP_SKILL_GROUPS.map((group) => {
            const items = skills.filter((item) => findCpSkill(item.key)?.group === group);
            if (!items.length) return null;
            return (
              <section key={group}>
                <h3 className="eyebrow mb-2">{cpSkillGroupLabels[group]}</h3>
                <ul className="flex flex-col gap-1">
                  {items.map((item) => (
                    <li key={`${item.key}:${item.specialty}`}>
                      <button
                        type="button"
                        disabled={!api.canPlay || api.busy}
                        onClick={() => test(item.label, item.total)}
                        title={item.bonuses
                          .map((bonus) => `${bonus.source} ${signed(bonus.value)}`)
                          .join(', ')}
                        className="flex w-full items-center justify-between gap-3 rounded-md border border-line px-3 py-2 text-left text-sm transition-colors hover:border-line-strong hover:bg-hover disabled:opacity-60"
                      >
                        <span className="text-fg">{item.label}</span>
                        <span className="tabular shrink-0 text-fg-muted">
                          {cpStatLabels[item.stat].name} {api.derived.stats[item.stat]} + nível{' '}
                          {item.level}
                          {item.bonuses.length ? ' + bônus' : ''}{' '}
                          <strong className="text-fg-accent">{signed(item.total + extra)}</strong>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

export function ChromeTab({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, derived, canPlay, busy, showHumanity } = api;
  const [amount, setAmount] = useState(1);
  const [region, setRegion] = useState<CpBodyRegion | null>(null);
  const [therapyNote, setTherapyNote] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const issues = cyberwareIssues(sheet);
  const sign = humanitySign(sheet);
  const counts = Object.fromEntries(
    CP_BODY_REGIONS.map((item) => [
      item.id,
      sheet.cyberware.filter((piece) => chromeRegion(sheet, piece) === item.id).length,
    ]),
  ) as Record<CpBodyRegion, number>;
  const shown = region ?? CP_BODY_REGIONS.find((item) => counts[item.id])?.id ?? null;
  const regionInfo = CP_BODY_REGIONS.find((item) => item.id === shown);
  const pieces = shown
    ? sheet.cyberware.filter((piece) => chromeRegion(sheet, piece) === shown)
    : [];
  const setHumanity = (value: number) =>
    void api.update((current) => ({
      ...current,
      humanity: { ...current.humanity, current: value },
    }));
  const therapy = (kind: 'padrao' | 'extrema') =>
    void api.run(async () => {
      const before = sheet.humanity.current;
      const next = await rollTherapy(showHumanity ? api.roll : api.hiddenRoll, sheet, kind);
      if (!next || !(await api.update(() => next))) return;
      setTherapyNote(
        showHumanity
          ? `Terapia ${kind === 'extrema' ? 'extrema' : 'padrão'}: Humanidade ${before} → ${next.humanity.current}.`
          : next.humanity.current > before
            ? 'Uma semana de terapia depois, o mundo parece um pouco mais perto. Você se reconhece melhor no espelho.'
            : 'A semana de terapia passou, mas você não sente diferença. O que o metal levou não volta sem tirar implantes.',
      );
    });

  return (
    <div className="flex flex-col gap-6">
      {confirmDialog}
      <Card ornate>
        <CardHeader
          icon={<Cpu className="h-5 w-5" aria-hidden="true" />}
          title={showHumanity ? humanityGmLine(sheet) : 'Como você se sente'}
          description={
            showHumanity
              ? 'Vista do mestre: o jogador vê só a frase abaixo, nunca os números.'
              : CP_CHROME_TERMS
          }
        />
        <p className={cx('text-sm', sign.tone === 'calm' ? 'text-fg-secondary' : 'text-fg-brand')}>
          {sign.text}
        </p>
        {showHumanity ? (
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <SavedNumber
              id={`${id}-amount`}
              label="Quantidade"
              value={amount}
              min={1}
              max={100}
              disabled={!canPlay}
              onSave={setAmount}
              className="w-28"
            />
            <Button
              variant="secondary"
              disabled={!canPlay || busy}
              onClick={() => setHumanity(Math.max(-200, derived.humanity - amount))}
            >
              Perder
            </Button>
            <Button
              variant="ghost"
              disabled={!canPlay || busy || derived.humanity >= derived.humanityMax}
              onClick={() => setHumanity(Math.min(derived.humanityMax, derived.humanity + amount))}
            >
              Recuperar
            </Button>
            <p className="basis-full text-xs text-fg-muted">
              Perder: quando a cena pedir (trauma, ver algo horrível, drogas, implante novo fora da
              loja). Recuperar: correções do mestre. EMP atual {derived.stats.emp} de{' '}
              {sheet.stats.emp}.
            </p>
          </div>
        ) : null}
        <div className="mt-4 flex flex-col gap-2">
          <p className="text-sm text-fg-secondary">{CP_THERAPY_HELP}</p>
          <div className="flex flex-wrap gap-2">
            {(['padrao', 'extrema'] as const).map((kind) => (
              <Button
                key={kind}
                variant="ghost"
                disabled={!canPlay || busy || derived.humanity >= derived.humanityMax}
                onClick={() => therapy(kind)}
              >
                Terapia{' '}
                {kind === 'extrema' ? 'extrema (1.000eb, 1 semana)' : 'padrão (500eb, 1 semana)'}
              </Button>
            ))}
          </div>
          {!canPlay ? (
            <p className="text-xs text-fg-muted">
              Só o dono da ficha ou o mestre da campanha marcam a terapia.
            </p>
          ) : derived.humanity >= derived.humanityMax ? (
            <p className="text-xs text-fg-muted">A terapia não tem mais o que devolver agora.</p>
          ) : null}
          {therapyNote ? <Alert tone="info">{therapyNote}</Alert> : null}
        </div>
      </Card>
      {issues.length ? (
        <Alert tone="warning" title="Instalação incompleta">
          <ul className="list-disc pl-4">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
      <Card>
        <CardHeader
          title="Seu cromo"
          description="Toque numa região do corpo para ver o que está instalado ali. Compre e instale na aba Equipamento."
        />
        <div className="grid gap-6 md:grid-cols-[18rem_1fr]">
          <BodyMap counts={counts} selected={shown} onSelect={setRegion} />
          <section aria-live="polite">
            {regionInfo ? (
              <>
                <h3 className="text-base">{regionInfo.label}</h3>
                <p className="text-xs text-fg-muted">{regionInfo.hint}</p>
              </>
            ) : (
              <p className="text-sm text-fg-muted">
                Nenhum implante ainda. Seu corpo ainda é todo seu.
              </p>
            )}
            {regionInfo && !pieces.length ? (
              <p className="mt-3 text-sm text-fg-muted">Nada instalado aqui.</p>
            ) : null}
            <ul className="mt-3 flex flex-col gap-2">
              {pieces.map((piece) => (
                <li key={piece.id} className="rounded-md border border-line p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-fg">{piece.name}</span>
                    {piece.skill ? (
                      <Badge tone="info">{findCpSkill(piece.skill)?.label}</Badge>
                    ) : null}
                    {showHumanity && piece.humanityLost ? (
                      <Badge tone="danger">Humanidade −{piece.humanityLost}</Badge>
                    ) : null}
                    <span className="ml-auto flex items-center gap-1">
                      {piece.key === 'sandevistan' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!canPlay || busy}
                          onClick={() =>
                            void api.update((current) => ({
                              ...current,
                              cyberware: current.cyberware.map((item) =>
                                item.id === piece.id ? { ...item, active: !item.active } : item,
                              ),
                            }))
                          }
                        >
                          {piece.active ? 'Desligar' : 'Ativar (+3 Iniciativa)'}
                        </Button>
                      ) : null}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9"
                        aria-label={`Remover ${piece.name}`}
                        disabled={!canPlay || busy}
                        onClick={() =>
                          void confirm({
                            title: `Remover ${piece.name}?`,
                            description:
                              'O que estiver instalado nele sai junto. O que o cromo levou da sua mente não volta sozinho: só com terapia.',
                            confirmLabel: 'Remover',
                            tone: 'danger',
                          }).then((ok) => {
                            if (ok)
                              void api.update((current) => removeCyberware(current, piece.id));
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </span>
                  </div>
                  {chromeState(sheet, piece) ? (
                    <p className="mt-1 text-xs text-fg-muted">{chromeState(sheet, piece)}</p>
                  ) : null}
                  <p className="mt-1 whitespace-pre-wrap text-fg-secondary">
                    {piece.text || cpCyberwareGroupHelp[piece.group]}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </Card>
    </div>
  );
}

export function NetTab(props: TabProps) {
  const id = useId();
  const { api } = props;
  const { sheet, derived, canPlay, busy } = api;
  const { last, test, extra } = useCheck(props);
  const net = sheet.netrunning;
  const setNet = (values: Partial<typeof net>) =>
    void api.update((current) => ({
      ...current,
      netrunning: { ...current.netrunning, ...values },
    }));
  const setProgram = (index: number, values: Partial<(typeof net.programs)[number]>) =>
    setNet({
      programs: net.programs.map((item, position) =>
        position === index ? { ...item, ...values } : item,
      ),
    });
  const used = deckSlotsUsed(sheet);
  return (
    <div className="flex flex-col gap-6">
      <SituationCard {...props} />
      <Card ornate>
        <CardHeader
          title="Interface"
          description="Interface + 1d10 contra a DV da arquitetura ou a defesa do programa."
        />
        <dl className="grid grid-cols-3 gap-2">
          <Stat label="Interface" value={roleRank(sheet, 'netrunner')} />
          <Stat label="Ações NET por turno" value={derived.netActions} />
          <Stat label="Slots do deck" value={`${used}/${net.deckSlots}`} />
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          {CP_NET_ACTIONS.map((action) => (
            <Button
              key={action}
              size="sm"
              variant="secondary"
              disabled={!canPlay || busy || !derived.netActions}
              onClick={() => test(`NET: ${action}`, interfaceBonus(sheet, action))}
            >
              {action} {signed(interfaceBonus(sheet, action) + extra)}
            </Button>
          ))}
        </div>
        {last ? (
          <div className="mt-4">
            <CheckResult check={last} />
          </div>
        ) : null}
        {used > net.deckSlots ? (
          <Alert tone="warning" className="mt-3">
            Os programas passam dos slots do deck.
          </Alert>
        ) : null}
      </Card>
      <Card>
        <CardHeader title="Cyberdeck" description="Programas comprados entram aqui sozinhos." />
        <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
          <SavedText
            id={`${id}-deck`}
            label="Deck"
            value={net.deckName}
            max={120}
            disabled={!canPlay}
            onSave={(deckName) => setNet({ deckName })}
          />
          <SavedNumber
            id={`${id}-slots`}
            label="Slots"
            value={net.deckSlots}
            max={20}
            disabled={!canPlay}
            onSave={(deckSlots) => setNet({ deckSlots })}
          />
        </div>
        <ul className="mt-4 flex flex-col gap-2">
          {net.programs.map((program, index) => (
            <li key={index} className="rounded-md border border-line p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-fg">{program.name}</span>
                <Badge>{program.class || 'Programa'}</Badge>
                <span className="tabular text-fg-muted">
                  ATK {program.atk} · DEF {program.def} · REZ {program.rez}/{program.maxRez}
                </span>
                <span className="ml-auto flex items-center gap-1">
                  <Button
                    size="sm"
                    variant={program.active ? 'primary' : 'secondary'}
                    disabled={!canPlay || busy}
                    aria-pressed={program.active}
                    onClick={() => setProgram(index, { active: !program.active })}
                  >
                    {program.active ? 'Ativado' : 'Ativar'}
                  </Button>
                  {program.atk > 0 ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!canPlay || busy || !program.active}
                      onClick={() =>
                        test(
                          `Programa: ${program.name}`,
                          roleRank(sheet, 'netrunner') + program.atk,
                        )
                      }
                    >
                      Atacar
                    </Button>
                  ) : null}
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9"
                    aria-label={`Remover ${program.name}`}
                    disabled={!canPlay || busy}
                    onClick={() =>
                      setNet({ programs: net.programs.filter((_, position) => position !== index) })
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </span>
              </div>
              {program.maxRez ? (
                <SavedNumber
                  id={`${id}-rez-${index}`}
                  label="REZ atual"
                  value={program.rez}
                  max={program.maxRez}
                  disabled={!canPlay}
                  onSave={(rez) =>
                    setProgram(index, { rez, active: rez > 0 ? program.active : false })
                  }
                  className="mt-2 w-32"
                />
              ) : null}
              {program.text ? <p className="mt-1 text-fg-secondary">{program.text}</p> : null}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
