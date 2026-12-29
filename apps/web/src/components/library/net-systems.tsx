'use client';

import {
  changeCpNetSystem,
  createCpNetSystem,
  deleteCpNetSystem,
  listCpNetSystems,
  type CpNetSystem,
} from '@codexveil/database';
import {
  CP_DEMON_HELP,
  CP_MAX_FLOORS,
  CP_MAX_FLOOR_CONTENTS,
  CP_NET_DIFFICULTIES,
  CP_NET_DVS,
  CP_NET_KINDS,
  CP_NET_STATS,
  addNetBranch,
  addNetContent,
  addNetFloor,
  canBranchFrom,
  cpDefenseTypes,
  cpDemons,
  cpNetDifficulties,
  cpNetKinds,
  moveNetFloor,
  netContent,
  netContentTitle,
  netDifficultyHint,
  netDvLabel,
  netFloors,
  netLife,
  netMaxLife,
  netOptions,
  netPaths,
  netSystemIssues,
  netSystemSummary,
  newNetFloor,
  nodeTarget,
  removeNetBranch,
  removeNetContent,
  removeNetFloor,
  updateNetContent,
  updateNetFloor,
  withNetLife,
  type CpBook,
  type CpNetContent,
  type CpNetDifficulty,
  type CpNetFloor,
  type CpNetKind,
  type CpNetSystemData,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { ArrowDown, ArrowLeft, ArrowUp, GitBranch, Plus, Trash2 } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField, TextField, TextareaField } from '@/components/ui/field';
