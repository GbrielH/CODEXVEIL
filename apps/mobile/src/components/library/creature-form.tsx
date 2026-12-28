import {
  createCreature,
  deleteCreature,
  getCreature,
  setCreatureRevealedStats,
  updateCreature,
  updateCreatureGmData,
  type CreatureDetail,
} from '@codexveil/database';
import { AppError, TOKEN_SIZES, tokenSizeLabels, type TokenSize } from '@codexveil/domain';
import { parseDnd5eStatBlock, type Dnd5eStatBlock } from '@codexveil/rpg-systems/dnd5e';
import {
  creatureGmDataSchema,
  creatureSchema,
  fieldErrorsFrom,
  type FieldErrors,
} from '@codexveil/validation';
import { useRef, useState } from 'react';
import { useUnsavedDraft } from '@/lib/campaign-nav';
import { Keyboard } from 'react-native';
import { Button } from '@/components/ui/button';
import { CheckRow, Chip, ChipRow } from '@/components/ui/controls';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { revealGroupsFor } from './reveal-groups';
import { StatBlockEditor } from './stat-block';
import { libraryTerms } from './terms';

type Kind = 'npc' | 'monster';

const REVEAL_CONFIRM = {
  title: 'Liberar para os jogadores?',
  message:
    'Nome, foto e descrição aparecem na hora na Biblioteca deles. Números, notas e segredos continuam só seus.',
  confirmLabel: 'Liberar',
} as const;

const OVERWRITE = {
  title: 'Este registro mudou em outro lugar',
  message:
    'Alguém salvou esta ficha depois que você a abriu. Gravar o seu por cima apaga a mudança do outro. Para ver o que mudou, volte e puxe a tela para baixo.',
  confirmLabel: 'Gravar o meu',
  cancelLabel: 'Voltar',
  tone: 'danger',
} as const;

function useSave() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return {
    busy,
    save: async (title: string, task: () => Promise<void>) => {
      setBusy(true);
      try {
        await task();
      } catch (cause) {
        toast({ tone: 'danger', title, description: failureMessage(cause) });
      } finally {
        setBusy(false);
      }
    },
  };
}

/** NPC ou inimigo novo, com a ficha básica (o que o site pede no cadastro). */
export function NewCreature({
  campaignId,
  systemId,
  kind: initialKind,
  onCreated,
}: {
  campaignId: string;
  systemId: string;
  kind: Kind;
  onCreated: (id: string) => void;
}) {
  const [kind, setKind] = useState<Kind>(initialKind);
  const [form, setForm] = useState({ name: '', subtitle: '', size: '' });
  useUnsavedDraft({ kind, form });
  const [errors, setErrors] = useState<FieldErrors>({});
  const { busy, save } = useSave();
  const labels = tokenSizeLabels(systemId);

  const create = () => {
    const parsed = creatureSchema.safeParse({ ...form, kind, description: '', visibility: 'gm' });
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error));
      return;
    }
    setErrors({});
    void save('O registro não foi criado', async () =>
      onCreated(await createCreature(getSupabase(), campaignId, parsed.data)),
    );
  };

  return (
    <Card>
      <AppText variant="muted">
        Nasce oculto: só você vê até liberar. Descrição, foto e números vêm na próxima tela.
      </AppText>
      <ChipRow>
        <Chip label="NPC" selected={kind === 'npc'} onPress={() => setKind('npc')} />
        <Chip
          label={libraryTerms(systemId).monster}
          selected={kind === 'monster'}
          onPress={() => setKind('monster')}
        />
      </ChipRow>
      <Field
        label="Nome"
        value={form.name}
        maxLength={80}
        error={errors.name}
        onChangeText={(name) => setForm((current) => ({ ...current, name }))}
      />
      <Field
        label="Descrição curta"
        hint="Aparece embaixo do nome. Opcional."
        value={form.subtitle}
        maxLength={80}
        error={errors.subtitle}
        onChangeText={(subtitle) => setForm((current) => ({ ...current, subtitle }))}
      />
      <PickerField
        label="Tamanho no mapa"
        value={form.size}
        options={TOKEN_SIZES.map((size) => ({ value: size, label: labels[size] }))}
        onChange={(size) => setForm((current) => ({ ...current, size }))}
      />
      {errors.size ? (
        <AppText variant="small" style={{ color: '#EC9384' }}>
          {errors.size}
        </AppText>
      ) : null}
      <Button label="Criar registro" loading={busy} onPress={create} />
      <AppText variant="small">
        A ficha completa, que sobe de nível como a dos jogadores, é criada no site.
      </AppText>
    </Card>
  );
}

