'use client';

import {
  vehiclePhotoCaption,
  weaponArtKey,
  weaponArtSvg,
  weaponPhoto,
  type CpWeaponPicture,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { ZoomableImage } from '@/components/ui/zoomable-image';
import { VehiclePhotoNotice } from './vehicle-picture';

export function WeaponPicture({ weapon }: { weapon: CpWeaponPicture | undefined }) {
  if (!weapon || (!weapon.key && /^(brawling|martial-arts)$/.test(weapon.skill ?? ''))) {
    return null;
  }
  const photo = weaponPhoto(weapon.key);
  const src =
    photo?.src ?? `data:image/svg+xml,${encodeURIComponent(weaponArtSvg(weaponArtKey(weapon)))}`;
  return (
    <figure className="flex min-w-0 flex-wrap items-center gap-2">
      <div className="w-32 shrink-0 overflow-hidden rounded-md border border-line">
        <ZoomableImage
          src={src}
          alt={weapon.name}
          className={`h-[72px] w-full ${photo ? 'object-cover' : 'object-contain'}`}
        />
      </div>
      {photo ? (
        <figcaption className="min-w-0 flex-1 basis-32 text-xs text-fg-muted">
          {vehiclePhotoCaption(photo)}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function WeaponPhotoNotice({ weapons }: { weapons: readonly { key: string }[] }) {
  return weapons.some((weapon) => weaponPhoto(weapon.key)) ? <VehiclePhotoNotice /> : null;
}
