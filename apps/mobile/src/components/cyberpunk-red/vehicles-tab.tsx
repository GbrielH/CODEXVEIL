import { listVehicleRecipients, signedMediaUrls, type VehicleRecipient } from '@codexveil/database';
import {
  CP_MAX_VEHICLES,
  newVehicle,
  type CpCatalogItem,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { getSupabase } from '@/lib/supabase';
import { CyberpunkCatalog } from './catalog';
import { usePurchase } from './purchase';
import { NeonCard, eb, type CpMobileApi } from './ui';
import { VehicleCard } from './vehicle-card';
import { VehicleForm } from './vehicle-form';

const onlyVehicles = (item: CpCatalogItem) => item.group === 'vehicle';

/** Veículos do personagem (igual ao site): comprar, placa, visual e passar para outra ficha. */
export function VehiclesTab({ api }: { api: CpMobileApi }) {
  const { sheet, canPlay, busy, characterId } = api;
  const { vehicles } = sheet;
  /** Quem só vê a ficha não compra: o mercado fica de fora. */
  const hasShop = canPlay && api.book.gear.length > 0;
  const full = vehicles.length >= CP_MAX_VEHICLES;
  const purchase = usePurchase(api);
  const [shopOpen, setShopOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [recipients, setRecipients] = useState<VehicleRecipient[]>([]);
  /** Endereços assinados das fotos e para qual lista eles foram pedidos. */
  const [signed, setSigned] = useState<{ images: string; urls: Record<string, string> }>({
    images: '',
    urls: {},
  });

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
    let current = true;
    void signedMediaUrls(getSupabase(), images.split('|'))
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
    <>
      {purchase.extras}
      <NeonCard title="Veículos">
        {canPlay && !adding ? (
          <Button
            compact
            variant="secondary"
            label="Veículo à mão"
            disabled={busy || full}
            onPress={() => setAdding(true)}
          />
        ) : null}
        {adding ? (
          <VehicleForm
            busy={busy}
            onCreate={(model) => void create(model)}
            onClose={() => setAdding(false)}
          />
        ) : null}
        {vehicles.length ? null : (
          <AppText variant="muted">
            {canPlay
              ? `Nenhum veículo. ${hasShop ? 'Compre no mercado abaixo ou acrescente' : 'Acrescente'} um que veio da história.`
              : 'Nenhum veículo.'}
          </AppText>
        )}
        {full && canPlay ? (
          <AppText variant="small">
            A ficha já tem {CP_MAX_VEHICLES} veículos, o máximo. Passe ou remova um para abrir vaga.
          </AppText>
        ) : null}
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
          />
        ))}
        {vehicles.length && canPlay && !recipients.length ? (
          <AppText variant="small">
            Para passar um veículo a alguém, o personagem precisa estar numa campanha com outras
            fichas.
          </AppText>
        ) : null}
      </NeonCard>
      {hasShop ? (
        <NeonCard
          title="Comprar veículo"
          description={`Desconta do dinheiro (${eb(sheet.money)}) e já entra nesta aba. O livro tem ${api.book.gear.filter((item) => item.data.type === 'vehicle').length} modelos; carro que só existe no videogame entra por “Veículo à mão”.`}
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
              disabled={busy || full}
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
