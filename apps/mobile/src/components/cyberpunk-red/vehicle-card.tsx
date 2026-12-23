import { transferVehicle, type VehicleRecipient } from '@codexveil/database';
import {
  removeVehicle,
  updateVehicle,
  type CpVehicle,
  type CpVehicleLook,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Palette, Send, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { PickerSheet } from '@/components/ui/picker';
import { AppText } from '@/components/ui/primitives';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import { Box, Row, SavedField, neon, type CpMobileApi } from './ui';
import { VehicleLookPanel } from './vehicle-look';
import { VehiclePicture } from './vehicle-picture';
import { VehiclePlate } from './vehicle-plate';

/** Um veículo da ficha (igual ao site): modelo, placa, apelido, notas, visual e troca de dono. */
export function VehicleCard({
  vehicle,
  api,
  photo,
  photoLoading,
  recipients,
}: {
  vehicle: CpVehicle;
  api: CpMobileApi;
  /** Endereço assinado da foto do dono. */
  photo: string | undefined;
  photoLoading: boolean;
  recipients: VehicleRecipient[];
}) {
  const { canPlay, busy, characterId } = api;
  const confirm = useConfirm();
  const [lookOpen, setLookOpen] = useState(false);
  const [giving, setGiving] = useState(false);

  const change = (values: Partial<CpVehicle>) =>
    api.update((current) => updateVehicle(current, vehicle.id, values));
  const changeLook = (values: Partial<CpVehicleLook>) =>
    api.update((current) => {
      const now = current.vehicles.find((item) => item.id === vehicle.id);
      return now
        ? updateVehicle(current, vehicle.id, { look: { ...now.look, ...values } })
        : current;
    });
  const removePhoto = async () => {
    const ok = await confirm({
      title: 'Tirar a foto?',
      message:
        'Volta a aparecer o desenho do modelo, com a cor e o emblema escolhidos. Para usar a foto de novo, será preciso enviar outra vez.',
      confirmLabel: 'Tirar a foto',
      tone: 'danger',
    });
    if (ok && (await change({ image: '' }))) api.notify('success', 'O desenho do modelo voltou.');
  };
  const resetLook = async () => {
    const ok = await confirm({
      title: 'Voltar à imagem do modelo?',
      message: `O veículo volta a aparecer como na loja: saem ${vehicle.image ? 'a foto, ' : ''}a cor e o emblema escolhidos. Placa, apelido e notas ficam.`,
      confirmLabel: 'Voltar à imagem',
    });
    if (ok && (await change({ image: '', look: { color: '', emblem: '', plain: false } })))
      api.notify('success', 'A imagem do modelo voltou.');
  };
  const give = (to: VehicleRecipient) =>
    api.run(async () => {
      const ok = await confirm({
        title: `Passar ${vehicle.name} para ${to.name}?`,
        message:
          'O veículo sai desta ficha e entra na outra, com a placa, a foto e as notas. Não mexe em dinheiro.',
        confirmLabel: 'Passar o veículo',
      });
      if (!ok) return;
      try {
        // Veículo do inventário antigo: grava primeiro a ficha já com a lista nova.
        if (!(await api.update((current) => ({ ...current })))) return;
        await transferVehicle(getSupabase(), characterId, vehicle.id, to.id);
        await api.refresh();
        api.notify('success', `${vehicle.name} agora é de ${to.name}.`);
      } catch (error) {
        api.notify('warning', 'O veículo não mudou de dono', failureMessage(error));
      }
    });
  const remove = async () => {
    const ok = await confirm({
      title: `Remover ${vehicle.name}?`,
      message: 'O veículo some da ficha, com a placa e as notas. O dinheiro não volta.',
      confirmLabel: 'Remover',
      tone: 'danger',
    });
    if (ok) await api.update((current) => removeVehicle(current, vehicle.id));
  };

  return (
    <Box>
      {photoLoading ? (
        <View
          accessibilityLabel="Carregando a foto"
          style={{ aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center' }}
        >
          <ActivityIndicator color={neon.cyan} />
        </View>
      ) : (
        <VehiclePicture vehicle={vehicle} photo={photo} />
      )}
      <View style={{ gap: 2 }}>
        <AppText
          accessibilityRole="header"
          style={{ fontFamily: fonts.sansSemiBold, fontSize: 17, lineHeight: 23 }}
        >
          {vehicle.name}
        </AppText>
        {vehicle.nickname ? (
          <AppText style={{ color: colors.fgAccent, fontSize: 14 }}>“{vehicle.nickname}”</AppText>
        ) : null}
      </View>
      <VehiclePlate vehicle={vehicle} api={api} />
      {canPlay ? (
        <>
          <SavedField
            label="Apelido (opcional)"
            value={vehicle.nickname}
            max={60}
            disabled={busy}
            onSave={(nickname) => void change({ nickname: nickname.trim() })}
          />
          <AppText variant="small">
            Como o personagem chama o veículo. O nome do modelo não muda.
          </AppText>
          <SavedField
            label="Notas"
            value={vehicle.notes}
            max={2000}
            multiline
            disabled={busy}
            onSave={(notes) => void change({ notes })}
          />
          <Row
            style={{
              paddingTop: spacing[3],
              borderTopWidth: 1,
              borderColor: neon.line,
            }}
          >
            <Button
              compact
              variant="secondary"
              label={lookOpen ? 'Fechar o visual' : 'Mudar o visual'}
              icon={<Palette size={14} color={colors.fg} />}
              onPress={() => setLookOpen((open) => !open)}
            />
            {recipients.length ? (
              <Button
                compact
                variant="ghost"
                label="Passar para outra ficha"
                disabled={busy}
                icon={<Send size={14} color={colors.fgSecondary} />}
                onPress={() => setGiving(true)}
              />
            ) : null}
            <Button
              compact
              variant="ghost"
              label="Remover"
              accessibilityLabel={`Remover ${vehicle.name}`}
              disabled={busy}
              icon={<Trash2 size={14} color={colors.fgSecondary} />}
              onPress={() => void remove()}
              style={{ marginLeft: 'auto' }}
            />
          </Row>
          {lookOpen ? (
            <VehicleLookPanel
              vehicle={vehicle}
              characterId={characterId}
              disabled={busy}
              onLook={(values) => void changeLook(values)}
              onPhoto={async (image) => {
                if (!(await change({ image }))) throw new Error('A ficha não foi salva.');
              }}
              onPhotoDone={() => api.notify('success', `Foto de ${vehicle.name} salva.`)}
              onRemovePhoto={() => void removePhoto()}
              onReset={() => void resetLook()}
            />
          ) : null}
          <PickerSheet
            visible={giving}
            title="Passar para outra ficha"
            hint={`Escolha quem fica com ${vehicle.name}. É de graça: não mexe no dinheiro de ninguém.`}
            options={recipients.map((item) => ({
              value: item.id,
              label: item.name,
              ...(item.isNpc ? { description: 'NPC' } : {}),
            }))}
            onClose={() => setGiving(false)}
            onSelect={(value) => {
              setGiving(false);
              const to = recipients.find((item) => item.id === value);
              if (to) void give(to);
            }}
          />
        </>
      ) : vehicle.notes ? (
        <AppText variant="muted">{vehicle.notes}</AppText>
      ) : null}
    </Box>
  );
}
