import type { PendingItem } from '@codexveil/rpg-systems';
import { createContext, use, useMemo, useRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { AppText, Card } from '@/components/ui/primitives';
import { useEffectsLevel } from '@/lib/effects';
import { colors, spacing } from '@/lib/theme';

interface Steps {
  place: (name: string, y: number) => void;
  goTo: (name: string) => void;
}

const StepsContext = createContext<Steps | null>(null);

/** Tela dos assistentes de página única: guarda onde está cada `Step` para rolar até ele. */
export function StepScrollView({ children }: { children: ReactNode }) {
  const scroll = useRef<ScrollView>(null);
  const tops = useRef<Record<string, number>>({});
  const animated = useEffectsLevel() !== 'off';
  const steps = useMemo<Steps>(
    () => ({
      place: (name, y) => {
        tops.current[name] = y;
      },
      goTo: (name) =>
        scroll.current?.scrollTo({ y: Math.max(0, (tops.current[name] ?? 0) - 12), animated }),
    }),
    [animated],
  );
  return (
    <StepsContext value={steps}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{ padding: spacing[4], gap: spacing[4] }}
      >
        {children}
      </ScrollView>
    </StepsContext>
  );
}

/**
 * Uma etapa do assistente (`name` pode ter mais de um nome, ex.: "nome identidade"). Precisa ser
 * filha direta de `StepScrollView`: a posição guardada é relativa a ela.
 */
export function Step({ name, children }: { name: string; children: ReactNode }) {
  const steps = use(StepsContext);
  return (
    <View
      style={{ gap: spacing[4] }}
      onLayout={(event) => {
        for (const key of name.split(' ')) steps?.place(key, event.nativeEvent.layout.y);
      }}
    >
      {children}
    </View>
  );
}

/** O que falta para criar o personagem: tocar em cada linha leva até a etapa, como no site. */
export function PendingList({ title, items }: { title: string; items: readonly PendingItem[] }) {
  const steps = use(StepsContext);
  if (items.length === 0) return null;
  return (
    <Card>
      <AppText variant="heading">{title}</AppText>
      <AppText variant="small">Toque no que falta para ir direto até lá.</AppText>
      {items.map((item) => (
        <Button
          key={item.text}
          label={`↑ ${item.text}`}
          variant="secondary"
          onPress={() => steps?.goTo(item.step)}
        />
      ))}
    </Card>
  );
}
