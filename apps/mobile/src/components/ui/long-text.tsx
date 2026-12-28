import { useState } from 'react';
import { View } from 'react-native';
import { Button } from './button';
import { AppText } from './primitives';

/** Texto do livro: começa curto e abre inteiro em "Ler tudo". */
export function LongText({ text }: { text: string | null | undefined }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  // Aproximação de 8 linhas na largura do celular: texto curto não ganha botão.
  const long = text.length > 320 || text.split('\n').length > 8;
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <AppText variant="serif" numberOfLines={long && !open ? 8 : undefined}>
        {text}
      </AppText>
      {long ? (
        <Button
          compact
          variant="ghost"
          label={open ? 'Ler menos' : 'Ler tudo'}
          onPress={() => setOpen(!open)}
        />
      ) : null}
    </View>
  );
}
