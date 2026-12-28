'use client';

import {
  createCharacterAbility,
  deleteCharacterAbility,
  updateCharacterAbility,
  type CharacterAbility,
} from '@codexveil/database';
import { isAppError } from '@codexveil/domain';
import {
  plainT20,
  readT20Gadget,
  t20GadgetLimit,
  t20GadgetSummary,
  type T20Content,
  type T20Derived,
  type T20Gadget,
  type T20GadgetSummary,
  type T20Sheet,
} from '@codexveil/rpg-systems/tormenta20';
import { Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { TextareaField, TextField } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { NumberInput } from '@/components/ui/number-input';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

interface Form {
  entry: CharacterAbility | null;
  name: string;
  spell: string;
  cost: number;
  limit: number | null;
  description: string;
}

const DESCRIPTION_MAX = 4000;

/** O que importa na mesa: números grandes, uma tabela curta e as ordens, sem abrir nada. */
function Summary({ summary }: { summary: T20GadgetSummary }) {
  return (
    <div className="mt-2 flex flex-col gap-2">
      {summary.highlights.length ? (
        <dl className="flex flex-wrap gap-2">
          {summary.highlights.map((fact) => (
            <div
              key={fact.label}
              className="flex flex-col-reverse rounded-md border border-line-strong bg-raised px-3 py-1.5"
            >
              <dt className="text-xs text-fg-muted">{fact.label}</dt>
              <dd className="tabular text-base font-semibold text-fg-accent">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <table className="w-full text-left text-sm">
        <tbody>
          {summary.rows.map((fact) => (
            <tr key={fact.label} className="border-t border-line align-top">
              <th scope="row" className="w-28 py-1.5 pr-3 font-medium text-fg sm:w-40">
                {fact.label}
              </th>
              <td className="py-1.5 text-fg-secondary">{fact.value}</td>
            </tr>
          ))}
          {summary.orders.map((order) => (
            <tr key={order.name} className="border-t border-line align-top">
              <th scope="row" className="w-28 py-1.5 pr-3 font-medium text-fg-accent sm:w-40">
                Ordem: {order.name}
              </th>
              <td className="py-1.5 text-fg-secondary">
                {order.text} <span className="text-xs text-fg-muted">({order.cost})</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {summary.note ? <p className="text-xs text-fg-muted">{summary.note}</p> : null}
      {summary.known ? null : (
        <p className="text-xs text-fg-muted">
          Esta magia não está nos livros liberados aqui. Anote na descrição o que ela faz.
        </p>
      )}
    </div>
  );
}

/**
 * Engenhocas do inventor: aparelhos que imitam uma magia. Cada uma é uma habilidade da ficha
 * (`data.gadget`), então aparece também na API e para o Tomo.
 */
export function T20GadgetsCard({
  characterId,
  abilities,
  content,
  canEdit,
  canPlay,
  mana,
  sheet,
  derived,
  onStale,
  onSaved,
  onDeleted,
  onUse,
}: {
  characterId: string;
  abilities: readonly CharacterAbility[];
  content: T20Content;
  canEdit: boolean;
  canPlay: boolean;
  /** PM atuais; `null` quando a ficha não tem a trilha. */
  mana: number | null;
  /** Ficha com a armadura vestida agora, e os números dela: o resumo acompanha na hora. */
  sheet: T20Sheet;
  derived: T20Derived;
  /** A engenhoca mudou em outro aparelho: a ficha relê do banco. */
  onStale: () => void;
  onSaved: (ability: CharacterAbility, isNew: boolean) => void;
  onDeleted: (abilityId: string) => void;
  /** Gasta os PM e avisa a mesa; `false` quando nada foi gasto. */
  onUse: (ability: CharacterAbility) => Promise<boolean>;
}) {
  const id = useId();
  const { toast } = useToast();
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const gadgets = abilities.flatMap((entry) => {
    const gadget = readT20Gadget(entry.data);
    return gadget ? [{ entry, gadget }] : [];
  });
  const isInventor = abilities.some((entry) => plainT20(entry.name).startsWith('engenhoqueiro'));
  if (!gadgets.length && !isInventor) return null;

  const limit = t20GadgetLimit(sheet);
  const rules = content.classes
    .flatMap((klass) => klass.sections)
    .find((section) => plainT20(section.title).includes('engenhoca'));
  const spellOf = (name: string) =>
    content.spells.find((spell) => plainT20(spell.name) === plainT20(name));

  const save = async (
    entry: CharacterAbility | null,
    name: string,
    gadget: { spell: string; cost: number; uses: number; limit: number | null },
    /** Contador que a tela leu: se outro aparelho já usou a engenhoca, nada é gravado. */
    readUses?: number,
    description = entry?.description ?? '',
  ) => {
    setBusy(true);
    try {
      const client = getSupabaseBrowserClient();
      const fields = {
        name,
        source: entry?.source || 'Engenhoca',
        description,
        resourceId: entry?.resourceId ?? null,
        data: { ...((entry?.data as object | null) ?? {}), gadget },
      };
      const saved = entry
        ? await updateCharacterAbility(client, entry.id, fields, readUses, entry.updatedAt)
        : await createCharacterAbility(client, characterId, { kind: 'other', ...fields });
      onSaved(saved, !entry);
      return saved;
    } catch (error) {
      const stale = isAppError(error) && error.code === 'conflict';
      toast({
        tone: 'danger',
        title: 'A engenhoca não foi salva',
        description: stale
          ? 'Ela foi usada ou mudada em outro aparelho. Os números já foram atualizados: tente de novo.'
          : failureMessage(error, 'Tente novamente.'),
      });
      if (stale) onStale();
      return null;
    } finally {
      setBusy(false);
    }
  };

  /** Primeiro registra o uso, depois gasta os PM; se o gasto falhar, devolve o uso. */
  const use = async (entry: CharacterAbility, gadget: T20Gadget) => {
    const uses = gadget.uses + 1;
    const used = await save(entry, entry.name, { ...gadget, uses }, gadget.uses);
    if (!used) return;
    if (!(await onUse(used))) await save(used, used.name, gadget, uses);
  };

  const submit = async () => {
    if (!form || !form.name.trim() || !form.spell.trim()) return;
    // O registro mais novo: os usos podem ter mudado enquanto a janela estava aberta.
    const entry = abilities.find((item) => item.id === form.entry?.id) ?? form.entry;
    const uses = entry ? (readT20Gadget(entry.data)?.uses ?? 0) : 0;
    const saved = await save(
      entry,
      form.name.trim(),
      { spell: form.spell.trim(), cost: form.cost, limit: form.limit, uses },
      entry ? uses : undefined,
      form.description.trim(),
    );
    if (saved) setForm(null);
  };

  return (
    <Card>
      <CardHeader
        icon={<Wrench className="h-5 w-5" aria-hidden="true" />}
        title={`Engenhocas (${gadgets.length} de ${limit.limit})`}
        description="Aparelhos que o inventor constrói para imitar uma magia. Anote aqui cada um: a magia, quanto custa usar e quantas vezes já foi usado hoje."
        action={
          canEdit ? (
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() =>
                setForm({
                  entry: null,
                  name: '',
                  spell: '',
                  cost: 1,
                  limit: null,
                  description: '',
                })
              }
            >
              Nova engenhoca
            </Button>
          ) : undefined
        }
      />
      <p className="mb-3 text-sm text-fg-secondary">
        Você pode manter até <strong className="text-fg-accent">{limit.limit}</strong> ao mesmo
        tempo: {limit.parts.join(' · ')}.
        {gadgets.length > limit.limit
          ? ` Há ${gadgets.length - limit.limit} a mais do que o limite: desmonte alguma ou combine com o mestre.`
          : ''}
      </p>
      {gadgets.length === 0 ? (
        <p className="text-sm text-fg-muted">Nenhuma engenhoca anotada ainda.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {gadgets.map(({ entry, gadget }) => {
            const spent = gadget.limit !== null && gadget.uses >= gadget.limit;
            const spell = spellOf(gadget.spell);
            return (
              <li key={entry.id} className="rounded-md border border-line px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-[10rem] flex-1">
                    <p className="text-sm font-medium break-words text-fg">{entry.name}</p>
                    <p className="text-xs text-fg-muted">
                      Imita {gadget.spell || 'uma magia não informada'} · custa {gadget.cost} PM ·
                      usada {gadget.uses}
                      {gadget.limit === null ? '' : ` de ${gadget.limit}`}{' '}
                      {gadget.uses === 1 && gadget.limit === null ? 'vez' : 'vezes'} hoje
                    </p>
                  </div>
                  {canPlay && canEdit ? (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy || spent || (mana !== null && mana < gadget.cost)}
                        onClick={() => void use(entry, gadget)}
                      >
                        {spent
                          ? 'Limite atingido'
                          : mana !== null && mana < gadget.cost
                            ? `Faltam PM (custa ${gadget.cost})`
                            : `Usar (${gadget.cost} PM)`}
                      </Button>
                      {gadget.uses > 0 ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          aria-label={`Zerar os usos de ${entry.name}`}
                          onClick={() =>
                            void save(entry, entry.name, { ...gadget, uses: 0 }, gadget.uses)
                          }
                        >
                          Zerar usos
                        </Button>
                      ) : null}
                    </>
                  ) : null}
                  {canEdit ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Editar ${entry.name}`}
                      onClick={() =>
                        setForm({
                          entry,
                          name: entry.name,
                          spell: gadget.spell,
                          cost: gadget.cost,
                          limit: gadget.limit,
                          description: entry.description,
                        })
                      }
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
                <Summary summary={t20GadgetSummary(gadget, spell, sheet, derived)} />
                {entry.description ? (
                  <div className="mt-2 rounded-md border border-line-strong bg-raised px-3 py-2">
                    <p className="text-xs font-semibold text-fg-muted">Descrição</p>
                    <p className="text-sm break-words whitespace-pre-line text-fg">
                      {entry.description}
                    </p>
                  </div>
                ) : null}
                {spell?.text ? (
                  <details className="mt-1 text-sm">
                    <summary className="cursor-pointer text-xs text-fg-secondary">
                      Texto completo da magia {spell.name}
                    </summary>
                    <p className="mt-1 leading-relaxed whitespace-pre-line text-fg-secondary">
                      {spell.text}
                    </p>
                    {spell.upgrades.length ? (
                      <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-fg-secondary">
                        {spell.upgrades.map((upgrade) => (
                          <li key={upgrade.text}>
                            <strong className="text-fg">+{upgrade.cost} PM:</strong> {upgrade.text}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {canPlay && !canEdit && gadgets.length ? (
        <p className="mt-3 text-sm text-fg-muted">
          O mestre fechou a edição da ficha, então os usos não podem ser contados aqui. Peça a ele
          para marcar o uso e gaste os PM na aba Jogo.
        </p>
      ) : null}
      {rules ? (
        <details className="mt-3 rounded-md border border-line px-3 py-2 text-sm">
          <summary className="cursor-pointer text-fg">Como funcionam as engenhocas</summary>
          <p className="mt-2 leading-relaxed whitespace-pre-line text-fg-secondary">{rules.text}</p>
          {rules.entries.map((part) => (
            <p
              key={part.name}
              className="mt-2 leading-relaxed whitespace-pre-line text-fg-secondary"
            >
              <strong className="text-fg">{part.name}.</strong> {part.text}
            </p>
          ))}
        </details>
      ) : null}
      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.entry ? 'Editar engenhoca' : 'Nova engenhoca'}
        busy={busy}
      >
        {form ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <TextField
              id={`${id}-name`}
              label="Nome"
              required
              maxLength={120}
              placeholder="Ex.: Luva elétrica"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
            <TextField
              id={`${id}-spell`}
              label="Magia que ela imita"
              required
              maxLength={120}
              list={`${id}-spells`}
              value={form.spell}
              onChange={(event) => {
                const known = spellOf(event.target.value);
                setForm({
                  ...form,
                  spell: event.target.value,
                  ...(known ? { cost: [1, 3, 6, 10, 15][known.circle - 1] ?? form.cost } : {}),
                });
              }}
            />
            <datalist id={`${id}-spells`}>
              {content.spells.map((spell) => (
                <option key={spell.id} value={spell.name} />
              ))}
            </datalist>
            <TextareaField
              id={`${id}-description`}
              label="Descrição e observações"
              hint="O que você quer lembrar na mesa. Aparece no cartão da engenhoca, com as linhas como você escrever."
              rows={5}
              maxLength={DESCRIPTION_MAX}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-cost`} className="text-sm font-medium">
                  Custo para usar (PM, pontos de mana)
                </label>
                <NumberInput
                  id={`${id}-cost`}
                  value={form.cost}
                  min={0}
                  max={99}
                  onCommit={(value) => setForm({ ...form, cost: value ?? 0 })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-limit`} className="text-sm font-medium">
                  Limite de usos por dia
                </label>
                <NumberInput
                  id={`${id}-limit`}
                  value={form.limit}
                  min={1}
                  max={99}
                  allowEmpty
                  onCommit={(value) => setForm({ ...form, limit: value })}
                />
                <p className="text-xs text-fg-muted">Deixe vazio se não houver limite.</p>
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              {form.entry ? (
                <ConfirmDialog
                  trigger={(open) => (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={open}
                      icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                    >
                      Excluir
                    </Button>
                  )}
                  title={`Excluir “${form.entry.name}”?`}
                  description="A engenhoca sai da ficha. Esta ação não pode ser desfeita."
                  confirmLabel="Excluir engenhoca"
                  onConfirm={async () => {
                    const entry = form.entry!;
                    try {
                      await deleteCharacterAbility(getSupabaseBrowserClient(), entry.id);
                    } catch (error) {
                      throw new Error(failureMessage(error, 'Não foi possível excluir.'));
                    }
                    onDeleted(entry.id);
                    setForm(null);
                  }}
                />
              ) : null}
              <div className="flex gap-2 sm:ml-auto">
                <Button variant="ghost" onClick={() => setForm(null)} disabled={busy}>
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  loading={busy}
                  disabled={!form.name.trim() || !form.spell.trim()}
                >
                  Salvar engenhoca
                </Button>
              </div>
            </div>
          </form>
        ) : null}
      </Modal>
    </Card>
  );
}
