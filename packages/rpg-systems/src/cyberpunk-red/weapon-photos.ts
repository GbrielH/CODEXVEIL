import type { CpVehiclePhoto } from './vehicle-art';

const STEAM = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/';

/**
 * Capturas oficiais de Cyberpunk 2077 para as armas, por chave do catálogo. Vale a regra dos
 * veículos (`CP_VEHICLE_PHOTOS`): só o site mostra, com legenda e aviso. Arma que não está aqui
 * não tem captura oficial em que ela apareça bem.
 */
export const CP_WEAPON_PHOTOS: Readonly<Record<string, CpVehiclePhoto>> = {
  'weapon-malorian-arms-3516': {
    src: '/cyberpunk/armas/malorian-arms-3516.webp',
    model: 'Malorian Arms 3516',
    source: `${STEAM}1091500/f678ed77c2fe7060ac9c64e32e1472e3ec3ab7dc/ss_f678ed77c2fe7060ac9c64e32e1472e3ec3ab7dc.1920x1080.jpg`,
  },
  'weapon-espingarda': {
    src: '/cyberpunk/armas/espingarda.webp',
    model: 'escopeta do jogo',
    similar: 'o livro descreve o tipo, não um modelo',
    source: `${STEAM}1091500/ss_ae4465fa8a44dd330dbeb7992ba196c2f32cabb1.1920x1080.jpg`,
  },
  'weapon-smg': {
    src: '/cyberpunk/armas/smg.webp',
    model: 'submetralhadora do jogo',
    similar: 'o livro descreve o tipo, não um modelo',
    source: `${STEAM}1091500/900f9bda156599fcd235f08ffb64667f9baa1afe/ss_900f9bda156599fcd235f08ffb64667f9baa1afe.1920x1080.jpg`,
  },
  'weapon-arma-branca-pesada': {
    src: '/cyberpunk/armas/arma-branca-pesada.webp',
    model: 'espada do jogo',
    similar: 'o livro descreve o tipo, não um modelo',
    source: `${STEAM}1091500/ss_ae4465fa8a44dd330dbeb7992ba196c2f32cabb1.1920x1080.jpg`,
  },
};

/** Captura da arma, ou `undefined` quando não há. */
export const weaponPhoto = (key: string): CpVehiclePhoto | undefined =>
  Object.hasOwn(CP_WEAPON_PHOTOS, key) ? CP_WEAPON_PHOTOS[key] : undefined;
