import { Children, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLayout } from '@/lib/layout';
import { spacing } from '@/lib/theme';

/** Cartões com capa: um por linha no celular, dois lado a lado do tablet em diante. */
export function CardGrid({ children }: { children: ReactNode }) {
  const { roomy } = useLayout();
  if (!roomy) return <>{children}</>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[4] }}>
      {Children.map(children, (card) => (
        <View style={{ flexGrow: 1, flexBasis: '45%', maxWidth: '49%' }}>{card}</View>
      ))}
    </View>
  );
}
