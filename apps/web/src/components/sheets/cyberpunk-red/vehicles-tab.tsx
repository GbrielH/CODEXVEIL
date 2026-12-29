'use client';

import { listVehicleRecipients, signedMediaUrls, type VehicleRecipient } from '@codexveil/database';
import {
  CP_MAX_VEHICLES,
  newVehicle,
  vehicleModelPhoto,
  type CpCatalogItem,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CyberpunkCatalog } from '@/components/cyberpunk-red/catalog';
import { VehiclePhotoNotice } from '@/components/cyberpunk-red/vehicle-picture';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/use-confirm';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import type { CpSheetApi } from './api';
import { usePurchase } from './purchase';
import { VehicleCard } from './vehicle-card';
import { VehicleForm } from './vehicle-form';

const onlyVehicles = (item: CpCatalogItem) => item.group === 'vehicle';

/** Veículos do personagem: comprar, trocar a placa, mudar o visual e passar para outra ficha. */
export function VehiclesTab({ api }: { api: CpSheetApi }) {
  const { sheet, canPlay, busy, characterId } = api;
  const { vehicles } = sheet;
  /** Quem só vê a ficha não compra: o mercado fica de fora. */
  const hasShop = canPlay && api.book.gear.length > 0;
  const [shopOpen, setShopOpen] = useState(false);
  const models = api.book.gear.filter((item) => item.data.type === 'vehicle').length;
  /** Alguma captura do jogo na tela: o aviso da CD PROJEKT RED precisa aparecer junto. */
  const showsGame = vehicles.some((item) => !item.image && vehicleModelPhoto(item));
  const full = vehicles.length >= CP_MAX_VEHICLES;
  const purchase = usePurchase(api);
  const [confirm, dialog] = useConfirm();
  const [adding, setAdding] = useState(false);
  const [recipients, setRecipients] = useState<VehicleRecipient[]>([]);
  /** Endereços assinados das fotos e para qual lista eles foram pedidos. */
  const [signed, setSigned] = useState<{ images: string; urls: Record<string, string> }>({
    images: '',
    urls: {},
  });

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
    let current = true;
    void signedMediaUrls(getSupabaseBrowserClient(), images.split('|'))
      .catch(() => ({}))
      .then((urls) => {
        if (current) setSigned({ images, urls });
      });
    return () => {
      current = false;
    };
  }, [images]);

  const create = (model: string) =>
    api.run(async () => {
      const made = newVehicle({ name: model });
      const saved = await api.update((current) =>
        current.vehicles.length < CP_MAX_VEHICLES
          ? { ...current, vehicles: [...current.vehicles, made] }
          : current,
      );
      if (!saved) return;
      setAdding(false);
      api.notify('success', `${made.name} está na ficha.`, `Placa ${made.plate}.`);
    });

  return (
    <div className="flex flex-col gap-6">
      {dialog}
      {purchase.extras}
      {adding ? (
        <VehicleForm
          busy={busy}
          onCreate={(model) => void create(model)}
          onClose={() => setAdding(false)}
        />
      ) : null}
      <Card>
        <CardHeader
          title="Veículos"
          action={
            canPlay ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy || full}
                icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setAdding(true)}
              >
                Veículo à mão
              </Button>
            ) : null
          }
        />
        {vehicles.length ? null : (
          <p className="text-sm text-fg-muted">
            {canPlay
              ? `Nenhum veículo. ${hasShop ? 'Compre no mercado abaixo ou acrescente' : 'Acrescente'} um que veio da história.`
              : 'Nenhum veículo.'}
          </p>
        )}
        {full && canPlay ? (
          <p className="mb-3 text-sm text-fg-muted">
            A ficha já tem {CP_MAX_VEHICLES} veículos, o máximo. Passe ou remova um para abrir vaga.
          </p>
        ) : null}
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {vehicles.map((vehicle) => (
            <VehicleCard
              key={vehicle.id}
              vehicle={vehicle}
              api={api}
              photo={signed.urls[vehicle.image]}
              photoLoading={
                Boolean(vehicle.image) && !signed.urls[vehicle.image] && signed.images !== images
              }
              recipients={recipients}
              confirm={confirm}
            />
          ))}
        </ul>
        {vehicles.length && canPlay && !recipients.length ? (
          <p className="mt-3 text-xs text-fg-muted">
            Para passar um veículo a alguém, o personagem precisa estar numa campanha com outras
            fichas.
          </p>
        ) : null}
      </Card>
      {hasShop ? (
        <Card>
          <CardHeader
            title="Comprar veículo"
            description={`Desconta do dinheiro (${sheet.money.toLocaleString('pt-BR')}eb) e já entra nesta aba. O livro tem ${models} modelos; carro que só existe no videogame entra por “Veículo à mão”.`}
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
              disabled={busy || full}
              limit={sheet.money}
              filter={onlyVehicles}
              onAdd={(line, item) => void purchase.buy(line, item, null)}
            />
          ) : null}
        </Card>
      ) : null}
      {showsGame ? <VehiclePhotoNotice /> : null}
    </div>
  );
}
