import {
  vehicleArtKey,
  vehicleArtSvg,
  type CpVehicleLook,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { spacing } from '@/lib/theme';

/**
 * Imagem do veículo: a foto do dono ou, sem ela, o desenho do modelo com a cor e a marca dele.
 * Tocar amplia; tocar de novo, "Fechar" ou o Voltar do Android fecham.
 */
export function VehiclePicture({
  vehicle,
  photo,
}: {
  vehicle: { key: string; name: string; look?: CpVehicleLook };
  photo?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const art = photo ? '' : vehicleArtSvg(vehicleArtKey(vehicle), vehicle.look);
  const picture = (fit: 'cover' | 'contain') =>
    photo ? (
      <Image source={{ uri: photo }} resizeMode={fit} style={styles.fill} />
    ) : (
      <SvgXml xml={art} width="100%" height="100%" />
    );
  return (
    <>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={`Ampliar a imagem de ${vehicle.name}`}
        onPress={() => setOpen(true)}
        style={styles.frame}
      >
        {picture('cover')}
      </Pressable>
      <Modal
        visible={open}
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
          {/* A foto do dono pode ser em pé: ocupa a altura que der, sem cortar. */}
          <View
            pointerEvents="none"
            accessible
            accessibilityRole="image"
            accessibilityLabel={vehicle.name}
            style={photo ? styles.photo : styles.drawing}
          >
            {open ? picture('contain') : null}
          </View>
          <View pointerEvents="none">
            <AppText style={styles.name}>{vehicle.name}</AppText>
          </View>
          <Button compact variant="secondary" label="Fechar" onPress={() => setOpen(false)} />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  frame: { aspectRatio: 16 / 9, borderRadius: 6, overflow: 'hidden' },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[3],
    padding: spacing[3],
    backgroundColor: 'rgba(0,0,0,0.92)',
  },
  photo: { width: '100%', height: '75%' },
  drawing: { width: '100%', maxHeight: '75%', aspectRatio: 16 / 9 },
  name: { textAlign: 'center' },
});
