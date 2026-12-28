import {
  createCampaignNote,
  deleteCampaignNote,
  getCampaign,
  listCampaignNotes,
  setCampaignNotePinned,
  signedMediaUrls,
  updateCampaignNote,
  type CampaignNote,
} from '@codexveil/database';
import type { ContentVisibility } from '@codexveil/domain';
import { fieldErrorsFrom, noteSchema, type FieldErrors } from '@codexveil/validation';
import { useLocalSearchParams } from 'expo-router';
import { Lock, Pencil, Pin, PinOff, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { Button, IconButton } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { AppText, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { failureMessage } from '@/lib/errors';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

interface NoteForm {
  id: string | null;
  version: number;
  title: string;
  body: string;
  visibility: ContentVisibility;
  isPinned: boolean;
}

const emptyForm: NoteForm = {
  id: null,
  version: 1,
  title: '',
  body: '',
  visibility: 'author',
  isPinned: false,
};

/** Quem lê a anotação. O jogador nunca recebe as de mestre (nem o título). */
const noteSeal = (note: CampaignNote) => (note.visibility === 'gm' ? 'Lore do mestre' : 'Só você');

/** Anotações da campanha: pessoais e, para os mestres, a lore e os segredos. */
export default function NotesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState<NoteForm | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const supabase = getSupabase();
    const campaign = await getCampaign(supabase, id, userId);
    if (!campaign) return null;
    const notes = await listCampaignNotes(supabase, campaign.id);
    // Imagens das anotações (feitas no site): endereços assinados para mostrar no app.
    const images = await signedMediaUrls(
      supabase,
      notes.map((note) => note.imagePath),
    );
    return { campaign, notes, images };
  }, `${id}:${userId}`);
  const saved = form?.id ? data?.notes.find((note) => note.id === form.id) : null;
  const work = useUnsavedWork(
    form !== null &&
      (form.title.trim() !== (saved?.title ?? '').trim() ||
        form.body.trim() !== (saved?.body ?? '').trim()),
  );

  const replaceForm = async (next: NoteForm | null) => {
    if (busy || (work && !(await work.canLeave(confirm)))) return;
    setErrors({});
    setForm(next);
  };

  if (loading) return <LoadingState />;
  if (error && !data)
    return (
      <Screen theme={theme}>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  if (!data) {
    return (
      <Screen theme={theme}>
        <EmptyState
          title="Campanha não encontrada"
          description="Ela não existe ou você não participa dela."
        />
      </Screen>
    );
  }
  const { campaign, notes } = data;
  const canWrite = campaign.status === 'active';
  // O jogador não recebe a lore (o banco nem devolve o título) nem vê que a área existe.
  const isGm = campaign.role === 'gm';
  const lore = isGm ? notes.filter((note) => note.visibility === 'gm') : [];
  const personal = notes.filter((note) => note.visibility !== 'gm');

  const save = async () => {
    if (!form) return;
    const parsed = noteSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      if (form.id) await updateCampaignNote(getSupabase(), form.id, form.version, parsed.data);
      else await createCampaignNote(getSupabase(), campaign.id, parsed.data);
      toast({ tone: 'success', title: 'Anotação salva.' });
      setForm(null);
      reload();
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'A anotação não foi salva',
        description: failureMessage(cause),
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (note: CampaignNote) => {
    const ok = await confirm({
      title: `Excluir “${note.title}”?`,
      message:
        note.visibility === 'gm'
          ? 'A anotação será apagada para todos os mestres. Os jogadores nunca a viram.'
          : 'A anotação será apagada. Ela é só sua: ninguém mais a via.',
      confirmLabel: 'Excluir',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteCampaignNote(getSupabase(), note.id);
      reload();
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'A anotação não foi excluída',
        description: failureMessage(cause),
      });
    }
  };

  const renderNote = (note: CampaignNote) => {
    const mine = note.authorId === userId;
    const canEdit = canWrite && mine;
    return (
      <Card key={note.id}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
          {note.isPinned ? <Pin size={14} color={colors.fgAccent} /> : null}
          <AppText variant="heading" style={{ flex: 1 }}>
            {note.title}
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
          {/* Selo de privacidade: só quem escreveu lê; a lore é dos mestres da campanha. */}
          <Lock size={12} color={colors.fgMuted} accessibilityLabel={noteSeal(note)} />
          <AppText variant="small" style={{ color: colors.fgMuted, flex: 1 }}>
            {noteSeal(note)}
          </AppText>
          {mine && canWrite ? (
            <IconButton
              icon={
                note.isPinned ? (
                  <PinOff size={16} color={colors.fgAccent} />
                ) : (
                  <Pin size={16} color={colors.fgSecondary} />
                )
              }
              accessibilityLabel={
                note.isPinned ? `Desafixar ${note.title}` : `Fixar ${note.title} no topo`
              }
              onPress={() =>
                void setCampaignNotePinned(getSupabase(), note, userId, !note.isPinned)
                  .then(reload)
                  .catch((cause: unknown) =>
                    toast({
                      tone: 'danger',
                      title: 'Não foi possível fixar',
                      description: failureMessage(cause),
                    }),
                  )
              }
            />
          ) : null}
          {canEdit ? (
            <>
              <IconButton
                icon={<Pencil size={16} color={colors.fgSecondary} />}
                accessibilityLabel={`Editar ${note.title}`}
                disabled={busy || form?.id === note.id}
                onPress={() =>
                  void replaceForm({
                    id: note.id,
                    version: note.version,
                    title: note.title,
                    body: note.body,
                    visibility: note.visibility,
                    isPinned: note.isPinned,
                  })
                }
              />
              <IconButton
                icon={<Trash2 size={16} color={colors.fgSecondary} />}
                accessibilityLabel={`Excluir ${note.title}`}
                onPress={() => void remove(note)}
              />
            </>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <AppText variant="small">por {mine ? 'você' : note.authorName}</AppText>
        </View>
        {note.imagePath && data.images[note.imagePath] ? (
          <Image
            source={{ uri: data.images[note.imagePath] }}
            accessibilityLabel={`Imagem da anotação ${note.title}`}
            resizeMode="contain"
            style={{
              width: '100%',
              aspectRatio: 4 / 3,
              borderRadius: 10,
              backgroundColor: colors.sunken,
            }}
          />
        ) : null}
        {note.body ? <AppText variant="serif">{note.body}</AppText> : null}
      </Card>
    );
  };

  return (
    <Screen theme={theme} refreshing={refreshing} onRefresh={reload}>
      <CampaignHeader title="Anotações" campaign={campaign.name} theme={theme} />
      {canWrite ? (
        form ? (
          <Card>
            <AppText variant="heading">
              {`${form.id ? 'Editar' : 'Nova'} ${form.visibility === 'gm' ? 'lore do mestre' : 'anotação'}`}
            </AppText>
            <Field
              label="Título"
              value={form.title}
              maxLength={120}
              editable={!busy}
              onChangeText={(title) => setForm({ ...form, title })}
              error={errors.title}
            />
            <Field
              label="Texto"
              value={form.body}
              multiline
              maxLength={20000}
              editable={!busy}
              onChangeText={(body) => setForm({ ...form, body })}
              error={errors.body}
            />
            <AppText variant="small">
              {form.visibility === 'gm'
                ? 'Só os mestres desta campanha leem.'
                : 'Só você lê suas anotações.'}
            </AppText>
            <View style={{ flexDirection: 'row', gap: spacing[2] }}>
              <Button
                label="Cancelar"
                variant="ghost"
                disabled={busy}
                onPress={() => void replaceForm(null)}
                style={{ flex: 1 }}
              />
              <Button
                label="Salvar"
                loading={busy}
                onPress={() => void save()}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        ) : (
          <View style={{ gap: spacing[2] }}>
            <Button
              label="Nova anotação"
              variant="secondary"
              icon={<Plus size={16} color={colors.fg} />}
              onPress={() => setForm(emptyForm)}
            />
            {isGm ? (
              <Button
                label="Nova lore do mestre"
                variant="secondary"
                icon={<Lock size={16} color={colors.fg} />}
                onPress={() => setForm({ ...emptyForm, visibility: 'gm' })}
              />
            ) : null}
          </View>
        )
      ) : null}
      {!isGm && notes.length === 0 ? (
        <EmptyState
          title="Nenhuma anotação"
          description="Registre pistas, nomes e decisões da mesa."
        />
      ) : null}
      {isGm ? (
        <>
          <AppText variant="heading">Lore e segredos do mestre</AppText>
          <AppText variant="small">Só os mestres desta campanha veem esta parte.</AppText>
          {lore.length ? (
            lore.map(renderNote)
          ) : (
            <AppText variant="muted">Nenhuma lore escrita ainda.</AppText>
          )}
          <AppText variant="heading">Minhas anotações</AppText>
        </>
      ) : null}
      {personal.map(renderNote)}
      {isGm && !personal.length ? (
        <AppText variant="muted">
          Nenhuma anotação sua ainda. Só você lê o que escrever aqui.
        </AppText>
      ) : null}
    </Screen>
  );
}
