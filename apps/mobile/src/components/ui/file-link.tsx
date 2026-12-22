import { FileText } from 'lucide-react-native';
import { Linking, Pressable } from 'react-native';
import { colors, radii, spacing } from '@/lib/theme';
import { AppText } from './primitives';
import { useToast } from './toast';

/** PDF liberado pelo mestre: abre no leitor do aparelho (ou no navegador). */
export function FileLink({ name, url }: { name: string; url: string | undefined }) {
  const toast = useToast();
  if (!url)
    return (
      <AppText variant="small">O PDF “{name}” não está disponível agora. Atualize a tela.</AppText>
    );
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Abrir o PDF ${name}`}
      onPress={() =>
        void Linking.openURL(url).catch(() =>
          toast({
            tone: 'danger',
            title: 'Não foi possível abrir o PDF',
            description: 'Instale um leitor de PDF ou um navegador e tente de novo.',
          }),
        )
      }
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: 48,
        padding: spacing[3],
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radii.md,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <FileText size={24} color={colors.fgAccent} />
      <AppText style={{ flex: 1 }} numberOfLines={2}>
        {name}
      </AppText>
      <AppText variant="small" style={{ color: colors.fgAccent }}>
        Abrir PDF
      </AppText>
    </Pressable>
  );
}
