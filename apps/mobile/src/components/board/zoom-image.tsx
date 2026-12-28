import { Image } from 'expo-image';
import { Minus, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ImageStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { colors, radii, spacing } from '@/lib/theme';

/** Imagem que abre em tela cheia ao tocar, com botões de aproximar e arrastar para os lados. */
export function ZoomImage({
  url,
  label,
  style,
  fit = 'contain',
}: {
  url: string;
  label: string;
  style?: StyleProp<ImageStyle>;
  /** Como a miniatura preenche o quadro; em tela cheia a imagem aparece sempre inteira. */
  fit?: 'contain' | 'cover';
}) {
  const [open, setOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const close = () => {
    setOpen(false);
    setScale(1);
  };
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={`Ampliar: ${label}`}
      >
        <Image source={{ uri: url }} contentFit={fit} style={[styles.image, style]} />
      </Pressable>
      <Modal
        visible={open}
        animationType="fade"
        statusBarTranslucent
        supportedOrientations={['portrait', 'landscape']}
        onRequestClose={close}
      >
        {/* Segura o toque: dentro de uma linha tocável, ele abriria a linha por trás da imagem. */}
        <Pressable
          accessible={false}
          onPress={() => undefined}
          style={{ flex: 1, backgroundColor: '#000' }}
        >
          <ScrollView>
            <ScrollView horizontal>
              <Image
                source={{ uri: url }}
                contentFit="contain"
                accessibilityLabel={label}
                style={{ width: width * scale, height: height * scale }}
              />
            </ScrollView>
          </ScrollView>
          <View
            style={[styles.bar, { top: insets.top + spacing[2], right: insets.right + spacing[3] }]}
          >
            <IconButton
              icon={<Minus size={22} color={colors.fg} />}
              accessibilityLabel="Afastar"
              disabled={scale <= 1}
              onPress={() => setScale((value) => Math.max(1, value - 1))}
            />
            <AppText accessibilityLiveRegion="polite">{scale}×</AppText>
            <IconButton
              icon={<Plus size={22} color={colors.fg} />}
              accessibilityLabel="Aproximar"
              disabled={scale >= 4}
              onPress={() => setScale((value) => Math.min(4, value + 1))}
            />
            <IconButton
              icon={<X size={22} color={colors.fg} />}
              accessibilityLabel="Fechar a imagem"
              onPress={close}
            />
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radii.lg,
    backgroundColor: colors.sunken,
  },
  bar: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    paddingHorizontal: spacing[2],
    borderRadius: radii.full,
    backgroundColor: 'rgba(8, 8, 10, 0.85)',
  },
});
