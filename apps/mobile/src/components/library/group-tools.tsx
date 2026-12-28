import {
  addLibraryEntry,
  createLibraryFolder,
  deleteLibraryFolder,
  removeLibraryEntry,
  updateLibraryFolder,
  type LibraryFolder,
} from '@codexveil/database';
import { FolderPlus, Pencil, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { PickerSheet } from '@/components/ui/picker';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

/** Registro da Biblioteca que pode entrar num grupo. */
export interface GroupItem {
  id: string;
  name: string;
  ref: 'creatureId' | 'characterId' | 'itemId';
}

function useRun(onChanged: () => void) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return {
    busy,
    run: async (title: string, task: () => Promise<unknown>): Promise<boolean> => {
      setBusy(true);
      try {
        await task();
        onChanged();
        return true;
      } catch (cause) {
        toast({ tone: 'danger', title, description: failureMessage(cause) });
        return false;
      } finally {
        setBusy(false);
      }
    },
  };
}

function NameForm({
  initial,
  saveLabel,
  busy,
  onSave,
  onCancel,
}: {
  initial: string;
  saveLabel: string;
  busy: boolean;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial);
  useUnsavedWork(name.trim() !== initial.trim());
  return (
    <View style={{ gap: spacing[2] }}>
      <Field label="Nome do grupo" value={name} maxLength={80} autoFocus onChangeText={setName} />
      <View style={{ flexDirection: 'row', gap: spacing[2] }}>
        <Button label="Cancelar" variant="ghost" onPress={onCancel} style={{ flex: 1 }} />
        <Button
          label={saveLabel}
          loading={busy}
          disabled={!name.trim()}
          onPress={() => onSave(name)}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

export function NewGroup({ campaignId, onChanged }: { campaignId: string; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const { busy, run } = useRun(onChanged);
  if (!open)
    return (
      <Button
        label="Novo grupo"
        variant="secondary"
        icon={<FolderPlus size={16} color={colors.fg} />}
        onPress={() => setOpen(true)}
      />
    );
  return (
    <NameForm
      initial=""
      saveLabel="Criar grupo"
      busy={busy}
      onCancel={() => setOpen(false)}
      onSave={(name) =>
        void run('O grupo não foi criado', () =>
          createLibraryFolder(getSupabase(), campaignId, { kind: 'grupo', name }),
        ).then((done) => {
          if (done) setOpen(false);
        })
      }
    />
  );
}

/** Pôr, tirar, renomear e excluir. Num grupo, o registro sai do grupo em que estava. */
export function GroupTools({
  group,
  items,
  onChanged,
}: {
  group: LibraryFolder;
  items: readonly GroupItem[];
  onChanged: () => void;
}) {
  const confirm = useConfirm();
  const { busy, run } = useRun(onChanged);
  const [mode, setMode] = useState<'add' | 'remove' | 'rename' | null>(null);
  const entryOf = (item: GroupItem) => group.entries.find((entry) => entry[item.ref] === item.id);
  const options = items
    .filter((item) => (mode === 'remove' ? entryOf(item) : !entryOf(item)))
    .map((item) => ({ value: item.id, label: item.name }));

  const pick = (id: string) => {
    const item = items.find((entry) => entry.id === id);
    const action = mode;
    setMode(null);
    if (!item) return;
    void run('O grupo não mudou', async () => {
      const entry = entryOf(item);
      if (action === 'remove' && entry) await removeLibraryEntry(getSupabase(), entry.id);
      else if (action === 'add')
        await addLibraryEntry(getSupabase(), group, { [item.ref]: item.id });
    });
  };
  const remove = async () => {
    const sure = await confirm({
      title: `Excluir o grupo ${group.name}?`,
      message: 'Só o grupo some. O que está nele continua na Biblioteca, sem grupo.',
      confirmLabel: 'Excluir grupo',
      tone: 'danger',
    });
    if (sure)
      await run('O grupo não foi excluído', () => deleteLibraryFolder(getSupabase(), group.id));
  };

  if (mode === 'rename')
    return (
      <NameForm
        initial={group.name}
        saveLabel="Salvar nome"
        busy={busy}
        onCancel={() => setMode(null)}
        onSave={(name) =>
          void run('O nome não mudou', () =>
            updateLibraryFolder(getSupabase(), group.id, { name }),
          ).then((done) => {
            if (done) setMode(null);
          })
        }
      />
    );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
      <Button
        label="Colocar aqui"
        variant="secondary"
        loading={busy}
        onPress={() => setMode('add')}
      />
      {group.entries.length ? (
        <Button
          label="Tirar do grupo"
          variant="secondary"
          disabled={busy}
          onPress={() => setMode('remove')}
        />
      ) : null}
      <Button
        label="Renomear"
        variant="ghost"
        disabled={busy}
        icon={<Pencil size={16} color={colors.fgSecondary} />}
        onPress={() => setMode('rename')}
      />
      <Button
        label="Excluir"
        accessibilityLabel={`Excluir o grupo ${group.name}`}
        variant="ghost"
        disabled={busy}
        icon={<Trash2 size={16} color={colors.fgSecondary} />}
        onPress={() => void remove()}
      />
      <PickerSheet
        visible={mode !== null}
        title={mode === 'remove' ? `Tirar de ${group.name}` : `Colocar em ${group.name}`}
        hint={
          options.length
            ? mode === 'remove'
              ? undefined
              : 'Se já estiver em outro grupo, ele muda para este.'
            : 'Nada para escolher aqui.'
        }
        options={options}
        onSelect={pick}
        onClose={() => setMode(null)}
      />
    </View>
  );
}
