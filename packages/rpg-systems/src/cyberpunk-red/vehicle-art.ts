/** Desenho de cada veículo (arte própria do Codexveil), pintado com a cor e a marca do dono. */
import type { CpVehicleLook } from './sheet';
import { airModels } from './vehicle-art-ar';
import { cpVehicleEmblemColors, emblemMark } from './vehicle-art-emblems';
import { defsOf, paintOf, scene, type Ink } from './vehicle-art-kit';
import type { VehicleModel } from './vehicle-art-models';
import { landModels } from './vehicle-art-terra';
import { streetModels } from './vehicle-art-rua';
import { waterModels } from './vehicle-art-agua';
import { CP_VEHICLE_EMBLEMS, type CpVehicleEmblem } from './vehicle-plate';

export { cpVehicleEmblemColors, cpVehicleEmblemLabels } from './vehicle-art-emblems';

export type CpVehicleArtKey = string;

const MODELS = new Map<string, VehicleModel>(
  Object.entries({ ...landModels, ...streetModels, ...airModels, ...waterModels }),
);

/** Todos os desenhos: os do catálogo (`vehicle-…`) e as silhuetas para veículos da história. */
export const CP_VEHICLE_ART_KEYS: readonly CpVehicleArtKey[] = [...MODELS.keys()];

/** Cinza do veículo descaracterizado, quando o dono não escolheu cor. */
export const CP_PLAIN_COLOR = '#7f858f';

/** Pistas no nome, da mais específica para a mais geral. Marcas são as dos veículos da história. */
const NAME_HINTS: readonly (readonly [RegExp, CpVehicleArtKey])[] = [
  [/\bjet ?ski\b/, 'vehicle-jetski'],
  [/\b(iate|yacht)\b/, 'vehicle-iate'],
  [/\blancha com cabine\b/, 'vehicle-lancha-com-cabine'],
  [/\b(lancha|barco|bote)\b/, 'vehicle-lancha'],
  [/\b(aerozep|zepelim|zeppelin|dirigivel)\b/, 'vehicle-aerozep'],
  [/\bgir[oy]?coptero|\bgyrocopter/, 'vehicle-gyrocoptero'],
  [/\bhelic(optero|opter)?\b/, 'vehicle-helicoptero'],
  [/\bav-?9\b/, 'vehicle-av-9-super-aerodyne'],
  [/\b(av|av-?\d+|aerodyne)\b/, 'vehicle-av-4-polivalente-aerodyne'],
  [/\b(moto|motocicleta|motoca|bike|kusanagi|apollo|chopper)\b/, 'moto'],
  [/blindad|\b(hellhound|behemoth|basilisk|apc|tanque|ragnar)\b/, 'blindado'],
  [/\b(van|furgao|supron|columbus|ambulancia|onibus)\b/, 'van'],
  [/\b(picape|pickup|caminhonete|caminhao|mackinaw|colby)\b/, 'picape'],
  [/\b(galena|makigai|maimai|compacto|hatch)\b/, 'vehicle-compact-groundcar'],
  [
    /\b(esportivo|quadra|turbo|type-?66|shion|mizutani|rayfield|caliburn|aerondight|herrera|supercarro)\b/,
    'esportivo',
  ],
];

const plainText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Qual desenho usar: o do catálogo ou, em veículo da história, o que combina com o nome. */
export function vehicleArtKey(vehicle: { key: string; name: string }): CpVehicleArtKey {
  if (MODELS.has(vehicle.key)) return vehicle.key;
  const name = plainText(vehicle.name);
  const sameName = `vehicle-${name.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  if (MODELS.has(sameName)) return sameName;
  return NAME_HINTS.find(([hint]) => hint.test(name))?.[1] ?? 'seda';
}

const isColor = (value: string | undefined): value is string =>
  value !== undefined && /^#[0-9a-f]{6}$/i.test(value);
const isEmblem = (value: string | undefined): value is CpVehicleEmblem =>
  (CP_VEHICLE_EMBLEMS as readonly string[]).includes(value ?? '');

/**
 * Cor da lataria e marca à mostra: a cor escolhida, senão a da marca, senão a de fábrica.
 * Descaracterizado perde a marca e a faixa dela, mas mantém a cor escolhida; sem escolha, fica
 * cinza, porque a cor da marca entregaria o dono.
 */
export function vehiclePaint(
  key: CpVehicleArtKey,
  look?: Partial<CpVehicleLook>,
): { color: string; accent: string; emblem: CpVehicleEmblem | '' } {
  const model = MODELS.get(key) ?? MODELS.get('seda')!;
  const chosen = isColor(look?.color) ? look.color.toLowerCase() : '';
  if (look?.plain) return { color: chosen || CP_PLAIN_COLOR, accent: '#5b616b', emblem: '' };
  const emblem = isEmblem(look?.emblem) ? look.emblem : '';
  const brand = emblem ? cpVehicleEmblemColors[emblem] : model;
  return {
    color: chosen || brand.color,
    accent: brand.accent,
    emblem,
  };
}

/**
 * SVG completo, 16:9. Sem `look`, a pintura de fábrica mostrada na loja. O tamanho próprio é grande
 * para a imagem encher a tela quando a pessoa amplia.
 */
export function vehicleArtSvg(key: CpVehicleArtKey, look?: CpVehicleLook): string {
  const known = MODELS.has(key) ? key : 'seda';
  const model = MODELS.get(known)!;
  const { color, accent, emblem } = vehiclePaint(known, look);
  const ink: Ink = {
    id: `cpv-${known}-${color.slice(1)}${emblem && `-${emblem}`}${look?.plain ? '-liso' : ''}`,
    paint: paintOf(color, accent),
    defs: new Map(),
  };
  const drawing =
    scene(ink, model.scene, known) +
    model.draw(ink) +
    (emblem ? emblemMark(emblem, model.emblem) : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="1600" height="900">${defsOf(ink)}${drawing}</svg>`;
}

/**
 * Foto por modelo, se um dia houver uma liberada para uso: `chave do catálogo → caminho no site`.
 * Vazio de propósito: hoje todo modelo usa o desenho próprio. Só vale para o veículo sem
 * personalização, porque a foto não muda de cor.
 */
export const CP_VEHICLE_PHOTOS: Readonly<Record<string, string>> = {};

export const vehicleModelPhoto = (vehicle: {
  key: string;
  look?: CpVehicleLook;
}): string | undefined =>
  vehicle.look?.color || vehicle.look?.emblem || vehicle.look?.plain
    ? undefined
    : CP_VEHICLE_PHOTOS[vehicle.key];