/** Tudo o que o mestre muda num registro da Biblioteca. */
export function CreatureEditor({
  systemId,
  creature,
  onSaved,
  onDeleted,
}: {
  systemId: string;
  creature: CreatureDetail;
  onSaved: () => void;
  onDeleted: () => void;
}) {
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const remove = async () => {
    const sure = await confirm({
      title: `Excluir ${creature.name}?`,
      message:
        'O registro some da Biblioteca, para você e para os jogadores. Não dá para desfazer.',
      confirmLabel: 'Excluir',
      tone: 'danger',
    });
    if (sure)
      await save('Não foi possível excluir', async () => {
        await deleteCreature(getSupabase(), creature.id);
        onDeleted();
      });
  };
  return (
    <>
      {/* Cada bloco só recomeça quando os campos dele mudam no banco: salvar um não apaga o que
          foi escrito e ainda não salvo no outro. */}
      <Profile
        key={JSON.stringify([
          'perfil',
          creature.name,
          creature.subtitle,
          creature.description,
          creature.size,
          creature.visibility,
        ])}
        systemId={systemId}
        creature={creature}
        onSaved={onSaved}
      />
      {creature.gm ? (
        <GmData
          key={JSON.stringify(['mestre', creature.gm])}
          systemId={systemId}
          creature={creature}
          gm={creature.gm}
          onSaved={onSaved}
        />
      ) : null}
      <RevealParts systemId={systemId} creature={creature} onSaved={onSaved} />
      <Button
        label="Excluir registro"
        variant="danger"
        loading={busy}
        onPress={() => void remove()}
      />
    </>
  );
}

function Profile({
  systemId,
  creature,
  onSaved,
}: {
  systemId: string;
  creature: CreatureDetail;
  onSaved: () => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [form, setForm] = useState({
    name: creature.name,
    subtitle: creature.subtitle,
    description: creature.description,
    size: creature.size,
    revealed: creature.visibility === 'members',
  });
  const markSaved = useUnsavedDraft(form);
  const labels = tokenSizeLabels(systemId);

  const submit = async () => {
    const parsed = creatureSchema.safeParse({
      ...form,
      kind: creature.kind,
      visibility: form.revealed ? 'members' : 'gm',
    });
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error));
      return;
    }
    setErrors({});
    if (form.revealed && creature.visibility === 'gm' && !(await confirm(REVEAL_CONFIRM))) return;
    await save('O perfil não foi salvo', async () => {
      const client = getSupabase();
      const now = await getCreature(client, creature.id, false);
      if (!now) throw new AppError('not_found', 'Este registro foi apagado.');
      const changed = (['name', 'subtitle', 'description', 'visibility', 'size'] as const).some(
        (key) => now[key] !== creature[key],
      );
      if (changed && !(await confirm(OVERWRITE))) return;
      await updateCreature(client, creature.id, parsed.data);
      markSaved();
      toast({ tone: 'success', title: 'Perfil salvo.' });
      onSaved();
    });
  };

  return (
    <Card>
      <AppText variant="heading">Perfil público</AppText>
      <AppText variant="small">O que os jogadores veem depois que você libera o registro.</AppText>
      <Field
        label="Nome"
        value={form.name}
        maxLength={80}
        error={errors.name}
        onChangeText={(name) => setForm((current) => ({ ...current, name }))}
      />
      <Field
        label="Descrição curta"
        value={form.subtitle}
        maxLength={80}
        error={errors.subtitle}
        onChangeText={(subtitle) => setForm((current) => ({ ...current, subtitle }))}
      />
      <Field
        label="Descrição"
        value={form.description}
        multiline
        maxLength={4000}
        error={errors.description}
        onChangeText={(description) => setForm((current) => ({ ...current, description }))}
      />
      {systemId === 'dnd5e' ? null : (
        <PickerField
          label="Tamanho no mapa"
          value={form.size}
          options={TOKEN_SIZES.map((size) => ({ value: size, label: labels[size] }))}
          onChange={(size) => setForm((current) => ({ ...current, size: size as TokenSize }))}
        />
      )}
      <CheckRow
        label="Liberado aos jogadores"
        description="Só nome, foto e descrição. Números, notas e segredos continuam seus."
        checked={form.revealed}
        onChange={(revealed) => setForm((current) => ({ ...current, revealed }))}
      />
      <Button label="Salvar perfil" loading={busy} onPress={() => void submit()} />
    </Card>
  );
}

