import { CP_GLOSSARY, type CpGlossaryKey } from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { fonts, spacing } from '@/lib/theme';
import { Box } from './ui';

/** Termos do jogo em uma linha, os mesmos do site (`help.ts`); toque para abrir. */
export function CpGlossary({
  terms,
  title = 'O que significam estes termos?',
  open: initial = false,
}: {
  terms: readonly CpGlossaryKey[];
  title?: string;
  open?: boolean;
}) {
  const [open, setOpen] = useState(initial);
  return (
    <Box>
      <Button
        compact
        variant="ghost"
        label={open ? `Fechar: ${title}` : title}
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <View style={{ gap: spacing[2] }}>
          {terms.map((key) => {
            const [term, ...rest] = CP_GLOSSARY[key].split(': ');
            return (
              <AppText key={key} variant="small">
                <AppText variant="small" style={{ fontFamily: fonts.sansSemiBold }}>
                  {term}:
                </AppText>{' '}
                {rest.join(': ')}
              </AppText>
            );
          })}
        </View>
      ) : null}
    </Box>
  );
}
