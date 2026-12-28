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
import { useRef, useState } from 'react';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { AppText, Card, CardTitle } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { LongText } from '@/components/ui/long-text';
import { colors, fonts, radii, spacing } from '@/lib/theme';

interface Form {
  entry: CharacterAbility | null;
  name: string;
  spell: string;
  cost: string;
  limit: string;
  description: string;
}

/** Custo em PM da magia por círculo (1º ao 5º). */
const CIRCLE_COST = [1, 3, 6, 10, 15];
const digits = (text: string) => text.replace(/[^0-9]/g, '').slice(0, 2);

/** O que importa na mesa: números grandes, uma tabela curta e as ordens, sem abrir nada. */
function Summary({ summary }: { summary: T20GadgetSummary }) {
  const row = (label: string, value: string, accent = false) => (
    <View
      key={label}
      style={{
        flexDirection: 'row',
        gap: spacing[2],
        paddingVertical: 4,
        borderTopWidth: 1,
        borderTopColor: colors.line,
      }}
    >
      <AppText
        variant="small"
        style={{
          width: 104,
          fontFamily: fonts.sansSemiBold,
          ...(accent ? { color: colors.fgAccent } : {}),
        }}
      >
        {label}
      </AppText>
      <AppText variant="small" style={{ flex: 1 }}>
        {value}
      </AppText>
    </View>
  );
  return (
    <View style={{ gap: 6 }}>
      {summary.highlights.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {summary.highlights.map((fact) => (
            <View
              key={fact.label}
              style={{
                flexGrow: 1,
                flexBasis: '45%',
                borderWidth: 1,
                borderColor: colors.lineStrong,
                borderRadius: radii.md,
                backgroundColor: colors.raised,
                padding: spacing[2],
              }}
            >
              <AppText
                style={{ color: colors.fgAccent, fontFamily: fonts.sansSemiBold, fontSize: 17 }}
              >
                {fact.value}
              </AppText>
              <AppText variant="small">{fact.label}</AppText>
            </View>
          ))}
        </View>
      ) : null}
      <View>
        {summary.rows.map((fact) => row(fact.label, fact.value))}
        {summary.orders.map((order) =>
          row(`Ordem: ${order.name}`, `${order.text} (${order.cost})`, true),
        )}
      </View>
      {summary.note ? <AppText variant="small">{summary.note}</AppText> : null}
      {summary.known ? null : (
        <AppText variant="small">
          Esta magia não está nos livros liberados aqui. Anote na descrição o que ela faz.
        </AppText>
      )}
    </View>
  );
}

/** Texto do livro e aprimoramentos, fechados até a pessoa pedir. */
function SpellText({ spell }: { spell: T20Content['spells'][number] }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6, alignItems: 'flex-start' }}>
      <Button
        compact
        variant="ghost"
        label={open ? 'Esconder o texto da magia' : `Texto completo da magia ${spell.name}`}
        onPress={() => setOpen(!open)}
      />
      {open ? <LongText text={spell.text} /> : null}
      {open
        ? spell.upgrades.map((upgrade) => (
            <AppText key={upgrade.text} variant="small">
              +{upgrade.cost} PM: {upgrade.text}
            </AppText>
          ))
        : null}
    </View>
  );
}

