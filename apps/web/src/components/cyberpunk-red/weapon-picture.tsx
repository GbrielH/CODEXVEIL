'use client';

import { vehiclePhotoCaption, weaponPhoto } from '@codexveil/rpg-systems/cyberpunk-red';
import { ZoomableImage } from '@/components/ui/zoomable-image';
import { VehiclePhotoNotice } from './vehicle-picture';

/** Captura oficial da arma, com a legenda. Arma sem captura não mostra nada. */
export function WeaponPicture({ weapon }: { weapon: { key: string; name: string } }) {
  const photo = weaponPhoto(weapon.key);
  if (!photo) return null;
  return (
    <figure className="flex items-center gap-3">
      <div className="w-28 shrink-0">
        <ZoomableImage
          src={photo.src}
          alt={weapon.name}
          className="h-16 w-28 rounded-md object-cover"
        />
      </div>
      <figcaption className="text-xs text-fg-muted">{vehiclePhotoCaption(photo)}</figcaption>
    </figure>
  );
}

/** Aviso de trabalho de fã, uma vez por tela em que houver captura. */
export function WeaponPhotoNotice({ weapons }: { weapons: readonly { key: string }[] }) {
  return weapons.some((weapon) => weaponPhoto(weapon.key)) ? <VehiclePhotoNotice /> : null;
}
