import {
  VEHICLE_IMAGE_PREFIX,
  listVehicleRecipients,
  signedMediaUrls,
  transferVehicle,
  type VehicleRecipient,
} from '@codexveil/database';
import {
  CP_MAX_VEHICLES,
  newVehicleId,
  removeVehicle,
  updateVehicle,
  type CpCatalogItem,
  type CpVehicle,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { ImageUploadButtons } from '@/components/ui/image-upload';
import { PickerField } from '@/components/ui/picker';
import { AppText } from '@/components/ui/primitives';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { CyberpunkCatalog } from './catalog';
import { usePurchase } from './purchase';
import { Box, NeonCard, SavedField, eb, type CpMobileApi } from './ui';

const onlyVehicles = (item: CpCatalogItem) => item.group === 'vehicle';

/** Veículos do personagem (igual ao site): comprar, pôr foto e passar para outra ficha da mesa. */
export function VehiclesTab({ api }: { api: CpMobileApi }) {
  const { sheet, canPlay, busy, characterId } = api;
  const { vehicles } = sheet;
  const locked = !canPlay || busy;
  const full = vehicles.length >= CP_MAX_VEHICLES;
  const purchase = usePurchase(api);
  const confirm = useConfirm();
  const [shopOpen, setShopOpen] = useState(false);
  const [recipients, setRecipients] = useState<VehicleRecipient[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!canPlay) return;
    void listVehicleRecipients(getSupabase(), characterId)
      .then(setRecipients)
      .catch(() => setRecipients([]));
  }, [canPlay, characterId]);
  const images = vehicles
    .map((item) => item.image)
    .filter(Boolean)
    .join('|');
  useEffect(() => {
    if (!images) return;
    void signedMediaUrls(getSupabase(), images.split('|')).then(setUrls);
  }, [images]);

  const change = (vehicle: CpVehicle, values: Partial<CpVehicle>) =>
    api.update((current) => updateVehicle(current, vehicle.id, values));
  const give = (vehicle: CpVehicle, to: VehicleRecipient) =>
    api.run(async () => {
      const ok = await confirm({
        title: `Passar ${vehicle.name} para ${to.name}?`,
        message:
          'O veículo sai desta ficha e entra na outra, com a foto e as notas. Não mexe em dinheiro.',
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
  const remove = async (vehicle: CpVehicle) => {
    const ok = await confirm({
      title: `Remover ${vehicle.name}?`,
      message: 'O veículo some da ficha. O dinheiro não volta.',
      confirmLabel: 'Remover',
      tone: 'danger',
    });
    if (ok) void api.update((current) => removeVehicle(current, vehicle.id));
  };

  return (
    <>
      <NeonCard title="Veículos">
        <Button
          compact
          variant="secondary"
          label="Veículo à mão"
          disabled={locked || full}
          onPress={() =>
            void api.update((current) => ({
              ...current,
              vehicles: [
                ...current.vehicles,
                {
                  id: newVehicleId(),
                  key: '',
                  name: 'Novo veículo',
                  cost: 0,
                  notes: '',
                  image: '',
                },
              ],
            }))
          }
        />
        {vehicles.length ? null : (
          <AppText variant="muted">
            Nenhum veículo. Compre no mercado abaixo ou acrescente um que veio da história.
          </AppText>
        )}
        {vehicles.map((vehicle) => (
          <Box key={vehicle.id}>
            {vehicle.image && urls[vehicle.image] ? (
              <Image
                source={{ uri: urls[vehicle.image] }}
                accessibilityLabel={`Foto de ${vehicle.name}`}
                style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 6 }}
              />
            ) : null}
            <SavedField
              label="Nome"
              value={vehicle.name}
              max={160}
              disabled={locked}
              onSave={(name) => {
                if (name.trim()) void change(vehicle, { name: name.trim() });
              }}
            />
            <SavedField
              label="Notas"
              value={vehicle.notes}
              max={2000}
              disabled={locked}
              onSave={(notes) => void change(vehicle, { notes })}
            />
            {canPlay ? (
              <>
                <ImageUploadButtons
                  preset="creature"
                  label="Pôr foto"
                  currentPath={vehicle.image || null}
                  pathFor={(file) => `characters/${characterId}/${VEHICLE_IMAGE_PREFIX}-${file}`}
                  apply={async (image) => {
                    if (!(await change(vehicle, { image: image ?? '' })))
                      throw new Error('A ficha não foi salva.');
                  }}
                  onDone={() => api.notify('success', 'Foto do veículo atualizada.')}
                />
                {recipients.length ? (
                  <PickerField
                    label="Passar para"
                    value=""
                    options={recipients.map((item) => ({
                      value: item.id,
                      label: item.isNpc ? `${item.name} (NPC)` : item.name,
                    }))}
                    onChange={(value) => {
                      const to = recipients.find((item) => item.id === value);
                      if (to && !locked) void give(vehicle, to);
                    }}
                  />
                ) : null}
                <Button
                  compact
                  variant="ghost"
                  label="Remover"
                  accessibilityLabel={`Remover ${vehicle.name}`}
                  disabled={locked}
                  onPress={() => void remove(vehicle)}
                />
              </>
            ) : null}
          </Box>
        ))}
      </NeonCard>
      {api.book.gear.length ? (
        <NeonCard
          title="Comprar veículo"
          description={`Desconta do dinheiro (${eb(sheet.money)}) e já entra nesta aba.`}
        >
          <Button
            compact
            variant={shopOpen ? 'ghost' : 'secondary'}
            label={shopOpen ? 'Fechar o mercado' : 'Abrir o mercado'}
            onPress={() => setShopOpen((open) => !open)}
          />
          {shopOpen ? (
            <CyberpunkCatalog
              book={api.book}
              addLabel="Comprar"
              disabled={locked || full}
              limit={sheet.money}
              filter={onlyVehicles}
              onAdd={(line, item) => void purchase.buy(line, item, null)}
            />
          ) : null}
        </NeonCard>
      ) : null}
    </>
  );
}
