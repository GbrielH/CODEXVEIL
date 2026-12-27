'use client';

import {
  CP_NET_ACTIONS,
  CP_SKILL_GROUPS,
  cpSkillGroupLabels,
  cpSkillHelp,
  cpStatLabels,
  deckSlotsUsed,
  findCpSkill,
  interfaceBonus,
  listSkills,
  roleRank,
  signed,
  skillRollParts,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { CheckboxField, TextField } from '@/components/ui/field';
import { SavedNumber, SavedText, Stat, type CpSheetApi } from './api';
import { CheckResult, SituationSummary, useCheck, type CpSituation } from './play-tab';

interface TabProps {
  api: CpSheetApi;
  situation: CpSituation;
  onSituation: (value: CpSituation) => void;
}

export function SkillsTab(props: TabProps) {
  const { api } = props;
  const { last, test, extraFor } = useCheck(props);
  const [learnedOnly, setLearnedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const id = useId();
  const query = search
    .trim()
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
  const plain = (text: string) =>
    text
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '');
  const skills = listSkills(api.sheet).filter(
    (item) =>
      (!learnedOnly || item.level > 0) &&
      (!query ||
        plain(item.label).includes(query) ||
        plain(cpSkillHelp[item.key] ?? '').includes(query)),
  );
  return (
    <div className="flex flex-col gap-6">
      <SituationSummary api={api} situation={props.situation} />
      {last ? (
        <Card ornate>
          <CheckResult check={last.check} parts={last.parts} secret={last.secret} />
        </Card>
      ) : null}
      <Card>
        <CardHeader
          title="Perícias"
          description="Clicar numa perícia rola o dado na hora (1d10 + o total), contra a DV acima. Sem treino, o teste usa só o STAT. Para subir uma perícia, use a aba Evolução."
          action={
            <Button size="sm" variant="ghost" onClick={() => api.goTo('evolucao')}>
              Melhorar perícias
            </Button>
          }
        />
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <TextField
            id={`${id}-search`}
            label="Buscar perícia"
            type="search"
            placeholder="Ex.: furtividade, carro, convencer"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            fieldClassName="min-w-60 flex-1"
          />
          <CheckboxField
            id={`${id}-learned`}
            label="Só as treinadas"
            checked={learnedOnly}
            onChange={(event) => setLearnedOnly(event.target.checked)}
          />
        </div>
        {!skills.length ? (
          <p className="text-sm text-fg-muted">Nenhuma perícia com esse nome.</p>
        ) : null}
        {/* Colunas de jornal: cada grupo segue logo abaixo do anterior, sem o vão da grade. */}
        <div className="gap-5 lg:columns-2">
          {CP_SKILL_GROUPS.map((group) => {
            const items = skills.filter((item) => findCpSkill(item.key)?.group === group);
            if (!items.length) return null;
            return (
              <section key={group} className="mb-5 break-inside-avoid">
                <h3 className="eyebrow mb-2">{cpSkillGroupLabels[group]}</h3>
                <ul className="flex flex-col gap-1">
                  {items.map((item) => (
                    <li key={`${item.key}:${item.specialty}`}>
                      <button
                        type="button"
                        disabled={!api.canPlay || api.busy}
                        onClick={() => test(item.label, item.total, skillRollParts(item), item.key)}
                        title={item.bonuses
                          .map((bonus) => `${bonus.source} ${signed(bonus.value)}`)
                          .join(', ')}
                        className="flex w-full items-center justify-between gap-3 rounded-md border border-line px-3 py-2 text-left text-sm transition-colors hover:border-line-strong hover:bg-hover disabled:opacity-60"
                      >
                        <span className="min-w-0">
                          <span className="text-fg">{item.label}</span>
                          {cpSkillHelp[item.key] ? (
                            <span className="block truncate text-xs text-fg-muted">
                              {cpSkillHelp[item.key]}
                            </span>
                          ) : null}
                        </span>
                        <span className="tabular shrink-0 text-fg-muted">
                          {cpStatLabels[item.stat].name} {api.derived.stats[item.stat]} + perícia{' '}
                          {item.level}
                          {item.bonuses.length ? ' + bônus' : ''}{' '}
                          <strong className="text-fg-accent">
                            {signed(item.total + extraFor(item.key))}
                          </strong>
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

export function NetTab(props: TabProps) {
  const id = useId();
  const { api } = props;
  const { sheet, derived, canPlay, busy } = api;
  const { last, test, extraFor } = useCheck(props);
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
      <SituationSummary api={api} situation={props.situation} />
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
              {action} {signed(interfaceBonus(sheet, action) + extraFor())}
            </Button>
          ))}
        </div>
        {last ? (
          <div className="mt-4">
            <CheckResult check={last.check} parts={last.parts} secret={last.secret} />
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_10rem]">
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
