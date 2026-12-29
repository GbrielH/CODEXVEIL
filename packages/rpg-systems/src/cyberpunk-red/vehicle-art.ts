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

export interface CpVehiclePhoto {
  /** Caminho no site (`apps/web/public`). */
  src: string;
  /** Modelo do jogo que aparece na captura. */
  model: string;
  /** Diferença em relação ao modelo do livro, quando o do jogo é só parecido. */
  similar?: string;
  /** De onde a captura foi baixada em 2026-12-28; a nossa é um recorte 16:9. */
  source: string;
}

/** Aviso que a CD PROJEKT RED pede à vista, em português e com o texto original dela. */
export const CP_VEHICLE_PHOTO_NOTICE =
  'As capturas de Cyberpunk 2077 são da CD PROJEKT RED. Este é um trabalho de fã, não oficial, sem aprovação nem apoio dela.';
export const CP_VEHICLE_PHOTO_NOTICE_EN =
  'This is an unofficial fan work and is not approved/endorsed by CD PROJEKT RED.';

const STEAM = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/';

/**
 * Capturas oficiais de Cyberpunk 2077, por chave do catálogo. **Só o site pode mostrá-las:** as
 * regras de fã da CD PROJEKT RED não permitem aplicativo de celular com material dos jogos, e o app
 * fica com o desenho próprio. Quem não está aqui também: não há captura oficial que sirva.
 */
export const CP_VEHICLE_PHOTOS: Readonly<Record<string, CpVehiclePhoto>> = {
  'vehicle-motocicleta-estradeira': {
    src: '/cyberpunk/veiculos/motocicleta-estradeira.webp',
    model: 'Yaiba Kusanagi “Akashita”',
    similar: 'a do livro é mais simples e lenta',
    source:
      'https://clan.akamai.steamstatic.com/images/35210272/f7aef5ff4a6a735301fca8fc1addf11b038c6ef7.jpg',
  },
  'vehicle-superbike': {
    src: '/cyberpunk/veiculos/superbike.webp',
    model: 'Yaiba Kusanagi CT-3X',
    source: `${STEAM}2138330/ss_36dd158f7fb3d6a0ac30ad67dae3ce6cddfe1ac9.1920x1080.jpg`,
  },
  'vehicle-compact-groundcar': {
    src: '/cyberpunk/veiculos/compact-groundcar.webp',
    model: 'Thorton Galena',
    source: `${STEAM}1091500/ss_e5a94665dbfa5a30931cff2f45cdc0ebea9fcebb.1920x1080.jpg`,
  },
  'vehicle-high-performance-groundcar': {
    src: '/cyberpunk/veiculos/high-performance-groundcar.webp',
    model: 'Quadra Turbo-R V-Tech',
    similar: 'o do livro leva 4 pessoas',
    source: `${STEAM}1091500/ss_526123764d1c628caa1eb62c596f1b732f416c8c.1920x1080.jpg`,
  },
  'vehicle-super-groundcar': {
    src: '/cyberpunk/veiculos/super-groundcar.webp',
    model: 'Rayfield Caliburn',
    source: `${STEAM}1091500/ss_7924f64b6e5d586a80418c9896a1c92881a7905b.1920x1080.jpg`,
  },
  'vehicle-helicoptero': {
    src: '/cyberpunk/veiculos/helicoptero.webp',
    model: 'helicóptero sem nome no jogo',
    source:
      'https://cdn-l-cyberpunk.cdprojektred.com/cyberpunk2077/nightcity/Cyberpunk2077_No_regrets_RGB@2x.jpg',
  },
};

/**
 * Captura do modelo, só para o veículo sem personalização: a foto não muda de cor, então quem
 * escolheu cor, emblema ou “Descaracterizado” vê o desenho pintado do jeito dele.
 */
export const vehicleModelPhoto = (vehicle: {
  key: string;
  look?: CpVehicleLook;
}): CpVehiclePhoto | undefined =>
  vehicle.look?.color || vehicle.look?.emblem || vehicle.look?.plain
    ? undefined
    : Object.hasOwn(CP_VEHICLE_PHOTOS, vehicle.key)
      ? CP_VEHICLE_PHOTOS[vehicle.key]
      : undefined;

/** Legenda da captura: "Na imagem: Quadra Turbo-R V-Tech, de Cyberpunk 2077 (parecido: …)". */
export const vehiclePhotoCaption = (photo: CpVehiclePhoto): string =>
  `Na imagem: ${photo.model}, de Cyberpunk 2077${photo.similar ? ` (parecido: ${photo.similar})` : ''}.`;
