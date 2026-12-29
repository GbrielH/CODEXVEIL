import { campEventLabel, changeCamp, getCamp, type CampaignCamp } from '@codexveil/database';
import {
  CAMP_ACCESS,
  CAMP_AREAS,
  CAMP_EMPTY,
  CAMP_LIMITS,
  campEditAction,
  campEditError,
  campImage,
  campMaterial,
  campMissing,
  campProgress,
  type CampAction,
  type CampArea,
  type CampMaterial,
  type CampNode,
} from '@codexveil/rpg-systems/som-das-seis';
import { useLocalSearchParams } from 'expo-router';
import { Check, Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { CampMap, campIcons } from '@/components/campaign/camp-map';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { AppText, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { useAsyncData, useRealtimeRefresh } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase, siteUrl } from '@/lib/supabase';
import { colors } from '@/lib/theme';

function QuantityField({
  label,
  value,
  update,
}: {
  label: string;
  value: number;
  update: (quantity: number) => void;
}) {
  return (
    <View style={styles.flex}>
      <Field
        label={label}
        keyboardType="number-pad"
        maxLength={3}
        value={Number.isNaN(value) ? '' : String(value)}
        onChangeText={(text) => {
          if (/^\d{0,3}$/.test(text)) update(text === '' ? Number.NaN : Number(text));
        }}
      />
    </View>
  );
}

function CampEditor({
  draft,
  setDraft,
  stale,
  busy,
  save,
}: {
  draft: CampArea;
  setDraft: (area: CampArea | null) => void;
  stale: boolean;
  busy: boolean;
  save: () => void;
}) {
  const error = campEditError(draft);

  function update(index: number, patch: Partial<CampMaterial>) {
    setDraft({
      ...draft,
      items: draft.items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    });
  }

  return (
    <View style={styles.stack} pointerEvents={busy ? 'none' : 'auto'}>
      <Field
        label="O que esta reforma traz"
        multiline
        numberOfLines={5}
        maxLength={CAMP_LIMITS.text}
        value={draft.text}
        onChangeText={(text) => setDraft({ ...draft, text })}
      />
      {draft.items.map((item, index) => (
        <Card key={index}>
          <AppText variant="heading">Material {index + 1}</AppText>
          <Field
            label="Nome"
            maxLength={CAMP_LIMITS.name}
            value={item.name}
            onChangeText={(name) => update(index, { name })}
          />
          <View style={styles.row}>
            <QuantityField
              label="Tem"
              value={item.have}
              update={(have) => update(index, { have })}
            />
            <QuantityField
              label="Precisa"
              value={item.need}
              update={(need) => update(index, { need })}
            />
          </View>
          <Field
            label="Dica quando faltar"
            maxLength={CAMP_LIMITS.hint}
            value={item.hint}
            onChangeText={(hint) => update(index, { hint })}
          />
          <Button
            label="Remover material"
            variant="ghost"
            onPress={() => setDraft({ ...draft, items: draft.items.filter((_, i) => i !== index) })}
          />
        </Card>
      ))}
      <Button
        label="Adicionar material"
        variant="secondary"
        disabled={draft.items.length >= CAMP_LIMITS.items}
        onPress={() => setDraft({ ...draft, items: [...draft.items, campMaterial()] })}
      />
      {stale || error ? (
        <AppText accessibilityRole="alert" style={styles.warning}>
          {stale ? 'A área mudou. Cancele a edição e abra a ficha atualizada.' : error}
        </AppText>
      ) : null}
      <Button
        label="Salvar ficha"
        disabled={Boolean(error) || stale || busy}
        loading={busy}
        onPress={save}
      />
      <Button label="Cancelar" variant="secondary" disabled={busy} onPress={() => setDraft(null)} />
    </View>
  );
}

function MaterialSheet({ node }: { node: CampNode }) {
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [ratio, setRatio] = useState(1);
  const path = campImage(node);
  if (!path || failed) return null;
  const uri = `${siteUrl}${path}`;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ampliar ficha de materiais de ${node.name}`}
        onPress={() => setZoom(true)}
        style={styles.sheet}
      >
        <Image
          source={{ uri }}
          resizeMode="contain"
          onError={() => setFailed(true)}
          onLoad={({ nativeEvent }) => {
            const { width, height } = nativeEvent.source;
            if (width > 0 && height > 0) setRatio(width / height);
          }}
          style={styles.preview}
        />
        <AppText variant="muted">Toque para ampliar</AppText>
      </Pressable>
      <Modal visible={zoom} animationType="none" onRequestClose={() => setZoom(false)}>
        <Screen scroll={false} edges={['top', 'bottom']}>
          <Button label="Voltar à reforma" variant="secondary" onPress={() => setZoom(false)} />
          <AppText variant="muted">Arraste a ficha para ver os detalhes.</AppText>
          <ScrollView style={styles.flex} nestedScrollEnabled>
            <ScrollView horizontal nestedScrollEnabled>
              <Image
                source={{ uri }}
                accessibilityLabel={`Ficha de ${node.name}`}
                resizeMode="contain"
                style={{ width: 960, height: 960 / ratio }}
                onError={() => {
                  setZoom(false);
                  setFailed(true);
                }}
              />
            </ScrollView>
          </ScrollView>
        </Screen>
      </Modal>
    </>
  );
}

function CampAreaPanel({
  camp,
  node,
  close,
  send,
  busy,
  message,
}: {
  camp: CampaignCamp;
  node: CampNode;
  close: () => void;
  send: (action: CampAction) => Promise<boolean>;
  busy: boolean;
  message: string;
}) {
  const [draft, setDraft] = useState<CampArea | null>(null);
  const theme = useCampaignTheme(camp.campaignId);
  const value = camp.areas[node.id];
  const progress = campProgress(value);
  const canEdit = camp.isGm && camp.active;
  const canMark = camp.active && (camp.isGm || camp.playersEnabled);
  useUnsavedWork(draft !== null);

  function dismiss() {
    if (busy) return;
    if (!draft) {
      close();
      return;
    }
    Alert.alert('Descartar alterações?', 'A ficha ainda não foi salva.', [
      { text: 'Continuar editando', style: 'cancel' },
      { text: 'Descartar', style: 'destructive', onPress: close },
    ]);
  }

  function mark(index: number, delta: -1 | 1) {
    void send({ action: 'mark', area: node.id, index, delta, edition: value.edition });
  }

  function finish() {
    const title = value.done ? 'Desfazer reforma?' : 'Fazer a reforma?';
    const body = value.done
      ? `A área ${node.name} voltará a ficar disponível. Os materiais serão mantidos.`
      : `Confirmar a reforma de ${node.name}?`;
    Alert.alert(title, body, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: value.done ? 'Desfazer' : 'Reformar',
        onPress: () => {
          void send({
            action: value.done ? 'undo' : 'finish',
            area: node.id,
            version: value.version,
          });
        },
      },
    ]);
  }

  return (
    <Modal visible animationType="none" onRequestClose={dismiss}>
      <Screen theme={theme} edges={['top', 'bottom']}>
        <View style={styles.row}>
          <AppText variant="title" style={styles.flex}>
            {node.name}
          </AppText>
          <Button label="Fechar" variant="secondary" disabled={busy} onPress={dismiss} />
        </View>
        {message ? (
          <AppText accessibilityRole="alert" style={styles.warning}>
            {message}
          </AppText>
        ) : null}
        {draft && canEdit ? (
          <CampEditor
            draft={draft}
            setDraft={setDraft}
            stale={draft.version !== value.version}
            busy={busy}
            save={() => {
              void send(campEditAction(node.id, draft)).then((ok) => {
                if (ok) setDraft(null);
              });
            }}
          />
        ) : (
          <>
            <AppText variant="heading" accessibilityLiveRegion="polite">
              {progress.state}
            </AppText>
            <Card>
              <AppText variant="heading">O que esta reforma traz</AppText>
              <AppText>{value.text || 'O mestre ainda não descreveu esta reforma.'}</AppText>
            </Card>
            <AppText variant="heading">Materiais · tem / precisa</AppText>
            {!value.items.length ? <AppText>{CAMP_EMPTY}</AppText> : null}
            {value.items.map((item, index) => {
              const missing = campMissing(item);
              return (
                <Card key={index}>
                  <AppText variant="heading">{item.name}</AppText>
                  <View style={styles.row}>
                    {canMark && !value.done ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Diminuir ${item.name}`}
                        accessibilityState={{ disabled: busy || item.have === 0 }}
                        disabled={busy || item.have === 0}
                        onPress={() => mark(index, -1)}
                        style={[styles.step, (busy || !item.have) && styles.disabled]}
                      >
                        <Minus size={22} color={colors.fg} />
                      </Pressable>
                    ) : null}
                    <AppText
                      variant="number"
                      style={styles.quantity}
                      accessibilityLabel={`${item.have} de ${item.need}`}
                    >
                      {item.have} / {item.need}
                    </AppText>
                    {canMark && !value.done ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Aumentar ${item.name}`}
                        accessibilityState={{ disabled: busy || item.have >= item.need }}
                        disabled={busy || item.have >= item.need}
                        onPress={() => mark(index, 1)}
                        style={[styles.step, (busy || item.have >= item.need) && styles.disabled]}
                      >
                        <Plus size={22} color={colors.fg} />
                      </Pressable>
                    ) : null}
                  </View>
                  <AppText style={missing ? styles.warning : styles.complete}>
                    {missing || 'Reunido'}
                  </AppText>
                </Card>
              );
            })}
            <MaterialSheet node={node} />
            {canEdit ? (
              <Button
                label="Editar texto e materiais"
                variant="secondary"
                disabled={busy}
                onPress={() => setDraft(value)}
              />
            ) : null}
            {!value.done ? (
              <Button
                label="Fazer a reforma"
                disabled={!canMark || !progress.canFinish || busy}
                onPress={finish}
              />
            ) : canEdit ? (
              <Button
                label="Desfazer reforma"
                variant="secondary"
                disabled={busy}
                onPress={finish}
              />
            ) : null}
            {!canMark ? (
              <AppText variant="muted">
                {camp.active ? 'Só o mestre pode alterar os materiais.' : 'Campanha arquivada.'}
              </AppText>
            ) : null}
            <Button label="Voltar ao mapa" variant="ghost" disabled={busy} onPress={dismiss} />
          </>
        )}
      </Screen>
    </Modal>
  );
}

export default function CampScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const theme = useCampaignTheme(id);
  const [selected, setSelected] = useState<CampNode | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const { data, error, loading, refreshing, reload } = useAsyncData(
    () => getCamp(getSupabase(), id, userId),
    `${id}:${userId}`,
  );

  useRealtimeRefresh(
    `app-acampamento:${id}`,
    [{ table: 'sds_camps', filter: `campaign_id=eq.${id}` }],
    reload,
  );

  if (loading) return <LoadingState />;
  if (error && !data) {
    return (
      <Screen theme={theme}>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen theme={theme}>
        <EmptyState
          title="Acampamento indisponível"
          description="Esta área é exclusiva das campanhas de O Som das Seis das quais você participa."
        />
      </Screen>
    );
  }

  const camp = data;
  const busy = saving || refreshing;
  const completed = CAMP_AREAS.filter((node) => camp.areas[node.id].done).length;

  async function send(action: CampAction): Promise<boolean> {
    if (busy) return false;
    setSaving(true);
    setMessage('');
    try {
      await changeCamp(getSupabase(), camp.campaignId, action);
      reload();
      return true;
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Não foi possível salvar a reforma.');
      reload();
      return false;
    } finally {
      setSaving(false);
    }
  }

  function open(node: CampNode) {
    setMessage('');
    setSelected(node);
  }

  return (
    <Screen theme={theme} refreshing={refreshing} onRefresh={reload}>
      <CampaignHeader title="Acampamento" campaign={camp.campaignName} theme={theme} />
      <AppText variant="heading">{completed} de 12 reformas</AppText>
      <AppText variant="muted">Toque em uma área para conferir os materiais.</AppText>
      {camp.isGm && camp.active ? (
        <View style={styles.row}>
          <AppText style={styles.flex}>{CAMP_ACCESS}</AppText>
          <Switch
            accessibilityLabel={CAMP_ACCESS}
            value={camp.playersEnabled}
            disabled={busy}
            onValueChange={(enabled) => void send({ action: 'access', enabled })}
          />
        </View>
      ) : null}
      {!selected && (message || error) ? (
        <AppText accessibilityRole="alert" style={styles.warning}>
          {message || error}
        </AppText>
      ) : null}
      <CampMap camp={camp} open={open} />
      <AppText variant="muted">
        Cadeado · fechada. Contorno · em andamento. Aura · reformada.
      </AppText>
      <AppText variant="heading">Áreas do acampamento</AppText>
      <Card>
        {CAMP_AREAS.map((node) => {
          const value = camp.areas[node.id];
          const Icon = campIcons[node.id];
          const progress = campProgress(value);
          return (
            <Pressable
              key={node.id}
              accessibilityRole="button"
              accessibilityLabel={`${node.name}, ${progress.state}`}
              onPress={() => open(node)}
              style={({ pressed }) => [styles.listRow, pressed && styles.pressed]}
            >
              <Icon color={value.done ? '#ff8568' : colors.fgAccent} size={24} />
              <View style={styles.flex}>
                <AppText>{node.name}</AppText>
                <AppText variant="muted">{progress.state}</AppText>
              </View>
              {value.done ? <Check color="#ff8568" size={20} /> : null}
            </Pressable>
          );
        })}
      </Card>
      <AppText variant="heading">Últimas mudanças</AppText>
      {!camp.history.length ? (
        <AppText variant="muted">Ainda não houve mudanças no acampamento.</AppText>
      ) : null}
      {camp.history.map((event, index) => (
        <View key={`${event.at}-${index}`}>
          <AppText>{campEventLabel(event)}</AppText>
          <AppText variant="small">{new Date(event.at).toLocaleString('pt-BR')}</AppText>
        </View>
      ))}
      {selected ? (
        <CampAreaPanel
          key={`${camp.campaignId}-${selected.id}`}
          camp={camp}
          node={selected}
          busy={busy}
          message={message || error || ''}
          send={send}
          close={() => {
            setMessage('');
            setSelected(null);
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#a97b5055',
  },
  pressed: { opacity: 0.65 },
  step: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#b58a5e',
    borderRadius: 10,
    backgroundColor: '#b47c3525',
  },
  quantity: { flex: 1, textAlign: 'center' },
  disabled: { opacity: 0.35 },
  warning: { color: '#ff9679', fontWeight: '600' },
  complete: { color: '#99d8a3' },
  sheet: { gap: 8, alignItems: 'center', minHeight: 44 },
  preview: { width: '100%', height: 230, borderRadius: 10 },
});
