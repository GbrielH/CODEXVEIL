'use client';

import {
  VEHICLE_IMAGE_PREFIX,
  listVehicleRecipients,
  signedMediaUrls,
  transferVehicle,
  uploadCharacterImage,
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
import { IMAGE_EXTENSIONS } from '@codexveil/validation';
import { CarFront, ImagePlus, Plus, Send, Trash2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { CyberpunkCatalog } from '@/components/cyberpunk-red/catalog';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/use-confirm';
import { ZoomableImage } from '@/components/ui/zoomable-image';
import { failureMessage } from '@/lib/client-errors';
import { prepareImage } from '@/lib/images';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { SavedText, type CpSheetApi } from './api';
import { usePurchase } from './purchase';

const onlyVehicles = (item: CpCatalogItem) => item.group === 'vehicle';

/** Veículos do personagem: comprar, pôr foto e passar para outra ficha da mesa. */
export function VehiclesTab({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, canPlay, busy, characterId } = api;
  const { vehicles } = sheet;
  const locked = !canPlay || busy;
  const full = vehicles.length >= CP_MAX_VEHICLES;
  const purchase = usePurchase(api);
  const [confirm, dialog] = useConfirm();
  const [shopOpen, setShopOpen] = useState(false);
  const [recipients, setRecipients] = useState<VehicleRecipient[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!canPlay) return;
    void listVehicleRecipients(getSupabaseBrowserClient(), characterId)
      .then(setRecipients)
      .catch(() => setRecipients([]));
  }, [canPlay, characterId]);
  const images = vehicles
    .map((item) => item.image)
    .filter(Boolean)
    .join('|');
  useEffect(() => {
    if (!images) return;
    void signedMediaUrls(getSupabaseBrowserClient(), images.split('|')).then(setUrls);
  }, [images]);

  const change = (vehicle: CpVehicle, values: Partial<CpVehicle>) =>
    api.update((current) => updateVehicle(current, vehicle.id, values));

  const sendPhoto = (vehicle: CpVehicle, original: File) =>
    api.run(async () => {
      try {
        const prepared = await prepareImage(original, 'creature');
        if (!prepared.ok) throw new Error(prepared.message);
        const image = await uploadCharacterImage(
          getSupabaseBrowserClient(),
          characterId,
          prepared.file,
          prepared.mimeType,
          IMAGE_EXTENSIONS[prepared.mimeType],
          VEHICLE_IMAGE_PREFIX,
        );
        // A foto anterior fica para a limpeza automática: ela pode ter vindo de outra ficha.
        if (await change(vehicle, { image }))
          api.notify('success', `Foto de ${vehicle.name} salva.`);
      } catch (error) {
        api.notify('warning', 'A foto não foi enviada', failureMessage(error, 'Tente novamente.'));
      }
    });

  const give = (vehicle: CpVehicle, to: VehicleRecipient) =>
    api.run(async () => {
      const ok = await confirm({
        title: `Passar ${vehicle.name} para ${to.name}?`,
        description:
          'O veículo sai desta ficha e entra na outra, com a foto e as notas. Não mexe em dinheiro.',
        confirmLabel: 'Passar o veículo',
      });
      if (!ok) return;
      try {
        // Veículo do inventário antigo: grava primeiro a ficha já com a lista nova.
        if (!(await api.update((current) => ({ ...current })))) return;
        await transferVehicle(getSupabaseBrowserClient(), characterId, vehicle.id, to.id);
        await api.refresh();
        api.notify('success', `${vehicle.name} agora é de ${to.name}.`);
      } catch (error) {
        api.notify(
          'warning',
          'O veículo não mudou de dono',
          failureMessage(error, 'Tente novamente.'),
        );
      }
    });

  return (
    <div className="flex flex-col gap-6">
      {dialog}
      {purchase.extras}
      <Card>
        <CardHeader
          title="Veículos"
          action={
            <Button
              size="sm"
              variant="secondary"
              disabled={locked || full}
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() =>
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
            >
              Veículo à mão
            </Button>
          }
        />
        {vehicles.length ? null : (
          <p className="text-sm text-fg-muted">
            Nenhum veículo. Compre no mercado abaixo ou acrescente um que veio da história.
          </p>
        )}
        <ul className="grid gap-4 md:grid-cols-2">
          {vehicles.map((vehicle) => (
            <li key={vehicle.id} className="flex flex-col gap-3 rounded-md border border-line p-3">
              <div className="flex aspect-video items-center justify-center overflow-hidden rounded-md border border-line bg-sunken">
                {vehicle.image && urls[vehicle.image] ? (
                  <ZoomableImage
                    src={urls[vehicle.image]!}
                    alt={vehicle.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <CarFront className="h-10 w-10 text-fg-muted" aria-hidden="true" />
                )}
              </div>
              <SavedText
                id={`${id}-nome-${vehicle.id}`}
                label="Nome"
                value={vehicle.name}
                max={160}
                disabled={locked}
                onSave={(name) => {
                  if (name.trim()) void change(vehicle, { name: name.trim() });
                }}
              />
              <SavedText
                id={`${id}-notas-${vehicle.id}`}
                label="Notas"
                area
                value={vehicle.notes}
                max={2000}
                disabled={locked}
                onSave={(notes) => void change(vehicle, { notes })}
              />
              {canPlay ? (
                <div className="mt-auto flex flex-wrap items-end gap-2">
                  <label
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-line px-3 text-sm text-fg hover:bg-hover ${locked ? 'pointer-events-none opacity-50' : ''}`}
                  >
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    {vehicle.image ? 'Trocar foto' : 'Pôr foto'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={locked}
                      className="sr-only"
                      aria-label={`Foto de ${vehicle.name}`}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (file) void sendPhoto(vehicle, file);
                      }}
                    />
                  </label>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={locked}
                    icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                    aria-label={`Remover ${vehicle.name}`}
                    onClick={() =>
                      void confirm({
                        title: `Remover ${vehicle.name}?`,
                        description: 'O veículo some da ficha. O dinheiro não volta.',
                        confirmLabel: 'Remover',
                        tone: 'danger',
                      }).then((ok) => {
                        if (ok) void api.update((current) => removeVehicle(current, vehicle.id));
                      })
                    }
                  >
                    Remover
                  </Button>
                  {recipients.length ? (
                    <SelectField
                      id={`${id}-passar-${vehicle.id}`}
                      label="Passar para"
                      value=""
                      disabled={locked}
                      fieldClassName="min-w-40 flex-1"
                      onChange={(event) => {
                        const to = recipients.find((item) => item.id === event.target.value);
                        if (to) void give(vehicle, to);
                      }}
                    >
                      <option value="">Escolha a ficha</option>
                      {recipients.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                          {item.isNpc ? ' (NPC)' : ''}
                        </option>
                      ))}
                    </SelectField>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        {vehicles.length && canPlay && !recipients.length ? (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-fg-muted">
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Para passar um veículo a alguém, o personagem precisa estar numa campanha com outras
            fichas.
          </p>
        ) : null}
      </Card>
      {api.book.gear.length ? (
        <Card>
          <CardHeader
            title="Comprar veículo"
            description={`Desconta do dinheiro (${sheet.money.toLocaleString('pt-BR')}eb) e já entra nesta aba.`}
            action={
              <Button
                size="sm"
                variant={shopOpen ? 'ghost' : 'secondary'}
                aria-expanded={shopOpen}
                onClick={() => setShopOpen((open) => !open)}
              >
                {shopOpen ? 'Fechar o mercado' : 'Abrir o mercado'}
              </Button>
            }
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
        </Card>
      ) : null}
    </div>
  );
}
