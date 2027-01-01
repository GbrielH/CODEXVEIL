import {
  weaponArtKey,
  weaponArtSvg,
  type CpWeaponPicture,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { spacing } from '@/lib/theme';

/** O app usa apenas os desenhos próprios, inclusive para armas com captura no site. */
export function WeaponPicture({ weapon }: { weapon: CpWeaponPicture | undefined }) {
  const [open, setOpen] = useState(false);
  if (!weapon || (!weapon.key && /^(brawling|martial-arts)$/.test(weapon.skill ?? ''))) {
    return null;
  }
  const art = weaponArtSvg(weaponArtKey(weapon));
  return (
    <>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={`Ampliar a imagem de ${weapon.name}`}
        onPress={() => setOpen(true)}
        style={styles.frame}
      >
        <SvgXml xml={art} width="100%" height="100%" />
      </Pressable>
      {open ? (
        <Modal
          visible
          transparent
          animationType="fade"
          statusBarTranslucent
          supportedOrientations={['portrait', 'landscape']}
          onRequestClose={() => setOpen(false)}
        >
          <View style={styles.backdrop} accessibilityViewIsModal>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Fechar a imagem"
            />
            <AppText variant="heading">{weapon.name}</AppText>
            <View style={styles.large} pointerEvents="none">
              <SvgXml xml={art} width="100%" height="100%" />
            </View>
            <Button label="Fechar" onPress={() => setOpen(false)} />
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 128,
    maxWidth: '100%',
    aspectRatio: 264 / 144,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#0b1426',
  },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing[4],
    gap: spacing[3],
    backgroundColor: 'rgba(4, 9, 20, 0.97)',
  },
  large: {
    width: '100%',
    maxWidth: 900,
    maxHeight: '70%',
    aspectRatio: 264 / 144,
  },
});
