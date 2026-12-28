import { TABLE_GUIDE_STEPS } from '@codexveil/domain';
import { findSystem, isSystemId } from '@codexveil/rpg-systems';
import { SYSTEM_QUICK_GUIDES } from '@codexveil/rpg-systems/guides';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { SystemGuideView } from '@/components/guide/system-guide-view';
import { AppText, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { useCampaignSystem, useCampaignTheme } from '@/components/ui/system-theme';

/** Guia rápido da campanha: as regras do sistema dela e, em separado, como usar o app. */
export default function QuickGuideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const systemId = useCampaignSystem(id);
  const [part, setPart] = useState<'sistema' | 'uso'>('sistema');
  const guide = systemId && isSystemId(systemId) ? SYSTEM_QUICK_GUIDES[systemId] : null;
  return (
    <Screen theme={theme}>
      <CampaignHeader
        title="Guia rápido"
        campaign={findSystem(systemId ?? '')?.name}
        theme={theme}
      />
      <Segmented
        wrap
        accessibilityLabel="Parte do guia"
        value={part}
        onChange={setPart}
        options={[
          { value: 'sistema', label: 'Guia do sistema' },
          { value: 'uso', label: 'Como usar o Codexveil' },
        ]}
      />
      <AppText variant="muted">
        {part === 'sistema'
          ? 'As regras para consultar na mesa, iguais para mestre e jogadores.'
          : 'Onde fica cada coisa no Codexveil.'}
      </AppText>
      {part === 'uso' ? (
        TABLE_GUIDE_STEPS.map((step, index) => (
          <Card key={step.title}>
            <AppText variant="heading">
              {index + 1}. {step.title}
            </AppText>
            <AppText variant="muted">{step.text}</AppText>
          </Card>
        ))
      ) : guide ? (
        <SystemGuideView guide={guide} />
      ) : (
        <AppText variant="muted">Abrindo as regras do sistema…</AppText>
      )}
    </Screen>
  );
}