/** Engenhocas do inventor, como no site: magia imitada, custo, usos do dia e limite. */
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
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState<Form | null>(null);
  const original = form?.entry ? readT20Gadget(form.entry.data) : null;
  useUnsavedWork(
    form !== null &&
      (form.name !== (form.entry?.name ?? '') ||
        form.description !== (form.entry?.description ?? '') ||
        form.spell !== (original?.spell ?? '') ||
        form.cost !== String(original?.cost ?? 1) ||
        form.limit !== (original?.limit == null ? '' : String(original.limit))),
  );
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const gadgets = abilities.flatMap((entry) => {
    const gadget = readT20Gadget(entry.data);
    return gadget ? [{ entry, gadget }] : [];
  });
  const isInventor = abilities.some((entry) => plainT20(entry.name).startsWith('engenhoqueiro'));
  if (!gadgets.length && !isInventor) return null;

  const limit = t20GadgetLimit(sheet);
  const spellOf = (name: string) =>
    content.spells.find((spell) => plainT20(spell.name) === plainT20(name));

  /** Um toque por vez: o segundo toque rápido não gasta de novo. */
  const once = async (task: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await task();
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const save = async (
    entry: CharacterAbility | null,
    name: string,
    gadget: T20Gadget,
    /** Contador que a tela leu: se outro aparelho já usou a engenhoca, nada é gravado. */
    readUses?: number,
    description = entry?.description ?? '',
  ) => {
    try {
      const fields = {
        name,
        source: entry?.source || 'Engenhoca',
        description,
        resourceId: entry?.resourceId ?? null,
        data: { ...((entry?.data as object | null) ?? {}), gadget: { ...gadget } },
      };
      const saved = entry
        ? await updateCharacterAbility(getSupabase(), entry.id, fields, readUses, entry.updatedAt)
        : await createCharacterAbility(getSupabase(), characterId, { kind: 'other', ...fields });
      onSaved(saved, !entry);
      return saved;
    } catch (error) {
      const stale = isAppError(error) && error.code === 'conflict';
      toast({
        tone: 'danger',
        title: 'A engenhoca não foi salva',
        description: stale
          ? 'Ela foi usada ou mudada em outro aparelho. Os números já foram atualizados: tente de novo.'
          : failureMessage(error),
      });
      if (stale) onStale();
      return null;
    }
  };

  /** Primeiro registra o uso, depois gasta os PM; se o gasto falhar, devolve o uso. */
  const use = (entry: CharacterAbility, gadget: T20Gadget) =>
    once(async () => {
      const uses = gadget.uses + 1;
      const used = await save(entry, entry.name, { ...gadget, uses }, gadget.uses);
      if (!used) return;
      if (!(await onUse(used))) await save(used, used.name, gadget, uses);
    });

  const submit = () =>
    once(async () => {
      if (!form || !form.name.trim() || !form.spell.trim()) return;
      const entry = abilities.find((item) => item.id === form.entry?.id) ?? form.entry;
      const uses = entry ? (readT20Gadget(entry.data)?.uses ?? 0) : 0;
      const limit = Number(form.limit);
      const saved = await save(
        entry,
        form.name.trim(),
        {
          spell: form.spell.trim(),
          cost: Number(form.cost) || 0,
          limit: form.limit && limit > 0 ? limit : null,
          uses,
        },
        entry ? uses : undefined,
        form.description.trim(),
      );
      if (saved) setForm(null);
    });

  const remove = async (entry: CharacterAbility) => {
    const sure = await confirm({
      title: `Excluir “${entry.name}”?`,
      message: 'A engenhoca sai da ficha. Esta ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      tone: 'danger',
    });
    if (!sure) return;
    await once(async () => {
      try {
        await deleteCharacterAbility(getSupabase(), entry.id);
        onDeleted(entry.id);
        setForm(null);
      } catch (error) {
        toast({ tone: 'danger', title: 'Nada foi excluído', description: failureMessage(error) });
      }
    });
  };

  const setSpell = (spell: string) => {
    const known = spellOf(spell);
    const cost = known ? CIRCLE_COST[known.circle - 1] : undefined;
    setForm((current) =>
      current ? { ...current, spell, ...(cost ? { cost: String(cost) } : {}) } : current,
    );
  };

  return (
    <Card>
      <CardTitle
        title={`Engenhocas (${gadgets.length} de ${limit.limit})`}
        description="Aparelhos que o inventor constrói para imitar uma magia. Anote a magia, quanto custa usar e quantas vezes já foi usada hoje."
      />
      <AppText variant="small">
        Você pode manter até {limit.limit} ao mesmo tempo: {limit.parts.join(' · ')}.
        {gadgets.length > limit.limit
          ? ` Há ${gadgets.length - limit.limit} a mais do que o limite: desmonte alguma ou combine com o mestre.`
          : ''}
      </AppText>
      {gadgets.length ? null : <AppText variant="muted">Nenhuma engenhoca anotada ainda.</AppText>}
      {gadgets.map(({ entry, gadget }) => {
        const spent = gadget.limit !== null && gadget.uses >= gadget.limit;
        const short = mana !== null && mana < gadget.cost;
        const spell = spellOf(gadget.spell);
        return (
          <View
            key={entry.id}
            style={{
              gap: 6,
              paddingTop: spacing[2],
              borderTopWidth: 1,
              borderTopColor: colors.line,
            }}
          >
            <AppText style={{ fontFamily: fonts.sansMedium }}>{entry.name}</AppText>
            <AppText variant="small">
              Imita {gadget.spell || 'uma magia não informada'} · custa {gadget.cost} PM · usada{' '}
              {gadget.uses}
              {gadget.limit === null ? '' : ` de ${gadget.limit}`}{' '}
              {gadget.uses === 1 && gadget.limit === null ? 'vez' : 'vezes'} hoje
            </AppText>
            <Summary summary={t20GadgetSummary(gadget, spell, sheet, derived)} />
            {entry.description ? (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: colors.lineStrong,
                  borderRadius: radii.md,
                  backgroundColor: colors.raised,
                  padding: spacing[2],
                }}
              >
                <AppText variant="small" style={{ fontFamily: fonts.sansSemiBold }}>
                  Descrição
                </AppText>
                <AppText>{entry.description}</AppText>
              </View>
            ) : null}
            {spell?.text ? <SpellText spell={spell} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {canPlay && canEdit ? (
                <Button
                  compact
                  variant="secondary"
                  label={
                    spent
                      ? 'Limite atingido'
                      : short
                        ? `Faltam PM (custa ${gadget.cost})`
                        : `Usar (${gadget.cost} PM)`
                  }
                  disabled={busy || spent || short}
                  onPress={() => void use(entry, gadget)}
                />
              ) : null}
              {canPlay && canEdit && gadget.uses > 0 ? (
                <Button
                  compact
                  variant="ghost"
                  label="Zerar usos"
                  accessibilityLabel={`Zerar os usos de ${entry.name}`}
                  disabled={busy}
                  onPress={() =>
                    void once(async () => {
                      await save(entry, entry.name, { ...gadget, uses: 0 }, gadget.uses);
                    })
                  }
                />
              ) : null}
              {canEdit ? (
                <Button
                  compact
                  variant="ghost"
                  label="Editar"
                  accessibilityLabel={`Editar ${entry.name}`}
                  onPress={() =>
                    setForm({
                      entry,
                      name: entry.name,
                      spell: gadget.spell,
                      cost: String(gadget.cost),
                      limit: gadget.limit === null ? '' : String(gadget.limit),
                      description: entry.description,
                    })
                  }
                />
              ) : null}
            </View>
          </View>
        );
      })}
      {canPlay && !canEdit && gadgets.length ? (
        <AppText variant="small">
          O mestre fechou a edição da ficha, então os usos não podem ser contados aqui. Peça a ele
          para marcar o uso e gaste os PM na aba Jogo.
        </AppText>
      ) : null}
      {form ? (
        <View style={{ gap: spacing[3] }}>
          <Field
            label="Nome"
            value={form.name}
            maxLength={120}
            placeholder="Ex.: Luva elétrica"
            onChangeText={(name) => setForm({ ...form, name })}
          />
          <Field
            label="Magia que ela imita"
            value={form.spell}
            maxLength={120}
            onChangeText={setSpell}
          />
          <Field
            label="Descrição e observações"
            hint="O que você quer lembrar na mesa. Aparece no cartão da engenhoca."
            value={form.description}
            maxLength={4000}
            multiline
            onChangeText={(description) => setForm({ ...form, description })}
          />
          <Field
            label="Custo para usar (PM, pontos de mana)"
            value={form.cost}
            keyboardType="number-pad"
            onChangeText={(cost) => setForm({ ...form, cost: digits(cost) })}
          />
          <Field
            label="Limite de usos por dia"
            hint="Deixe vazio se não houver limite."
            value={form.limit}
            keyboardType="number-pad"
            onChangeText={(limit) => setForm({ ...form, limit: digits(limit) })}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
            <Button
              label="Salvar engenhoca"
              loading={busy}
              disabled={!form.name.trim() || !form.spell.trim()}
              onPress={() => void submit()}
            />
            <Button
              label="Cancelar"
              variant="ghost"
              disabled={busy}
              onPress={() => setForm(null)}
            />
            {form.entry ? (
              <Button
                label="Excluir"
                variant="danger"
                disabled={busy}
                onPress={() => void remove(form.entry!)}
              />
            ) : null}
          </View>
        </View>
      ) : canEdit ? (
        <Button
          label="Nova engenhoca"
          variant="secondary"
          onPress={() =>
            setForm({ entry: null, name: '', spell: '', cost: '1', limit: '', description: '' })
          }
        />
      ) : null}
    </Card>
  );
}
