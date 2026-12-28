import {
  createCampaignItem,
  deleteCampaignItem,
  getCampaignItem,
  updateCampaignItem,
  type CampaignItem,
} from '@codexveil/database';
import {
  AppError,
  ITEM_CATEGORIES,
  itemCategoryLabels,
  type ItemCategory,
} from '@codexveil/domain';
import { campaignItemSchema, fieldErrorsFrom, type FieldErrors } from '@codexveil/validation';
import { useState } from 'react';
import { useUnsavedDraft } from '@/lib/campaign-nav';
import { Button } from '@/components/ui/button';
import { CheckRow } from '@/components/ui/controls';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { libraryTerms } from './terms';

const COMPARED = [
  'name',
  'category',
  'rarity',
  'requiresAttunement',
  'weight',
  'value',
  'description',
  'visibility',
] as const;

/** Cria (`item` nulo) ou edita um item da campanha. */
export function ItemForm({
  campaignId,
  systemId,
  item,
  onSaved,
  onDeleted,
}: {
  campaignId: string;
  systemId: string;
  item: CampaignItem | null;
  onSaved: (id: string) => void;
  onDeleted?: () => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [form, setForm] = useState({
    name: item?.name ?? '',
    category: item?.category ?? 'gear',
    rarity: item?.rarity ?? '',
    requiresAttunement: item?.requiresAttunement ?? false,
    weight: item?.weight == null ? '' : String(item.weight).replace('.', ','),
    value: item?.value ?? '',
    description: item?.description ?? '',
    revealed: item?.visibility === 'members',
  });
  const markSaved = useUnsavedDraft(form);
  const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }));
  const terms = libraryTerms(systemId);

  const run = async (title: string, task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (cause) {
      toast({ tone: 'danger', title, description: failureMessage(cause) });
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    const weight = form.weight.trim() ? Number(form.weight.trim().replace(',', '.')) : null;
    if (weight !== null && !Number.isFinite(weight)) {
      setErrors({ weight: 'Escreva só o número, como 1,5.' });
      return;
    }
    const parsed = campaignItemSchema.safeParse({
      ...form,
      weight,
      visibility: form.revealed ? 'members' : 'gm',
    });
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error));
      return;
    }
    setErrors({});
    if (form.revealed && item?.visibility !== 'members') {
      const sure = await confirm({
        title: 'Liberar este item para os jogadores?',
        message: 'Ele aparece inteiro na hora na Biblioteca deles, com a descrição.',
        confirmLabel: 'Liberar',
      });
      if (!sure) return;
    }
    await run('O item não foi salvo', async () => {
      const client = getSupabase();
      if (!item) {
        const id = await createCampaignItem(client, campaignId, parsed.data);
        markSaved();
        onSaved(id);
        return;
      }
      const now = await getCampaignItem(client, item.id);
      if (!now) throw new AppError('not_found', 'Este item foi apagado.');
      if (COMPARED.some((key) => now[key] !== item[key])) {
        const mine = await confirm({
          title: 'Este item mudou em outro lugar',
          message:
            'Alguém o salvou depois que você abriu. Gravar o seu por cima apaga a mudança do outro.',
          confirmLabel: 'Gravar o meu',
          cancelLabel: 'Voltar',
          tone: 'danger',
        });
        if (!mine) return;
      }
      await updateCampaignItem(client, item.id, parsed.data);
      markSaved();
      toast({ tone: 'success', title: 'Item salvo.' });
      onSaved(item.id);
    });
  };

  const remove = async () => {
    if (!item) return;
    const sure = await confirm({
      title: `Excluir ${item.name}?`,
      message:
        'O item some da Biblioteca. Quem já tem uma cópia na ficha continua com ela. Não dá para desfazer.',
      confirmLabel: 'Excluir',
      tone: 'danger',
    });
    if (sure)
      await run('Não foi possível excluir', async () => {
        await deleteCampaignItem(getSupabase(), item.id);
        onDeleted?.();
      });
  };

  return (
    <Card>
      <AppText variant="heading">{item ? 'Editar item' : 'Novo item'}</AppText>
      <AppText variant="small">{terms.itemHint}</AppText>
      <Field
        label="Nome"
        value={form.name}
        maxLength={120}
        error={errors.name}
        onChangeText={(name) => set({ name })}
      />
      <PickerField
        label="Tipo de item"
        value={form.category}
        options={ITEM_CATEGORIES.map((category) => ({
          value: category,
          label: itemCategoryLabels[category],
        }))}
        onChange={(category) => set({ category: category as ItemCategory })}
      />
      <Field
        label="Raridade"
        hint={terms.rarity.hint}
        placeholder={terms.rarity.example}
        value={form.rarity}
        maxLength={60}
        error={errors.rarity}
        onChangeText={(rarity) => set({ rarity })}
      />
      <Field
        label="Valor"
        hint={terms.value.hint}
        placeholder={terms.value.example}
        value={form.value}
        maxLength={60}
        error={errors.value}
        onChangeText={(value) => set({ value })}
      />
      <Field
        label="Peso"
        hint="Só o número. Opcional."
        value={form.weight}
        keyboardType="decimal-pad"
        maxLength={9}
        error={errors.weight}
        onChangeText={(weight) => set({ weight })}
      />
      <Field
        label="Descrição"
        hint="Os jogadores leem este texto quando o item é liberado."
        value={form.description}
        multiline
        maxLength={8000}
        error={errors.description}
        onChangeText={(description) => set({ description })}
      />
      {systemId === 'dnd5e' || form.requiresAttunement ? (
        <CheckRow
          label="Exige sintonia"
          description="O personagem precisa se ligar ao item num descanso curto para usar a magia dele. Cada um mantém até três."
          checked={form.requiresAttunement}
          onChange={(requiresAttunement) => set({ requiresAttunement })}
        />
      ) : null}
      <CheckRow
        label="Liberado aos jogadores"
        description="Desmarcado, só você vê."
        checked={form.revealed}
        onChange={(revealed) => set({ revealed })}
      />
      <Button
        label={item ? 'Salvar item' : 'Criar item'}
        loading={busy}
        onPress={() => void submit()}
      />
      {item ? (
        <Button
          label="Excluir item"
          variant="danger"
          disabled={busy}
          onPress={() => void remove()}
        />
      ) : null}
    </Card>
  );
}
