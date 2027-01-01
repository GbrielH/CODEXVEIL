'use client';

import {
  CP_NET_ACTIONS,
  CP_PROGRAM_DOWN,
  CP_PROGRAM_TERMS,
  CP_SKILL_GROUPS,
  cpNetActionHelp,
  cpSkillGroupLabels,
  cpSkillHelp,
  cpStatLabels,
  currentDeck,
  deckLoad,
  deckOverflow,
  findCpSkill,
  interfaceBonus,
  interfaceEvolution,
  listSkills,
  ownedDecks,
  programInfo,
  signed,
  skillRollParts,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { CheckboxField, SelectField, TextField } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/use-confirm';
import { SavedNumber, Stat, type CpSheetApi } from './api';
import { CheckResult, SituationSummary, useCheck, type CpSituation } from './play-tab';

interface TabProps {
  api: CpSheetApi;
  situation: CpSituation;
  onSituation: (value: CpSituation) => void;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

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

export function NetTab(props: TabProps & { selectDeck: (key: string) => void }) {
  const id = useId();
  const { api } = props;
  const { sheet, derived, canPlay, busy } = api;
  const { last, test, extraFor } = useCheck(props);
  const [confirm, dialog] = useConfirm();
  const locked = !canPlay || busy;
  const net = sheet.netrunning;
  const setPrograms = (change: (programs: typeof net.programs) => typeof net.programs) =>
    void api.update((current) => ({
      ...current,
      netrunning: { ...current.netrunning, programs: change(current.netrunning.programs) },
    }));
  const setProgram = (index: number, values: Partial<(typeof net.programs)[number]>) =>
    setPrograms((programs) =>
      programs.map((item, position) => (position === index ? { ...item, ...values } : item)),
    );
  const remove = async (index: number, name: string) => {
    const ok = await confirm({
      title: `Remover ${name}?`,
      description: 'O programa sai da ficha e libera o slot. Para ter outro, é preciso comprar.',
      confirmLabel: 'Remover',
    });
    if (ok) setPrograms((programs) => programs.filter((_, position) => position !== index));
  };
  const { used, installed } = deckLoad(sheet);
  const deck = currentDeck(sheet);
  const decks = ownedDecks(sheet);
  const overflow = deckOverflow(sheet);
  const evolution = interfaceEvolution(sheet);
  const rank = evolution.rank;
  return (
    <div className="flex flex-col gap-6">
      {dialog}
      <SituationSummary api={api} situation={props.situation} />
      <Card ornate>
        <CardHeader
          title="Interface"
          description="Interface é a sua habilidade de invadir sistemas. Cada botão rola Interface + 1d10."
        />
        <dl className="grid grid-cols-3 gap-2">
          <Stat label="Interface" value={rank} />
          <Stat label="Ações NET por turno" value={derived.netActions} />
          <Stat label="Slots do deck" value={`${used} de ${net.deckSlots}`} />
        </dl>
        <p className="mt-3 text-sm text-fg-secondary">
          Ação NET é o que você gasta para agir dentro da rede. No turno, use todas elas ou 1 Ação
          comum.
        </p>
        {!rank ? (
          <Alert tone="info" className="mt-3">
            Só quem tem o papel Netrunner usa a Interface.
          </Alert>
        ) : null}
        {last ? (
          <div className="mt-4">
            <CheckResult check={last.check} parts={last.parts} secret={last.secret} />
          </div>
        ) : null}
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {CP_NET_ACTIONS.map((action) => {
            const help = cpNetActionHelp[action];
            return (
              <li
                key={action}
                className="flex flex-col gap-2 rounded-md border border-line p-3 text-sm"
              >
                <Button
                  size="sm"
                  variant="secondary"
                  className="self-start"
                  disabled={locked || !derived.netActions}
                  aria-describedby={`${id}-${action}`}
                  onClick={() => test(`NET: ${action}`, interfaceBonus(sheet, action))}
                >
                  {action} {signed(interfaceBonus(sheet, action) + extraFor())}
                </Button>
                <div id={`${id}-${action}`}>
                  <p className="text-fg-secondary">
                    <span className="text-fg">{capital(help.term)}.</span> {help.text}
                  </p>
                  <p className="mt-1 text-xs text-fg-muted">{help.cost}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card>
        <CardHeader
          title="Como a Interface evolui"
          description={evolution.next}
          action={
            <Button size="sm" variant="ghost" onClick={() => api.goTo('evolucao')}>
              Subir de posto
            </Button>
          }
        />
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {evolution.steps.map((step) => (
            <div
              key={step.ranks}
              aria-current={step.current ? 'true' : undefined}
              className={`rounded-md border p-2 text-center ${step.current ? 'border-line-strong bg-hover' : 'border-line bg-sunken'}`}
            >
              <dt className="text-xs text-fg-muted">
                Posto {step.ranks}
                {step.current ? ' (você)' : ''}
              </dt>
              <dd className="tabular text-fg">{step.actions} Ações NET</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-3 list-disc pl-5 text-sm text-fg-secondary">
          {evolution.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader
          title="Cyberdeck"
          description="O computador que roda os seus programas. Os slots dizem quantos cabem e vêm do modelo do deck."
          action={
            <Button size="sm" variant="ghost" onClick={() => api.goTo('equipamento')}>
              Comprar deck ou programa
            </Button>
          }
        />
        {deck ? (
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_10rem]">
            <SelectField
              id={`${id}-deck`}
              label="Deck em uso"
              value={deck.key}
              disabled={locked || decks.length < 2}
              hint={
                decks.length < 2
                  ? 'É o único que você tem. Outro deck comprado no Mercado noturno aparece aqui.'
                  : 'Os programas entram na ordem da lista. Os que não couberem ficam em reserva.'
              }
              onChange={(event) => props.selectDeck(event.currentTarget.value)}
            >
              {decks.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.name}: {item.slots} slots
                </option>
              ))}
            </SelectField>
            <dl>
              <Stat label="Slots usados" value={`${used} de ${deck.slots}`} />
            </dl>
          </div>
        ) : decks.length ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-fg-secondary">Nenhum deck em uso.</p>
            {decks.map((item) => (
              <Button
                key={item.key}
                size="sm"
                variant="secondary"
                disabled={locked}
                onClick={() => props.selectDeck(item.key)}
              >
                Usar {item.name} ({item.slots} slots)
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-fg-secondary">
            Você ainda não tem um cyberdeck. Compre um na aba Equipamento, no Mercado noturno.
          </p>
        )}
        {overflow ? (
          <Alert tone="warning" className="mt-3">
            {overflow}
          </Alert>
        ) : null}
        <h3 className="eyebrow mt-5 mb-2">Programas</h3>
        <ul className="list-disc pl-5 text-sm text-fg-secondary">
          {CP_PROGRAM_TERMS.map((term) => (
            <li key={term}>{term}</li>
          ))}
        </ul>
        {net.programs.length ? null : (
          <p className="mt-3 text-sm text-fg-muted">
            Nenhum programa. Os comprados no Mercado noturno entram aqui sozinhos.
          </p>
        )}
        <ul className="mt-4 flex flex-col gap-2">
          {net.programs.map((program, index) => {
            const info = programInfo(program);
            const attack = info.kind === 'ataque';
            const down = program.maxRez > 0 && program.rez <= 0;
            const same = net.programs.filter((item) => item.key === program.key);
            const copy =
              program.key && same.length > 1
                ? net.programs.slice(0, index + 1).filter((item) => item.key === program.key).length
                : 0;
            if (!installed[index]) {
              return (
                <li key={index} className="rounded-md border border-line p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{program.name}</span>
                    <Badge>Em reserva</Badge>
                    {copy ? (
                      <Badge>
                        Cópia {copy} de {same.length}
                      </Badge>
                    ) : null}
                    <span>
                      {program.slots} {program.slots === 1 ? 'slot' : 'slots'}
                    </span>
                  </div>
                  <p className="mt-2 text-fg-muted">
                    Continua na ficha. Volta a funcionar quando houver espaço no deck.
                  </p>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={locked}
                    aria-label={`Remover ${program.name} da ficha`}
                    onClick={() => void remove(index, program.name)}
                  >
                    Remover da ficha
                  </Button>
                </li>
              );
            }
            const roll = () => {
              // Programa de ataque desliga sozinho depois de usado.
              if (attack && program.active) setProgram(index, { active: false });
              test(`Programa: ${program.name}`, rank + program.atk);
            };
            return (
              <li key={index} className="rounded-md border border-line p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-fg">{program.name}</span>
                  <Badge>{info.label}</Badge>
                  {copy ? (
                    <Badge tone="info">
                      Cópia {copy} de {same.length}
                    </Badge>
                  ) : null}
                  {attack ? null : (
                    <Badge tone={program.active && !down ? 'success' : 'neutral'}>
                      {program.active && !down ? 'Ligado' : 'Desligado'}
                    </Badge>
                  )}
                  <span className="tabular text-fg-muted">
                    ATK {program.atk} · DEF {program.def}
                    {program.maxRez ? ` · REZ ${program.rez} de ${program.maxRez}` : ''} ·{' '}
                    {program.slots} {program.slots === 1 ? 'slot' : 'slots'}
                  </span>
                </div>
                {info.text ? <p className="mt-2 text-fg-secondary">{info.text}</p> : null}
                <p className="mt-1 text-xs text-fg-muted">
                  {down ? CP_PROGRAM_DOWN : info.activate}
                </p>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  {program.maxRez ? (
                    <SavedNumber
                      id={`${id}-rez-${index}`}
                      label={`REZ atual (vida, de ${program.maxRez})`}
                      value={program.rez}
                      max={program.maxRez}
                      disabled={!canPlay}
                      onSave={(rez) =>
                        setProgram(index, { rez, active: rez > 0 ? program.active : false })
                      }
                      className="w-44"
                    />
                  ) : null}
                  {attack ? null : (
                    <Button
                      size="sm"
                      variant={program.active && !down ? 'primary' : 'secondary'}
                      disabled={locked}
                      aria-label={`${down ? 'Reativar' : program.active ? 'Desativar' : 'Ativar'} ${program.name}`}
                      onClick={() =>
                        setProgram(
                          index,
                          down
                            ? { rez: program.maxRez, active: true }
                            : { active: !program.active },
                        )
                      }
                    >
                      {down
                        ? 'Reativar (2 Ações NET)'
                        : `${program.active ? 'Desativar' : 'Ativar'} (1 Ação NET)`}
                    </Button>
                  )}
                  {attack || program.atk > 0 ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={locked || !rank || (!attack && (!program.active || down))}
                      aria-label={`${attack ? 'Ativar e atacar' : 'Atacar'} com ${program.name}`}
                      onClick={roll}
                    >
                      {attack
                        ? `Ativar e atacar ${signed(rank + program.atk + extraFor())} (1 Ação NET)`
                        : 'Atacar'}
                    </Button>
                  ) : null}
                  <Button
                    size="icon"
                    variant="ghost"
                    className="ml-auto h-9 w-9"
                    aria-label={`Remover ${program.name}`}
                    disabled={locked}
                    onClick={() => void remove(index, program.name)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
