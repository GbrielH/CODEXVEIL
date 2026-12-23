'use client';

import {
  vehicleArtKey,
  vehicleArtSvg,
  vehicleModelPhoto,
  type CpVehicleLook,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { ZoomableImage } from '@/components/ui/zoomable-image';

/**
 * Imagem do veículo: a foto do dono ou, sem ela, o desenho do modelo com a cor e a marca dele.
 * Clicar amplia.
 */
export function VehiclePicture({
  vehicle,
  photo,
  className = 'h-full w-full object-cover',
}: {
  vehicle: { key: string; name: string; look?: CpVehicleLook };
  /** Endereço assinado da foto do dono. */
  photo?: string | undefined;
  className?: string;
}) {
  const src =
    photo ??
    vehicleModelPhoto(vehicle) ??
    `data:image/svg+xml,${encodeURIComponent(vehicleArtSvg(vehicleArtKey(vehicle), vehicle.look))}`;
  return <ZoomableImage src={src} alt={vehicle.name} className={className} />;
}
