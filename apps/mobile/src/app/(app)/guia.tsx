import { SYSTEM_IDS, getSystem, type SystemId } from '@codexveil/rpg-systems';
import { SYSTEM_QUICK_GUIDES } from '@codexveil/rpg-systems/guides';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { SystemGuideView } from '@/components/guide/system-guide-view';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SystemSymbol } from '@/components/brand/emblem';
import { themeForSystem } from '@/components/ui/system-theme';

/** Guia do sistema fora da campanha: para ler as regras antes de criar personagem. */
export default function SystemGuidesScreen() {
  const params = useLocalSearchParams<{ sistema?: string }>();
  const first = SYSTEM_IDS.find((id) => id === params.sistema);
  const [systemId, setSystemId] = useState<SystemId | null>(first ?? null);
  return (
    <Screen
      theme={themeForSystem(systemId)}
      title={systemId ? getSystem(systemId).name : 'Guia dos sistemas'}
      subtitle="Como funciona um teste, o que dá para fazer no seu turno, como se defender."
    >
      <Stack.Screen options={{ title: 'Guia do sistema' }} />
      {systemId ? (
        <>
          <Button
            compact
            variant="ghost"
            label="Ver outro sistema"
            onPress={() => setSystemId(null)}
          />
          <SystemGuideView key={systemId} guide={SYSTEM_QUICK_GUIDES[systemId]} />
        </>
      ) : (
        SYSTEM_IDS.map((id) => (
          <Button
            key={id}
            variant="secondary"
            label={getSystem(id).name}
            icon={<SystemSymbol systemId={id} size={24} />}
            onPress={() => setSystemId(id)}
          />
        ))
      )}
    </Screen>
  );
}
