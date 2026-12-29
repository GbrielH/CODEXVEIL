'use client';

import {
  CP_VEHICLE_PHOTO_NOTICE,
  vehicleArtKey,
  vehicleArtSvg,
  vehicleModelPhoto,
  vehiclePhotoCaption,
  type CpVehicleLook,
} from '@codexveil/rpg-systems/cyberpunk-red';
import Link from 'next/link';
import { ZoomableImage } from '@/components/ui/zoomable-image';
import { routes } from '@/lib/routes';

/**
 * Imagem do veículo: a foto do dono; sem ela, a captura oficial do jogo; e, quando não há
 * captura ou o dono mudou a cor ou a marca, o desenho do modelo pintado do jeito dele. Clicar
 * amplia. Ponha `VehiclePhotoCredit` perto: a legenda e o aviso são exigência da CD PROJEKT RED.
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
    vehicleModelPhoto(vehicle)?.src ??
    `data:image/svg+xml,${encodeURIComponent(vehicleArtSvg(vehicleArtKey(vehicle), vehicle.look))}`;
  return <ZoomableImage src={src} alt={vehicle.name} className={className} />;
}

/** Diz qual modelo do jogo está na captura. Não mostra nada quando a imagem é desenho ou foto do dono. */
export function VehiclePhotoCredit({
  vehicle,
  hasPhoto = false,
}: {
  vehicle: { key: string; look?: CpVehicleLook };
  /** O dono enviou uma foto, e é ela que aparece. */
  hasPhoto?: boolean;
}) {
  const official = hasPhoto ? undefined : vehicleModelPhoto(vehicle);
  return official ? <p className="text-xs text-fg-muted">{vehiclePhotoCaption(official)}</p> : null;
}

/** Aviso de trabalho de fã: uma vez por tela em que houver captura do jogo. */
export function VehiclePhotoNotice() {
  return (
    <p className="text-xs text-fg-muted">
      {CP_VEHICLE_PHOTO_NOTICE}{' '}
      <Link href={routes.licenses} className="underline underline-offset-4">
        Ver licenças
      </Link>
    </p>
  );
}