import { NumberInput } from '@/components/ui/number-input';
import { EmptyState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/use-confirm';
import { failureMessage } from '@/lib/client-errors';
import { campaignPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

type Programs = CpBook['programs'];
type Change = (change: (data: CpNetSystemData) => CpNetSystemData) => void;

/** Sistemas da Biblioteca: a lista e, ao abrir um, os andares em ordem com o que há em cada um. */
export function NetSystems({
  campaignId,
  initial,
  programs,
  canManage,
}: {
  campaignId: string;
  initial: CpNetSystem[];
  programs: Programs;
  canManage: boolean;
}) {
  const id = useId();
  const { toast } = useToast();
  const [confirm, dialog] = useConfirm();
  const [systems, setSystems] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const open = systems.find((system) => system.id === openId);
  // Uma gravação por vez, cada uma sobre o resultado da anterior.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const stored = useRef(new Map(initial.map((system) => [system.id, system])));

  const put = (system: CpNetSystem) =>
    setSystems((current) => current.map((item) => (item.id === system.id ? system : item)));
  const fail = async (title: string, error: unknown) => {
    toast({ tone: 'danger', title, description: failureMessage(error, 'Tente de novo.') });
    const fresh = await listCpNetSystems(getSupabaseBrowserClient(), campaignId).catch(() => null);
    if (!fresh) return;
    stored.current = new Map(fresh.map((system) => [system.id, system]));
    setSystems(fresh);
  };

  const save = (
    system: CpNetSystem,
    patch: { name?: string; data?: (data: CpNetSystemData) => CpNetSystemData },
  ) => {
    put({
      ...system,
      ...(patch.name === undefined ? {} : { name: patch.name }),
      ...(patch.data === undefined ? {} : { data: patch.data(system.data) }),
    });
    const task: Promise<void> = queue.current.then(async () => {
      const base = stored.current.get(system.id);
      if (!base) return;
      try {
        const saved = await changeCpNetSystem(getSupabaseBrowserClient(), base, patch);
        stored.current.set(saved.id, saved);
        // Com outra gravação na fila, a tela já está à frente: só a última troca o que se vê.
        if (queue.current === task) put(saved);
      } catch (error) {
        await fail('A mudança não foi salva', error);
      }
    });
    queue.current = task;
  };

  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const made = await createCpNetSystem(getSupabaseBrowserClient(), campaignId, { name });
      stored.current.set(made.id, made);
      setSystems((current) =>
        [...current, made].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
      );
      setOpenId(made.id);
      setName('');
    } catch (error) {
      await fail('O sistema não foi criado', error);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (system: CpNetSystem) => {
    if (
      !(await confirm({
        title: `Apagar “${system.name}”?`,
        description: 'Os andares e tudo que há neles somem. Não dá para desfazer.',
        confirmLabel: 'Apagar',
        tone: 'danger',
      }))
    )
      return;
    setBusy(true);
    try {
      await queue.current;
      await deleteCpNetSystem(getSupabaseBrowserClient(), system.id);
      stored.current.delete(system.id);
      setSystems((current) => current.filter((item) => item.id !== system.id));
      setOpenId(null);
      toast({ tone: 'success', title: 'Sistema apagado' });
    } catch (error) {
      await fail('O sistema não foi apagado', error);
    } finally {
      setBusy(false);
    }
  };

  if (open)
    return (
      <div className="flex flex-col gap-4">
        {dialog}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" onClick={() => setOpenId(null)}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Todos os sistemas
          </Button>
          {canManage ? (
            <Button variant="danger" size="sm" disabled={busy} onClick={() => void remove(open)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Apagar sistema
            </Button>
          ) : null}
        </div>
        <SystemEditor
          key={open.id}
          system={open}
          programs={programs}
          campaignId={campaignId}
          canManage={canManage}
          onRename={(next) => save(open, { name: next })}
          onChange={(data) => save(open, { data })}
          confirm={confirm}
        />
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      {dialog}
      <p className="max-w-prose text-sm text-fg-secondary">
        Sistemas que o Netrunner invade, andar por andar: o que ele encontra e o número que precisa
        vencer. Só você vê; o jogador nunca recebe nada desta aba.
      </p>
      {canManage ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <TextField
            id={`${id}-nome`}
            label="Nome do sistema novo"
            value={name}
            maxLength={80}
            placeholder="Ex.: Servidor do porto"
            onChange={(event) => setName(event.target.value)}
            fieldClassName="min-w-52 flex-1"
          />
          <Button type="submit" loading={busy} disabled={!name.trim()}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Criar sistema
          </Button>
        </form>
      ) : null}
      {systems.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {systems.map((system) => (
            <li key={system.id}>
              <button
                type="button"
                onClick={() => setOpenId(system.id)}
                className="flex h-full w-full flex-col gap-1 rounded-lg border border-line bg-raised p-4 text-left hover:border-line-strong"
              >
                <span className="font-medium break-words text-fg">{system.name}</span>
                <span className="text-xs text-fg-secondary">
                  Dificuldade {cpNetDifficulties[system.data.difficulty].label} ·{' '}
                  {netSystemSummary(system.data)}
                </span>
                {system.data.description ? (
                  <span className="line-clamp-2 text-sm text-fg-muted">
                    {system.data.description}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="Nenhum sistema ainda"
          description="Dê um nome acima e monte os andares: senha, arquivo, nó de controle, Black ICE e demônio."
        />
      )}
    </div>
  );
}

function SystemEditor({
  system,
  programs,
  campaignId,
  canManage,
  onRename,
  onChange,
  confirm,
}: {
  system: CpNetSystem;
  programs: Programs;
  campaignId: string;
  canManage: boolean;
  onRename: (name: string) => void;
  onChange: Change;
  confirm: ReturnType<typeof useConfirm>[0];
}) {
  const id = useId();
  const { data } = system;
  const issues = netSystemIssues(data);
  const paths = netPaths(data);
  const full = netFloors(data).length >= CP_MAX_FLOORS;
  return (
    <>
      <Card>
        <CardHeader title={system.name} description={netSystemSummary(data)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SavedText
            id={`${id}-nome`}
            label="Nome"
            value={system.name}
            max={80}
            required
            disabled={!canManage}
            onSave={onRename}
          />
          <SelectField
            id={`${id}-dificuldade`}
            label="Dificuldade do sistema"
            hint={netDifficultyHint(data.difficulty)}
            value={data.difficulty}
            disabled={!canManage}
            onChange={(event) => {
              const difficulty = event.target.value as CpNetDifficulty;
              onChange((current) => ({ ...current, difficulty }));
            }}
          >
            {CP_NET_DIFFICULTIES.map((key) => (
              <option key={key} value={key}>
                {cpNetDifficulties[key].label} (DV {cpNetDifficulties[key].dv})
              </option>
            ))}
          </SelectField>
          <SavedText
            id={`${id}-descricao`}
            label="Descrição"
            value={data.description}
            max={2000}
            multiline
            disabled={!canManage}
            onSave={(description) => onChange((current) => ({ ...current, description }))}
          />
          <SavedText
            id={`${id}-notas`}
            label="Notas do mestre"
            value={data.notes}
            max={4000}
            multiline
            disabled={!canManage}
            onSave={(notes) => onChange((current) => ({ ...current, notes }))}
          />
        </div>
        <p className="mt-3 text-xs text-fg-muted">
          A dificuldade já vem escolhida na DV do que você adicionar; o que já está no sistema não
          muda.
        </p>
      </Card>

      {issues.length ? (
        <div className="rounded-lg border border-line-strong bg-sunken/50 p-3 text-sm">
          <strong>Fora da montagem do livro</strong>{' '}
          <span className="text-fg-muted">(é só um aviso: você decide)</span>
          <ul className="mt-1 list-disc pl-5 text-fg-secondary">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {programs.length ? null : (
        <p className="rounded-lg border border-line-strong bg-sunken/50 p-3 text-sm text-fg-secondary">
          A lista de Black ICE vem do livro do Cyberpunk RED, que não está liberado nesta campanha.{' '}
          <Link
            href={campaignPath(campaignId, '/livros') as Route}
            className="text-fg-accent underline underline-offset-4"
          >
            Liberar um livro
          </Link>
        </p>
      )}

      {paths.map((path) => (
        <section
          key={path.id ?? 'principal'}
          aria-label={path.title}
          className={`flex flex-col gap-3 ${path.id ? 'border-l-2 border-line-strong pl-3 sm:ml-6 sm:pl-4' : ''}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-medium text-fg">{path.title}</h3>
            {path.id && canManage ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  void confirm({
                    title: 'Tirar este ramo?',
                    description: 'Os andares dele saem do sistema.',
                    confirmLabel: 'Tirar o ramo',
                    tone: 'danger',
                  }).then((yes) => {
                    if (yes) onChange((current) => removeNetBranch(current, path.id!));
                  })
                }
              >
                Tirar o ramo
              </Button>
            ) : null}
          </div>
          {path.floors.length ? (
            <ol className="flex flex-col gap-3">
              {path.floors.map(({ floor, label }, index) => (
                <Floor
                  key={floor.id}
                  floor={floor}
                  label={label}
                  first={index === 0}
                  last={index === path.floors.length - 1}
                  data={data}
                  programs={programs}
                  canManage={canManage}
                  full={full}
                  onChange={onChange}
                  confirm={confirm}
                />
              ))}
            </ol>
          ) : (
            <p className="text-sm text-fg-muted">Nenhum andar aqui ainda.</p>
          )}
          {canManage ? (
            <Button
              variant="secondary"
              size="sm"
              className="self-start"
              disabled={full}
              onClick={() => {
                const floor = newNetFloor();
                onChange((current) => addNetFloor(current, floor, path.id));
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Andar mais fundo
            </Button>
          ) : null}
        </section>
      ))}
    </>
  );
}

function Floor({
  floor,
  label,
  first,
  last,
  data,
  programs,
  canManage,
  full,
  onChange,
  confirm,
}: {
  floor: CpNetFloor;
  label: string;
  first: boolean;
  last: boolean;
  data: CpNetSystemData;
  programs: Programs;
  canManage: boolean;
  full: boolean;
  onChange: Change;
  confirm: ReturnType<typeof useConfirm>[0];
}) {
  const id = useId();
  const remove = async () => {
    const branches = data.branches.some((branch) => branch.from === floor.id);
    if (
      (floor.contents.length || floor.notes || branches) &&
      !(await confirm({
        title: `Tirar “${label}”?`,
        description: branches
          ? 'O que há nele e os ramos que saem dele também saem.'
          : 'O que há nele também sai.',
        confirmLabel: 'Tirar o andar',
        tone: 'danger',
      }))
    )
      return;
    onChange((current) => removeNetFloor(current, floor.id));
  };
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line bg-raised p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-1">
        <h4 className="mr-auto font-medium text-fg-accent">{label}</h4>
        {canManage ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Subir ${label}`}
              disabled={first}
              onClick={() => onChange((current) => moveNetFloor(current, floor.id, -1))}
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Descer ${label}`}
              disabled={last}
              onClick={() => onChange((current) => moveNetFloor(current, floor.id, 1))}
            >
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </Button>
            {canBranchFrom(data, floor.id) ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={full || data.branches.length >= 10}
                onClick={() => onChange((current) => addNetBranch(current, floor.id))}
              >
                <GitBranch className="h-4 w-4" aria-hidden="true" /> Ramo
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Tirar ${label}`}
              onClick={() => void remove()}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </>
        ) : null}
      </div>
      {floor.contents.length ? (
        <ul className="flex flex-col gap-2">
          {floor.contents.map((content) => (
            <Content key={content.id} content={content} canManage={canManage} onChange={onChange} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">Andar vazio: escolha o que há nele.</p>
      )}
      {canManage && floor.contents.length < CP_MAX_FLOOR_CONTENTS ? (
        <AddContent
          key={data.difficulty}
          floorId={floor.id}
          difficulty={data.difficulty}
          programs={programs}
          onChange={onChange}
        />
      ) : null}
      {canManage || floor.notes ? (
        <SavedText
          id={`${id}-notas`}
          label="Notas do andar"
          value={floor.notes}
          max={1000}
          disabled={!canManage}
          onSave={(notes) =>
            onChange((current) => updateNetFloor(current, floor.id, (item) => ({ ...item, notes })))
          }
        />
      ) : null}
    </li>
  );
}

/** O que adicionar no andar, sempre escolhido em lista. */
function AddContent({
  floorId,
  difficulty,
  programs,
  onChange,
}: {
  floorId: string;
  difficulty: CpNetDifficulty;
  programs: Programs;
  onChange: Change;
}) {
  const id = useId();
  const [kind, setKind] = useState<CpNetKind | ''>('');
  const [key, setKey] = useState('');
  const [dv, setDv] = useState<number>(cpNetDifficulties[difficulty].dv);
  const options = kind ? netOptions({ programs }, kind) : [];
  const needsKey = kind === 'ice' || kind === 'controle' || kind === 'demonio';
  const needsDv = kind === 'senha' || kind === 'arquivo' || kind === 'controle';
  const chosen = options.find((option) => option.key === key);
  const add = () => {
    if (!kind) return;
    // Sem DV só vale para arquivo.
    const level = dv === 0 && kind !== 'arquivo' ? cpNetDifficulties[difficulty].dv : dv;
    const content = netContent({ programs }, { kind, key, dv: level }, difficulty);
    if (!content) return;
    onChange((current) => addNetContent(current, floorId, content));
    setKind('');
    setKey('');
  };
  return (
    <div className="flex flex-wrap items-start gap-3 rounded-md border border-dashed border-line-strong p-3">
      <SelectField
        id={`${id}-tipo`}
        label="Adicionar neste andar"
        value={kind}
        hint={kind ? cpNetKinds[kind].help : undefined}
        placeholder="O que há aqui?"
        onChange={(event) => {
          setKind(event.target.value as CpNetKind);
          setKey('');
        }}
        fieldClassName="min-w-48 flex-1"
      >
        {CP_NET_KINDS.map((item) => (
          <option key={item} value={item}>
            {cpNetKinds[item].label}
          </option>
        ))}
      </SelectField>
      {needsKey ? (
        <SelectField
          id={`${id}-qual`}
          label={kind === 'controle' ? 'O que ele controla' : 'Qual'}
          value={key}
          hint={
            chosen?.hint ??
            (options.length ? undefined : 'Libere o livro na campanha para escolher.')
          }
          disabled={!options.length}
          searchThreshold={3}
          placeholder="Escolha na lista"
          onChange={(event) => setKey(event.target.value)}
          fieldClassName="min-w-56 flex-[2]"
        >
          {options.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </SelectField>
      ) : null}
      {needsDv ? (
        <SelectField
          id={`${id}-dv`}
          label="DV (número a vencer)"
          value={String(dv)}
          onChange={(event) => setDv(Number(event.target.value))}
          fieldClassName="w-48"
        >
          {(kind === 'arquivo' ? [0, ...CP_NET_DVS] : CP_NET_DVS).map((value) => (
            <option key={value} value={value}>
              {netDvLabel(value)}
            </option>
          ))}
        </SelectField>
      ) : null}
      {kind ? (
        <Button className="mt-6" disabled={needsKey && !chosen} onClick={add}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Adicionar
        </Button>
      ) : null}
    </div>
  );
}

function Content({
  content,
  canManage,
  onChange,
}: {
  content: CpNetContent;
  canManage: boolean;
  onChange: Change;
}) {
  const id = useId();
  const title = netContentTitle(content);
  const edit = (change: (item: CpNetContent) => CpNetContent) =>
    onChange((current) => updateNetContent(current, content.id, change));
  const max = netMaxLife(content);
  const life = netLife(content);
  const lifeLabel = content.kind === 'controle' ? 'PV da defesa' : 'REZ atual';
  return (
    <li className="flex flex-col gap-2 rounded-md border border-line bg-sunken/40 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="min-w-0 break-words text-fg">{title}</strong>
        {content.kind === 'ice' ? <Badge tone="danger">Black ICE</Badge> : null}
        {content.kind === 'demonio' ? <Badge tone="warning">Demônio</Badge> : null}
        {'dv' in content ? <Badge>{netDvLabel(content.dv)}</Badge> : null}
        {max && !life ? <Badge tone="success">Desativado</Badge> : null}
        {canManage ? (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            aria-label={`Tirar ${title}`}
            onClick={() => onChange((current) => removeNetContent(current, content.id))}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-fg-secondary">
        {cpNetKinds[content.kind].help}
        {content.kind === 'ice' && content.class ? ` Classe: ${content.class}.` : ''}
      </p>
      {content.kind === 'ice' ? (
        <>
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2">
            {CP_NET_STATS.map((stat) => (
              <div key={stat.key} className="rounded-md border border-line px-2 py-1">
                <dt className="flex justify-between text-xs font-semibold text-fg">
                  {stat.label}
                  <span className="tabular">
                    {stat.key === 'rez' ? content.maxRez : content[stat.key]}
                  </span>
                </dt>
                <dd className="text-xs text-fg-muted">{stat.help}</dd>
              </div>
            ))}
          </dl>
          {content.text ? <p className="whitespace-pre-line">{content.text}</p> : null}
        </>
      ) : null}
      {content.kind === 'demonio' ? (
        <p>
          REZ {cpDemons[content.key].rez} · Interface {cpDemons[content.key].interface} ·{' '}
          {cpDemons[content.key].actions} ações NET por turno · Combate{' '}
          {cpDemons[content.key].combat}
          <span className="block text-xs text-fg-muted">{CP_DEMON_HELP}</span>
        </p>
      ) : null}
      {content.kind === 'controle' ? <NodeFacts content={content} /> : null}
      <div className="flex flex-wrap items-end gap-3">
        {max ? (
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-vida`} className="text-xs text-fg-secondary">
              {lifeLabel} (de {max})
            </label>
            <span className="flex items-center gap-1">
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Diminuir ${lifeLabel} de ${title}`}
                disabled={!canManage || life <= 0}
                onClick={() => edit((item) => withNetLife(item, netLife(item) - 1))}
              >
                −
              </Button>
              <NumberInput
                id={`${id}-vida`}
                value={life}
                min={0}
                max={max}
                disabled={!canManage}
                className="w-16"
                onCommit={(value) => edit((item) => withNetLife(item, value ?? 0))}
              />
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Aumentar ${lifeLabel} de ${title}`}
                disabled={!canManage || life >= max}
                onClick={() => edit((item) => withNetLife(item, netLife(item) + 1))}
              >
                +
              </Button>
              {canManage && life < max ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => edit((item) => withNetLife(item, netMaxLife(item)))}
                >
                  Encher
                </Button>
              ) : null}
            </span>
          </div>
        ) : null}
        {'dv' in content && canManage ? (
          <SelectField
            id={`${id}-dv`}
            label="DV"
            value={String(content.dv)}
            onChange={(event) => {
              const next = Number(event.target.value);
              edit((item) => ('dv' in item ? { ...item, dv: next } : item));
            }}
            fieldClassName="w-44"
          >
            {(content.kind === 'arquivo' ? [0, ...CP_NET_DVS] : CP_NET_DVS).map((value) => (
              <option key={value} value={value}>
                {netDvLabel(value)}
              </option>
            ))}
          </SelectField>
        ) : null}
        {canManage || content.notes ? (
          <SavedText
            id={`${id}-notas`}
            label={content.kind === 'arquivo' ? 'O que há no arquivo (notas)' : 'Notas'}
            value={content.notes}
            max={1000}
            disabled={!canManage}
            onSave={(notes) => edit((item) => ({ ...item, notes }))}
            className="min-w-48 flex-1"
          />
        ) : null}
      </div>
    </li>
  );
}

function NodeFacts({ content }: { content: Extract<CpNetContent, { kind: 'controle' }> }) {
  const target = nodeTarget(content.target);
  const type = cpDefenseTypes[target.type];
  return (
    <p>
      {target.text}
      <span className="block text-xs text-fg-muted">
        {type.label}: {type.help}
        {target.counter ? ` Desligar por fora, sem a NET: DV ${target.counter}.` : ''}
      </span>
    </p>
  );
}

/** Texto que grava ao sair do campo, e só se mudou. */
function SavedText({
  id,
  label,
  value,
  max,
  onSave,
  disabled,
  multiline = false,
  required = false,
  className,
}: {
  id: string;
  label: string;
  value: string;
  max: number;
  onSave: (value: string) => void;
  disabled: boolean;
  multiline?: boolean;
  required?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const props = {
    id,
    label,
    maxLength: max,
    disabled,
    value: draft ?? value,
    onBlur: () => {
      const next = draft?.trim();
      if (next !== undefined && next !== value && (next || !required)) onSave(next);
      setDraft(null);
    },
    ...(className ? { fieldClassName: className } : {}),
  };
  return multiline ? (
    <TextareaField {...props} rows={3} onChange={(event) => setDraft(event.target.value)} />
  ) : (
    <TextField {...props} onChange={(event) => setDraft(event.target.value)} />
  );
}
