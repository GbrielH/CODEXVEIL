import { addSceneEntity, removeSceneEntity, type SceneEntity } from '@codexveil/database';
import { creatureKindLabels } from '@codexveil/validation';
import { Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useUnsavedDraft } from '@/lib/campaign-nav';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/controls';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { HealthBar } from '@/components/ui/health-bar';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge, Card, CardTitle } from '@/components/ui/primitives';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, radii, spacing } from '@/lib/theme';
import { useGmTable } from './gm-table';
import { NumberInput } from './number-input';
import { entityCombatState, parseWhole, sceneCopies } from './roster';
import { Conditions, HpAdjust, WoundLine } from './target-status';

const defenseLabel = (systemId: string) =>
  systemId === 'dnd5e' ? 'CA (dificuldade para acertar)' : 'Defesa';

/** NPCs e inimigos desta sessão. Cada cópia tem vida própria e não muda a Biblioteca. */
export function Scene() {
  const table = useGmTable();
  const { entities, systemId, canManage, creatureStats, session, refresh, fail } = table;
  const confirm = useConfirm();
  const [adding, setAdding] = useState(false);
  if (!session) return null;

  const remove = async (entity: SceneEntity) => {
    const ok = await confirm({
      title: `Remover ${entity.name} da cena?`,
      message: 'Sai da cena e dos turnos. O registro da Biblioteca continua lá.',
      confirmLabel: 'Remover',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await removeSceneEntity(getSupabase(), entity.id);
      await refresh();
    } catch (error) {
      fail(`${entity.name} não foi removido`, error);
    }
  };

  return (
    <Card>
      <CardTitle
        title="Cena"
        description="NPCs e inimigos presentes agora. Os jogadores não veem esta lista."
      />
      {entities.length === 0 ? (
        <AppText variant="muted">
          Ninguém na cena. Traga alguém da Biblioteca ou crie um inimigo rápido.
        </AppText>
      ) : null}
      {entities.map((entity) => {
        const wound = entityCombatState(
          systemId,
          entity.creatureId ? creatureStats[entity.creatureId] : null,
          entity,
        );
        return (
          <View key={entity.id} style={styles.entry}>
            <View style={styles.head}>
              <View style={{ flex: 1 }}>
                <AppText style={{ fontFamily: fonts.sansMedium }}>{entity.name}</AppText>
                <AppText variant="small">
                  {entity.armorClass === null
                    ? ''
                    : `${systemId === 'dnd5e' ? 'CA' : 'Defesa'} ${entity.armorClass} · `}
                  Iniciativa {entity.initiativeBonus < 0 ? '−' : '+'}
                  {Math.abs(entity.initiativeBonus)}
                </AppText>
              </View>
              <Badge label={creatureKindLabels[entity.kind]} />
            </View>
            {entity.hpCurrent !== null || entity.hpMax !== null ? (
              <HealthBar current={entity.hpCurrent ?? 0} max={entity.hpMax} temp={entity.hpTemp} />
            ) : null}
            {wound ? <WoundLine status={wound.status} /> : null}
            {canManage ? <HpAdjust target={{ type: 'entity', entity }} /> : null}
            <Conditions target={{ type: 'entity', entity }} />
            {entity.notes ? <AppText variant="small">{entity.notes}</AppText> : null}
            {canManage ? (
              <Button
                label="Remover da cena"
                variant="ghost"
                accessibilityLabel={`Remover ${entity.name} da cena`}
                icon={<Trash2 size={16} color={colors.fgSecondary} />}
                onPress={() => void remove(entity)}
              />
            ) : null}
          </View>
        );
      })}
      {canManage ? (
        adding ? (
          <AddEntity onClose={() => setAdding(false)} />
        ) : (
          <Button
            label="Pôr alguém na cena"
            variant="secondary"
            icon={<Plus size={18} color={colors.fgAccent} />}
            onPress={() => setAdding(true)}
          />
        )
      ) : null}
    </Card>
  );
}

const emptyQuick = {
  name: '',
  kind: 'monster' as 'npc' | 'monster',
  hp: '',
  ac: '',
  init: '',
};

function AddEntity({ onClose }: { onClose: () => void }) {
  const { library, entities, campaign, session, systemId, refresh, fail } = useGmTable();
  const [mode, setMode] = useState<'library' | 'quick'>(library.length ? 'library' : 'quick');
  const [creatureId, setCreatureId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [quick, setQuick] = useState(emptyQuick);
  useUnsavedDraft({ creatureId, quantity, quick });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!session) return;
    Keyboard.dismiss();
    const creature = library.find((option) => option.id === creatureId);
    const name = quick.name.trim();
    if (mode === 'library' ? !creature : !name) {
      setError(mode === 'library' ? 'Escolha alguém da Biblioteca.' : 'Escreva o nome.');
      return;
    }
    const count = parseWhole(quantity, 1, 10);
    const hp = parseWhole(quick.hp, 0, 1_000_000);
    const ac = parseWhole(quick.ac, 0, 100);
    const init = parseWhole(quick.init, -50, 50);
    if (mode === 'library' ? !count : hp === undefined || ac === undefined || init === undefined) {
      setError(
        mode === 'library'
          ? 'Escreva quantas cópias, de 1 a 10.'
          : 'Use só números inteiros nos campos de PV, defesa e iniciativa (ou deixe vazio).',
      );
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const base =
        mode === 'library' && creature
          ? {
              creatureId: creature.id,
              kind: creature.kind,
              hpMax: creature.hitPoints,
              armorClass: creature.armorClass,
              initiativeBonus: creature.initiativeBonus,
            }
          : {
              creatureId: null,
              kind: quick.kind,
              hpMax: hp ?? null,
              armorClass: ac ?? null,
              initiativeBonus: init ?? 0,
            };
      const names =
        mode === 'library' && creature ? sceneCopies(creature.name, count ?? 1) : [name];
      for (const [index, copy] of names.entries())
        await addSceneEntity(getSupabase(), {
          ...base,
          sessionId: session.id,
          campaignId: campaign.id,
          name: copy,
          sortOrder: entities.length + index,
        });
      await refresh();
      onClose();
    } catch (cause) {
      fail('Não foi possível pôr na cena', cause);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.entry}>
      <ChipRow>
        <Chip
          label="Da Biblioteca"
          selected={mode === 'library'}
          onPress={() => setMode('library')}
        />
        <Chip label="Inimigo rápido" selected={mode === 'quick'} onPress={() => setMode('quick')} />
      </ChipRow>
      {mode === 'library' ? (
        library.length ? (
          <>
            <PickerField
              label="Quem entra (★ = separado para esta sessão)"
              placeholder="Escolha…"
              value={creatureId}
              options={library.map((option) => ({
                value: option.id,
                label: `${option.featured ? '★ ' : ''}${option.name}`,
                description: [
                  creatureKindLabels[option.kind],
                  option.hitPoints === null ? '' : `${option.hitPoints} PV`,
                ]
                  .filter(Boolean)
                  .join(' · '),
              }))}
              onChange={setCreatureId}
            />
            <Labeled label="Quantas cópias (1 a 10)" value={quantity} onChange={setQuantity} />
            <AppText variant="small">
              Cada cópia tem vida própria: ferir uma não muda as outras.
            </AppText>
          </>
        ) : (
          <AppText variant="muted">
            A Biblioteca está vazia. Crie um inimigo rápido aqui ou cadastre NPCs na Biblioteca.
          </AppText>
        )
      ) : (
        <>
          <Field
            label="Nome"
            value={quick.name}
            maxLength={80}
            placeholder="Ex.: Guarda do portão"
            onChangeText={(value) => setQuick((current) => ({ ...current, name: value }))}
          />
          <ChipRow>
            {(['monster', 'npc'] as const).map((kind) => (
              <Chip
                key={kind}
                label={creatureKindLabels[kind]}
                selected={quick.kind === kind}
                onPress={() => setQuick((current) => ({ ...current, kind }))}
              />
            ))}
          </ChipRow>
          <Labeled
            label="PV (pontos de vida)"
            value={quick.hp}
            onChange={(hp) => setQuick((current) => ({ ...current, hp }))}
          />
          <Labeled
            label={defenseLabel(systemId)}
            value={quick.ac}
            onChange={(ac) => setQuick((current) => ({ ...current, ac }))}
          />
          <Labeled
            label="Bônus de iniciativa (desempata a ordem)"
            value={quick.init}
            onChange={(init) => setQuick((current) => ({ ...current, init }))}
          />
        </>
      )}
      {error ? (
        <AppText variant="small" style={{ color: '#EC9384' }} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <View style={styles.head}>
        <Button label="Cancelar" variant="ghost" disabled={busy} onPress={onClose} />
        <Button
          label="Pôr na cena"
          loading={busy}
          onPress={() => void submit()}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

/** Número com o nome ao lado, para caber em tela estreita. */
function Labeled({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <View style={styles.head}>
      <AppText variant="muted" style={{ flex: 1 }}>
        {label}
      </AppText>
      <NumberInput label={label} value={value} onChangeText={onChange} width={80} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  entry: {
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
});