function GmData({
  systemId,
  creature,
  gm,
  onSaved,
}: {
  systemId: string;
  creature: CreatureDetail;
  gm: NonNullable<CreatureDetail['gm']>;
  onSaved: () => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const [notes, setNotes] = useState(gm.notes);
  const [secrets, setSecrets] = useState(gm.secrets);
  const [stats, setStats] = useState<Dnd5eStatBlock | null>(() => {
    if (systemId !== 'dnd5e') return null;
    try {
      return parseDnd5eStatBlock(gm.stats);
    } catch {
      return null;
    }
  });
  const [statsOpen, setStatsOpen] = useState(false);
  const markSaved = useUnsavedDraft({ notes, secrets, stats });
  // O botão lê daqui: assim o último número digitado entra mesmo sem nova renderização.
  const latest = useRef(stats);
  const statsChanged = useRef(false);
  const change = (next: Dnd5eStatBlock) => {
    latest.current = next;
    statsChanged.current = true;
    setStats(next);
  };

  const submit = async () => {
    Keyboard.dismiss();
    await new Promise((resolve) => setTimeout(resolve, 80));
    const parsed = creatureGmDataSchema.safeParse({ notes, secrets });
    if (!parsed.success) {
      toast({ tone: 'danger', title: Object.values(fieldErrorsFrom(parsed.error))[0] ?? '' });
      return;
    }
    await save('Os dados do mestre não foram salvos', async () => {
      const client = getSupabase();
      const now = await getCreature(client, creature.id, true);
      if (!now?.gm) throw new AppError('not_found', 'Este registro foi apagado.');
      const changed =
        now.gm.notes !== gm.notes ||
        now.gm.secrets !== gm.secrets ||
        (statsChanged.current && JSON.stringify(now.gm.stats) !== JSON.stringify(gm.stats));
      if (changed && !(await confirm(OVERWRITE))) return;
      await updateCreatureGmData(client, creature.id, {
        ...parsed.data,
        // Sem mexer nos números aqui, vão os que estão no banco agora.
        stats: statsChanged.current && latest.current ? latest.current : now.gm.stats,
      });
      markSaved();
      toast({ tone: 'success', title: 'Dados do mestre salvos.' });
      onSaved();
    });
  };

  return (
    <Card>
      <AppText variant="heading">Só você vê</AppText>
      <Field
        label="Notas do mestre"
        value={notes}
        multiline
        maxLength={8000}
        onChangeText={setNotes}
      />
      <Field
        label="Segredos"
        value={secrets}
        multiline
        maxLength={8000}
        onChangeText={setSecrets}
      />
      {stats ? (
        <Button
          label={statsOpen ? 'Fechar os números' : 'Editar os números da ficha'}
          variant="secondary"
          onPress={() => setStatsOpen((open) => !open)}
        />
      ) : null}
      {stats && statsOpen ? <StatBlockEditor value={stats} onChange={change} /> : null}
      <Button label="Salvar dados do mestre" loading={busy} onPress={() => void submit()} />
    </Card>
  );
}

function RevealParts({
  systemId,
  creature,
  onSaved,
}: {
  systemId: string;
  creature: CreatureDetail;
  onSaved: () => void;
}) {
  const groups = revealGroupsFor(systemId);
  const { busy, save } = useSave();
  if (!groups.length) return null;
  const on = (keys: string[]) => keys.every((key) => creature.revealedStats.includes(key));
  const toggle = (keys: string[]) =>
    void save('Não foi possível salvar', async () => {
      const client = getSupabase();
      // Parte do que está no banco agora: outro mestre pode ter liberado algo no site.
      const now = await getCreature(client, creature.id, false);
      if (!now) throw new AppError('not_found', 'Este registro foi apagado.');
      const next = new Set(now.revealedStats);
      const release = !on(keys);
      for (const key of keys) {
        if (release) next.add(key);
        else next.delete(key);
      }
      await setCreatureRevealedStats(client, creature.id, [...next]);
      onSaved();
    });
  return (
    <Card>
      <AppText variant="heading">O que os jogadores veem da ficha</AppText>
      <AppText variant="small">
        {creature.visibility === 'members'
          ? 'Marque a parte que o grupo já descobriu. Eles veem na hora.'
          : 'Este registro está oculto: as partes marcadas só aparecem depois que você o liberar.'}
      </AppText>
      {groups.map((group) => (
        <CheckRow
          key={group.id}
          label={group.label}
          checked={on(group.keys)}
          disabled={busy}
          onChange={() => toggle(group.keys)}
        />
      ))}
    </Card>
  );
}
