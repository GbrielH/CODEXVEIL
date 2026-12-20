import {
  chromeImagePath,
  chromeItemImagePath,
  chromePieceImagePath,
  chromeQuickPrompt,
  chromeThumb,
  chromeThumbFor,
  type CpChromeThumb,
  type CpCyberware,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { Copy } from 'lucide-react-native';
import { Linking, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/controls';
import { AppText, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { siteUrl } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';
import { CHROME_THUMBS } from './body-map';

/**
 * Imagem do cromo: a do item vem do site (`/cyberpunk/cromos`, a mesma do navegador, sem copiar
 * 90 arquivos para dentro do app); enquanto carrega, ou sem internet, fica a miniatura da
 * categoria, que vem no app.
 */
export function ChromeImage({
  path,
  thumb,
  size = 52,
}: {
  /** Caminho no site (a imagem do item ou a da região), ou `null` para só a miniatura. */
  path: string | null;
  thumb: CpChromeThumb;
  size?: number;
}) {
  return (
    <View
      style={{
        mixBlendMode: 'screen',
        borderRadius: 6,
        overflow: 'hidden',
        backgroundColor: '#000',
      }}
    >
      <Image
        source={path ? { uri: `${siteUrl}${path}` } : CHROME_THUMBS[thumb]}
        placeholder={CHROME_THUMBS[thumb]}
        cachePolicy="disk"
        contentFit="cover"
        accessible={false}
        style={{ width: size, height: size }}
      />
    </View>
  );
}

/** Peça instalada. */
export function PieceImage({
  sheet,
  piece,
  size,
}: {
  sheet: Pick<CyberpunkSheet, 'cyberware'>;
  piece: CpCyberware;
  size?: number;
}) {
  return (
    <ChromeImage
      path={chromePieceImagePath(sheet, piece)}
      thumb={chromeThumb(sheet, piece)}
      size={size}
    />
  );
}

/** Item da loja, antes de instalar (o grupo vem como "cyber-<grupo>" no catálogo). */
export function CatalogChromeImage({ itemKey, group }: { itemKey: string; group: string }) {
  return (
    <ChromeImage
      path={chromeItemImagePath(itemKey, group.replace(/^cyber-/, ''))}
      thumb={chromeThumbFor(itemKey, group.replace(/^cyber-/, ''))}
      size={44}
    />
  );
}

/**
 * Prompt rápido para editar a foto atual com um cromo que aparece por fora: pôr (ao instalar) ou
 * tirar (ao remover). Igual ao do site.
 */
export function ChromePromptCard({
  piece,
  mode,
  onClose,
}: {
  piece: Pick<CpCyberware, 'key' | 'name'>;
  mode: 'add' | 'remove';
  onClose: () => void;
}) {
  const toast = useToast();
  const prompt = chromeQuickPrompt(piece, mode);
  if (!prompt) return null;
  const image = chromeImagePath(piece.key);
  return (
    <Card>
      <AppText variant="heading">
        {mode === 'add'
          ? `${piece.name} aparece na foto (opcional)`
          : `${piece.name} saiu: atualizar a foto (opcional)`}
      </AppText>
      <AppText variant="small">
        {mode === 'add'
          ? 'Numa IA de imagens, anexe a foto atual do personagem e cole este texto: ela edita a foto e mantém o mesmo rosto. Depois envie o resultado como retrato.'
          : 'Numa IA de imagens, anexe a foto atual e cole este texto para tirar o implante. Depois envie o resultado como retrato.'}
      </AppText>
      <AppText variant="small" selectable style={{ marginTop: spacing[2] }}>
        {prompt}
      </AppText>
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: spacing[2] }}
      >
        <Button
          label="Copiar"
          variant="secondary"
          compact
          icon={<Copy size={16} color={colors.fg} />}
          onPress={() =>
            void Clipboard.setStringAsync(prompt).then(() =>
              toast({ tone: 'success', title: 'Prompt copiado.' }),
            )
          }
        />
        {mode === 'add' && image ? (
          <Chip
            role="button"
            label="Abrir a imagem do implante"
            selected={false}
            onPress={() => void Linking.openURL(`${siteUrl}${image}`)}
          />
        ) : null}
        <Chip role="button" label="Ignorar" selected={false} onPress={onClose} />
      </View>
    </Card>
  );
}
