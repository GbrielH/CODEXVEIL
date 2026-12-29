'use client';

import {
  VEHICLE_IMAGE_PREFIX,
  transferVehicle,
  uploadCharacterImage,
  type VehicleRecipient,
} from '@codexveil/database';
import {
  removeVehicle,
  updateVehicle,
  type CpVehicle,
  type CpVehicleLook,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { IMAGE_EXTENSIONS } from '@codexveil/validation';
import { Palette, Send, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { VehiclePhotoCredit, VehiclePicture } from '@/components/cyberpunk-red/vehicle-picture';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import type { useConfirm } from '@/components/ui/use-confirm';
import { failureMessage } from '@/lib/client-errors';
import { prepareImage } from '@/lib/images';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { SavedText, type CpSheetApi } from './api';
import { VehicleGivePanel } from './vehicle-give';
import { VehicleLookPanel } from './vehicle-look';
import { VehiclePlate } from './vehicle-plate';

/** Um veículo da ficha: modelo, placa, apelido, notas, visual e troca de dono. */
export function VehicleCard({
  vehicle,
  api,
  photo,
  photoLoading,
  recipients,
  confirm,
}: {
  vehicle: CpVehicle;
  api: CpSheetApi;
  /** Endereço assinado da foto do dono. */
  photo: string | undefined;
  photoLoading: boolean;
  recipients: VehicleRecipient[];
  confirm: ReturnType<typeof useConfirm>[0];
}) {
  const id = useId();
  const { canPlay, busy, characterId } = api;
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

  const sendPhoto = (original: File) =>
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
        if (await change({ image })) api.notify('success', `Foto de ${vehicle.name} salva.`);
      } catch (error) {
        api.notify('warning', 'A foto não foi enviada', failureMessage(error, 'Tente novamente.'));
      }
    });
  const removePhoto = async () => {
    const ok = await confirm({
      title: 'Tirar a foto?',
      description:
        'Volta a aparecer a imagem do modelo ou, se você escolheu cor ou emblema, o desenho pintado assim. Para usar a foto de novo, será preciso enviar outra vez.',
      confirmLabel: 'Tirar a foto',
      tone: 'danger',
    });
    if (ok && (await change({ image: '' }))) api.notify('success', 'A imagem do modelo voltou.');
  };
  const resetLook = async () => {
    const ok = await confirm({
      title: 'Voltar à imagem do modelo?',
      description: `O veículo volta a aparecer como na loja: saem ${vehicle.image ? 'a foto, ' : ''}a cor e o emblema escolhidos. Placa, apelido e notas ficam.`,
      confirmLabel: 'Voltar à imagem',
      tone: 'primary',
    });
    if (ok && (await change({ image: '', look: { color: '', emblem: '', plain: false } })))
      api.notify('success', 'A imagem do modelo voltou.');
  };

  const give = (to: VehicleRecipient) =>
    api.run(async () => {
      const ok = await confirm({
        title: `Passar ${vehicle.name} para ${to.name}?`,
        description:
          'O veículo sai desta ficha e entra na outra, com a placa, a foto e as notas. Não mexe em dinheiro.',
        confirmLabel: 'Passar o veículo',
        tone: 'primary',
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

  const remove = async () => {
    const ok = await confirm({
      title: `Remover ${vehicle.name}?`,
      description: 'O veículo some da ficha, com a placa e as notas. O dinheiro não volta.',
      confirmLabel: 'Remover',
      tone: 'danger',
    });
    if (ok) await api.update((current) => removeVehicle(current, vehicle.id));
  };

  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-md border border-line p-3">
      <div className="flex aspect-video items-center justify-center overflow-hidden rounded-md border border-line bg-sunken">
        {photoLoading ? (
          <Spinner size="sm" label="Carregando a foto" />
        ) : (
          <VehiclePicture vehicle={vehicle} photo={photo} />
        )}
      </div>
      <div className="min-w-0">
        <VehiclePhotoCredit vehicle={vehicle} hasPhoto={Boolean(vehicle.image)} />
        <h3 className="text-lg leading-tight [overflow-wrap:anywhere]">{vehicle.name}</h3>
        {vehicle.nickname ? (
          <p className="mt-0.5 text-sm text-fg-accent [overflow-wrap:anywhere]">
            “{vehicle.nickname}”
          </p>
        ) : null}
      </div>
      <VehiclePlate vehicle={vehicle} api={api} confirm={confirm} />
      {canPlay ? (
        <>
          <SavedText
            id={`${id}-apelido`}
            label="Apelido (opcional)"
            hint="Como o personagem chama o veículo. O nome do modelo não muda."
            value={vehicle.nickname}
            max={60}
            disabled={busy}
            onSave={(nickname) => void change({ nickname: nickname.trim() })}
          />
          <SavedText
            id={`${id}-notas`}
            label="Notas"
            area
            value={vehicle.notes}
            max={2000}
            disabled={busy}
            onSave={(notes) => void change({ notes })}
          />
          <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <Button
              size="sm"
              variant="secondary"
              aria-expanded={lookOpen}
              icon={<Palette className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setLookOpen((open) => !open)}
            >
              {lookOpen ? 'Fechar o visual' : 'Mudar o visual'}
            </Button>
            {recipients.length ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                icon={<Send className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setGiving(true)}
              >
                Passar para outra ficha
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              disabled={busy}
              icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
              aria-label={`Remover ${vehicle.name}`}
              onClick={() => void remove()}
            >
              Remover
            </Button>
          </div>
          {lookOpen ? (
            <VehicleLookPanel
              vehicle={vehicle}
              disabled={busy}
              onLook={(values) => void changeLook(values)}
              onPhoto={(file) => void sendPhoto(file)}
              onRemovePhoto={() => void removePhoto()}
              onReset={() => void resetLook()}
            />
          ) : null}
        </>
      ) : vehicle.notes ? (
        <p className="text-sm whitespace-pre-wrap text-fg-secondary [overflow-wrap:anywhere]">
          {vehicle.notes}
        </p>
      ) : null}
      {giving ? (
        <VehicleGivePanel
          vehicleName={vehicle.name}
          recipients={recipients}
          onClose={() => setGiving(false)}
          onChoose={(to) => {
            setGiving(false);
            void give(to);
          }}
        />
      ) : null}
    </li>
  );
}
