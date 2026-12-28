import {
  ASSIMILACAO_SCARCITY_LABELS,
  ASSIMILACAO_STARTING_PACKAGES,
  assimilacaoPackageItems,
  assimilacaoStartingEquipmentIssues,
  parseAssimilacaoCampaignRules,
  type AssimilacaoSheet,
} from '@codexveil/rpg-systems/assimilacao';
import { useEffect, useState } from 'react';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { CheckRow, Chip } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { AppText, Card } from '@/components/ui/primitives';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

type Item = AssimilacaoSheet['equipment']['items'][number];

/**
 * Equipamento do Assimilação no app, como no site: pacote inicial (troca os itens do pacote),
 * itens com Escassez 0–6 e Artefato, e os avisos dos extras da criação (três comuns ou um
 * Artefato, dentro do teto de Escassez da campanha).
 */
export function AssimilacaoEquipmentEditor({
  sheet,
  campaignId,
  canEdit,
  onSave,
}: {
  sheet: AssimilacaoSheet;
  campaignId: string | null;
  canEdit: boolean;
  onSave: (next: AssimilacaoSheet) => void;
}) {
  const [cap, setCap] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [scarcity, setScarcity] = useState(1);
  const [artifact, setArtifact] = useState(false);
  const [origin, setOrigin] = useState<Item['origin']>('jogo');
  useUnsavedWork(name.trim() !== '' || artifact);

  useEffect(() => {
    if (!campaignId) return;
    let active = true;
    void getSupabase()
      .from('campaigns')
      .select('character_rules')
      .eq('id', campaignId)
      .maybeSingle()
      .then(({ data }) => {
        if (active && data) setCap(parseAssimilacaoCampaignRules(data.character_rules).scarcityCap);
      });
    return () => {
      active = false;
    };
  }, [campaignId]);

  const issues = cap === null ? [] : assimilacaoStartingEquipmentIssues(sheet, cap);
  const items = sheet.equipment.items;
  const setItems = (next: Item[], packageId = sheet.equipment.package) =>
    onSave({ ...sheet, equipment: { package: packageId, items: next } });

  const choosePackage = (packageId: string) =>
    setItems(
      [...assimilacaoPackageItems(packageId), ...items.filter((item) => item.origin !== 'pacote')],
      packageId,
    );
  const add = () => {
    if (!name.trim()) return;
    setItems([...items, { name: name.trim(), scarcity, artifact, origin, notes: '' }]);
    setName('');
    setArtifact(false);
  };

  return (
    <Card>
      <AppText variant="heading">Equipamento</AppText>
      <AppText variant="small">
        Escassez: 0 Abundante a 6 Quase Extinto.
        {cap === null ? '' : ` Teto da campanha para os extras da criação: ${cap}.`}
      </AppText>
      <AppText variant="small">Pacote inicial</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {ASSIMILACAO_STARTING_PACKAGES.map((entry) => (
          <Chip
            key={entry.id}
            label={entry.name}
            selected={sheet.equipment.package === entry.id}
            disabled={!canEdit}
            onPress={() => choosePackage(entry.id)}
          />
        ))}
      </View>
      {items.length === 0 ? <AppText variant="muted">Nenhum item anotado.</AppText> : null}
      {items.map((item, index) => (
        <View
          key={`${item.name}-${index}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}
        >
          <AppText style={{ flex: 1 }}>
            {item.name}
            {item.artifact ? ' (Artefato)' : ''} · Escassez {item.scarcity} (
            {ASSIMILACAO_SCARCITY_LABELS[item.scarcity]})
            {item.origin === 'inicial' ? ' · extra da criação' : ''}
          </AppText>
          {canEdit ? (
            <Button
              label="Tirar"
              compact
              variant="ghost"
              onPress={() => setItems(items.filter((_, position) => position !== index))}
            />
          ) : null}
        </View>
      ))}
      {canEdit ? (
        <View style={{ gap: spacing[2] }}>
          <Field label="Novo item" value={name} onChangeText={setName} maxLength={120} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppText style={{ flex: 1 }}>
              Escassez {scarcity} ({ASSIMILACAO_SCARCITY_LABELS[scarcity]})
            </AppText>
            <Button
              label="−"
              compact
              variant="ghost"
              disabled={scarcity <= 0}
              onPress={() => setScarcity(scarcity - 1)}
            />
            <Button
              label="+"
              compact
              variant="ghost"
              disabled={scarcity >= 6}
              onPress={() => setScarcity(scarcity + 1)}
            />
          </View>
          <CheckRow label="Artefato" checked={artifact} onChange={setArtifact} />
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Chip
              label="Achado em jogo"
              selected={origin === 'jogo'}
              onPress={() => setOrigin('jogo')}
            />
            <Chip
              label="Extra da criação"
              selected={origin === 'inicial'}
              onPress={() => setOrigin('inicial')}
            />
          </View>
          <Button
            label="Adicionar item"
            variant="secondary"
            disabled={!name.trim()}
            onPress={add}
          />
        </View>
      ) : null}
      {issues.map((issue) => (
        <AppText key={issue} variant="small" style={{ color: colors.warning }}>
          • {issue}
        </AppText>
      ))}
    </Card>
  );
}
