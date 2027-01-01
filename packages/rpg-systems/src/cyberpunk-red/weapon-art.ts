import type { CpBook } from './books/pack';

export interface CpWeaponPicture {
  key: string;
  name: string;
  mode?: string;
  range?: string;
  skill?: string;
}

const models = {
  'weapon-arma-branca-leve': 'knife',
  'weapon-arma-branca-media': 'machete',
  'weapon-arma-branca-pesada': 'sword',
  'weapon-arma-branca-muito-pesada': 'axe',
  'weapon-pistola-media': 'pistol',
  'weapon-pistola-pesada': 'heavyPistol',
  'weapon-pistola-muito-pesada': 'revolver',
  'weapon-smg': 'smg',
  'weapon-smg-pesada': 'heavySmg',
  'weapon-espingarda': 'shotgun',
  'weapon-rifle-de-assalto': 'assault',
  'weapon-rifle-sniper': 'sniper',
  'weapon-arco-bestas': 'bow',
  'weapon-lancador-de-granadas': 'grenade',
  'weapon-lanca-misseis': 'rocket',
  'weapon-pistola-de-ar': 'air',
  'weapon-battleglove': 'glove',
  'weapon-constitution-arms-hurricane-assault-weapon': 'drumShotgun',
  'weapon-pistola-de-dardos': 'dart',
  'weapon-lanca-chamas': 'flame',
  'weapon-kendachi-mono-three': 'mono',
  'weapon-malorian-arms-3516': 'longPistol',
  'weapon-micro-ondas': 'microwave',
  'weapon-lancador-de-granadas-militech-cowboy-u-56': 'drumGrenade',
  'weapon-rhinemetall-emg-86-railgun': 'rail',
  'weapon-shrieker': 'sonic',
  'weapon-bastao-de-choque': 'baton',
  'weapon-arma-de-choque': 'stun',
  'weapon-tsunami-arms-helix': 'rotary',
} as const;

export type CpWeaponArtKey = (typeof models)[keyof typeof models];

export const CP_WEAPON_ART_KEYS = Object.keys(models);

/** Inclui a manopla, que o catálogo classifica como arma mesmo sem dados de ataque. */
export function bookWeapon(
  book: CpBook,
  item: { kind: string; key: string } | undefined,
): CpWeaponPicture | undefined {
  if (item?.kind !== 'cp_gear') return undefined;
  const entry = book.gear.find((gear) => gear.key === item.key);
  if (!entry || entry.data.type !== 'weapon') return undefined;
  return { ...entry.data.weapon, key: entry.key, name: entry.name };
}

export function weaponArtKey(weapon: CpWeaponPicture): CpWeaponArtKey {
  if (Object.hasOwn(models, weapon.key)) return models[weapon.key as keyof typeof models];
  const text = `${weapon.name} ${weapon.key} ${weapon.range ?? ''} ${weapon.skill ?? ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (/manopla|glove|soqueira|briga|brawling|martial-arts/.test(text)) return 'glove';
  if (/wolvers|garra|estripador|arranhador|faca|punhal|knife/.test(text)) return 'knife';
  if (/bastao|cassetete|baton/.test(text)) return 'baton';
  if (/machado|marreta|axe|muito pesada.*branca/.test(text)) return 'axe';
  if (/katana|mono-three/.test(text)) return 'mono';
  if (/espada|sabre|sword|lamina/.test(text)) return 'sword';
  if (/machete|facao|taco/.test(text)) return 'machete';
  if (/arco|besta|bow|archery/.test(text)) return 'bow';
  if (/granada|grenade/.test(text)) return 'grenade';
  if (/missil|misseis|rocket|bazuca/.test(text)) return 'rocket';
  if (/chama|flame/.test(text)) return 'flame';
  if (/rail|eletromagnet/.test(text)) return 'rail';
  if (/sniper|precisao|franco.atirador/.test(text)) return 'sniper';
  if (/espingarda|shotgun|escopeta/.test(text)) return 'shotgun';
  if (/smg|submetralhadora/.test(text)) return 'smg';
  if (/metralhadora|rotativ|minigun/.test(text)) return 'rotary';
  if (/rifle|fuzil|assault|shoulder-arms/.test(text)) return 'assault';
  if (/dardo|dart/.test(text)) return 'dart';
  if (/choque|stun|eletric/.test(text)) return 'stun';
  if (/revolver|pistola muito pesada/.test(text)) return 'revolver';
  if (/pistola pesada/.test(text)) return 'heavyPistol';
  if (/pistola|pistol|handgun/.test(text)) return 'pistol';
  if (/branca|melee/.test(text) || weapon.mode === 'melee') return 'knife';
  return 'pistol';
}

// Apenas formas e cores locais. Nenhum dado do usuário entra no XML.
const steel = '#51647f';
const dark = '#17253e';
const light = '#a7c5de';
const cyan = '#48f5ed';
const pink = '#ff527f';
const ink = '#091121';

const path = (d: string, fill = steel, stroke = ink, width = 2) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;

const line = (d: string, color = cyan, width = 2) => path(d, 'none', color, width);

const box = (x: number, y: number, w: number, h: number, fill = steel, r = 2) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${ink}" stroke-width="2"/>`;

const circle = (x: number, y: number, r: number, fill = steel) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${ink}" stroke-width="2"/>`;

const grooves = (x: number, y: number, count: number, color = dark) =>
  Array.from({ length: count }, (_, i) => line(`M${x + i * 6} ${y}l-3 8`, color, 2)).join('');

const grip = (x: number, y: number) =>
  path(`M${x} ${y}h24l-9 34h-22l3-9z`, dark) +
  line(`M${x + 5} ${y + 6}l-5 21h12`, light) +
  line(`M${x + 4} ${y + 12}h10m-12 6h10m-12 6h10`, steel);

const trigger = (x: number, y: number) =>
  line(`M${x} ${y}v12h20l5-12`, light, 3) + line(`M${x + 10} ${y}q-3 5 2 7`, pink);

const stock =
  path('M23 49h49l10 7v15H57L28 89h-9z', dark) +
  path('M26 54h34l-26 18h-9z') +
  line('M22 51l-3 34', pink, 4) +
  line('M31 58h17', light);

const scope =
  box(85, 27, 72, 13, dark, 5) +
  box(79, 24, 16, 19) +
  box(149, 23, 20, 21) +
  box(108, 21, 13, 8) +
  box(102, 40, 8, 10, dark) +
  box(136, 40, 8, 10, dark) +
  line('M164 27v13', cyan, 3) +
  line('M100 31h38', light);

const drum = (x: number, y: number) =>
  circle(x, y, 22, dark) +
  circle(x, y, 16) +
  circle(x, y, 8, ink) +
  line(`M${x - 14} ${y}a14 14 0 0 1 14-14`, pink, 3);

function pistol(kind: CpWeaponArtKey): string {
  const length = kind === 'longPistol' ? 143 : kind === 'heavyPistol' ? 123 : 105;
  const end = 72 + length;
  const body =
    grip(85, 69) +
    trigger(105, 69) +
    path(`M68 60H${end - 11}l-9 12H81L68 67z`, dark) +
    box(74, 39, length, 24) +
    box(83, 34, 13, 6, dark) +
    box(end - 12, 34, 8, 6, dark) +
    grooves(88, 44, 4) +
    line(`M111 45H${end - 9}`, cyan, 3) +
    line(`M83 59H${end - 5}`, light) +
    box(end, 44, 7, 15, ink);

  switch (kind) {
    case 'revolver':
      return (
        grip(76, 70) +
        trigger(101, 70) +
        path('M65 48l12-10h50v33H76L65 60z', dark) +
        box(121, 40, 86, 18) +
        box(127, 57, 56, 8, dark) +
        circle(107, 56, 20) +
        circle(107, 56, 11, dark) +
        circle(107, 56, 4, pink) +
        line('M134 45h65', cyan, 3) +
        box(197, 34, 9, 6)
      );
    case 'heavyPistol':
      return body + box(132, 62, 57, 12, dark) + grooves(150, 64, 5, pink);
    case 'longPistol':
      return (
        body +
        path('M125 63h80l-11 13h-62z', dark) +
        grooves(155, 65, 7, light) +
        box(207, 37, 13, 29, steel, 1) +
        line('M211 42v18', pink)
      );
    case 'air':
      return body + box(128, 68, 56, 16, dark, 8) + line('M139 73h34', cyan, 3);
    case 'dart':
      return (
        body +
        box(125, 30, 46, 10, dark, 5) +
        line('M131 35h34', pink) +
        line('M182 51h29', light, 4) +
        path('M211 46l12 5-12 5z', cyan)
      );
    case 'microwave':
      return (
        body +
        path('M155 35h28l21 7v25l-21 7h-28z', dark) +
        grooves(165, 45, 5, cyan) +
        line('M211 42q13 12 0 24m8-30q20 18 0 36', pink, 3)
      );
    case 'sonic':
      return (
        body +
        path('M155 43l40-16v55l-40-19z', dark) +
        line('M190 33v43', cyan, 4) +
        line('M204 41q12 13 0 26m9-34q21 21 0 42', cyan, 3)
      );
    case 'stun':
      return (
        body +
        box(155, 37, 25, 30, dark) +
        line('M178 42h24m-24 20h24', light, 5) +
        line('M204 42l-7 9h11l-7 11', pink, 3)
      );
    default:
      return body;
  }
}

function longGun(kind: CpWeaponArtKey): string {
  const receiver =
    grip(82, 69) +
    trigger(104, 69) +
    path('M64 47h91l11 10-7 16H64z') +
    box(69, 43, 78, 6, dark) +
    line('M73 53h63', cyan, 3) +
    box(81, 58, 28, 7, dark) +
    circle(118, 63, 3, pink);

  const barrel = box(145, 49, 84, 12, dark) + box(223, 46, 18, 18) + grooves(231, 51, 2);
  const handguard = box(143, 46, 54, 23) + grooves(153, 53, 7) + line('M149 65h41', pink);
  const mag = path('M124 71h20l9 29-21 5-7-18z', dark) + line('M132 77l6 21', light);

  switch (kind) {
    case 'smg':
    case 'heavySmg':
      return (
        (kind === 'heavySmg' ? stock : line('M70 52H37v27l33-14', light, 5)) +
        receiver +
        box(151, 50, kind === 'heavySmg' ? 64 : 37, 14, dark) +
        box(151, 45, 28, 24) +
        grooves(160, 51, 3) +
        path('M123 72h16l-3 37h-18z', dark) +
        line('M124 101h10', pink, 3) +
        (kind === 'heavySmg' ? box(169, 68, 13, 24, dark) + box(99, 32, 24, 12) : '')
      );
    case 'shotgun':
    case 'drumShotgun':
      return (
        stock +
        receiver +
        box(141, 46, 101, 11, dark) +
        box(150, 58, 83, 9) +
        box(155, 58, 49, 17, dark) +
        grooves(165, 62, 6, light) +
        line('M151 49h83', cyan) +
        (kind === 'drumShotgun' ? drum(135, 83) + box(92, 32, 30, 12) : '')
      );
    case 'sniper':
      return (
        stock +
        receiver +
        scope +
        box(148, 49, 94, 8, dark) +
        box(229, 45, 22, 16) +
        box(151, 56, 40, 12) +
        box(121, 72, 18, 17, dark) +
        line('M183 68l-16 34m16-34 17 34', light, 4) +
        line('M162 103h10m23 0h10', pink, 3)
      );
    case 'grenade':
    case 'drumGrenade':
      return (
        stock +
        receiver +
        box(123, 39, 104, 37, dark, 8) +
        box(215, 36, 18, 43) +
        box(130, 44, 68, 27) +
        grooves(144, 52, 8) +
        line('M135 47h60', pink, 3) +
        (kind === 'drumGrenade' ? drum(152, 82) : box(150, 75, 19, 17, dark))
      );
    case 'rail':
      return (
        stock +
        receiver +
        scope +
        mag +
        box(143, 43, 100, 11, dark) +
        box(143, 62, 100, 11, dark) +
        line('M145 58h100', cyan, 4) +
        box(153, 39, 10, 37) +
        box(174, 39, 10, 37) +
        box(195, 39, 10, 37) +
        line('M157 44v27m21-27v27m21-27v27', pink, 2)
      );
    case 'rotary':
      return (
        stock +
        receiver +
        drum(123, 85) +
        box(133, 38, 26, 42, dark) +
        box(154, 40, 78, 8) +
        box(154, 52, 78, 8, light) +
        box(154, 64, 78, 8) +
        box(171, 37, 10, 39, dark) +
        box(219, 37, 17, 39, dark) +
        line('M226 42v29', pink, 3) +
        line('M81 43V29h40v14', light, 5)
      );
    case 'flame':
      return (
        stock +
        receiver +
        box(131, 68, 47, 33, dark, 12) +
        line('M143 72v24m21-24v24', pink, 5) +
        line('M151 69Q192 103 214 60', light, 4) +
        box(147, 47, 78, 12, dark) +
        path('M217 40l18 5v18l-18 5z') +
        path('M239 62q-4-12 6-23 0 10 6 12 5 10-6 15z', pink) +
        line('M245 60v-5', '#ffe99d', 3)
      );
    default:
      return stock + receiver + mag + barrel + handguard + box(94, 31, 23, 12, dark);
  }
}

function drawing(kind: CpWeaponArtKey): string {
  const handle =
    box(31, 54, 62, 17, dark, 6) +
    grooves(43, 58, 8, light) +
    box(84, 42, 9, 41) +
    line('M88 46v32', pink);
  switch (kind) {
    case 'knife':
      return (
        handle +
        path('M93 49h75l47 13-47 13H93z', light) +
        path('M98 52h68l30 9H98z', steel) +
        line('M102 70h62l33-8', cyan, 3)
      );
    case 'machete':
      return (
        handle +
        path('M93 48l118-12 19 12-11 25-126 3z', steel) +
        path('M94 66l112-8 22-9-10 23-124 3z', light) +
        line('M98 72l116-3 9-12', cyan, 3)
      );
    case 'sword':
      return (
        handle +
        path('M93 48h124l32 14-32 14H93z', light) +
        path('M96 51h119l22 11H96z', steel) +
        line('M98 63h131', cyan, 3) +
        line('M85 36v53', light, 5)
      );
    case 'mono':
      return (
        handle +
        path('M93 54Q188 57 244 27Q222 68 93 71z', dark) +
        line('M95 69Q217 68 242 29', cyan, 4) +
        line('M99 58Q175 59 222 42', pink)
      );
    case 'axe':
      return (
        path('M30 61l182-9 1 15-183 9z', dark) +
        grooves(45, 64, 9, light) +
        path('M166 23q32 20 61 1l-4 27-13 10 15 12 5 27q-35-19-63 2l14-39z') +
        path('M221 30q-10 29 4 63l-17-20-3-22z', light) +
        line('M225 28q-11 31 3 68', cyan, 4) +
        box(183, 46, 16, 30, dark) +
        line('M189 51v19', pink, 3)
      );
    case 'baton':
      return (
        box(34, 53, 68, 20, dark, 6) +
        grooves(45, 59, 8, light) +
        box(96, 46, 13, 34) +
        box(108, 53, 115, 20, dark, 8) +
        line('M116 58h99m-99 10h99', cyan, 3) +
        line('M133 51l9 22 9-22 9 22 9-22 9 22 9-22', pink, 3)
      );
    case 'glove':
      return (
        path('M48 44l51-13 56 9 24 17-11 32-56 13-54-15z', dark) +
        box(46, 43, 37, 48) +
        path('M87 41l57 4 17 13-10 27-48 10-16-15z') +
        [0, 1, 2, 3]
          .map(
            (i) =>
              box(144 + i * 12, 25 + i * 8, 29, 17, light, 6) +
              line(`M${150 + i * 12} ${30 + i * 8}h14`, cyan, 3),
          )
          .join('') +
        path('M104 65l35-13 18 9-14 11-23 11z', light) +
        line('M55 52v30m10-30v30', pink, 4) +
        circle(105, 52, 7, cyan)
      );
    case 'bow':
      return (
        line('M177 13Q75 17 97 63Q75 109 177 113', steel, 8) +
        line('M176 13L45 63l131 50', light, 2) +
        line('M177 13Q95 22 97 49m0 28q-2 27 80 36', cyan, 3) +
        box(91, 48, 13, 30, dark) +
        line('M43 63h178', pink, 3) +
        path('M219 55l20 8-20 8z', light) +
        path('M44 63l-13-8h19l10 8-10 8H31z', steel)
      );
    case 'rocket':
      return (
        grip(94, 71) +
        trigger(113, 71) +
        box(28, 37, 197, 39, dark, 12) +
        path('M22 31h19v51H22L13 72V41z') +
        path('M212 31h16l15 9v32l-15 10h-16z') +
        box(66, 41, 108, 31) +
        box(74, 35, 11, 44, dark) +
        box(165, 35, 11, 44, dark) +
        line('M95 47h61', cyan, 4) +
        grooves(108, 56, 7) +
        line('M220 37v39', pink, 4) +
        box(96, 21, 48, 15, dark) +
        line('M104 27h31', light)
      );
    case 'pistol':
    case 'heavyPistol':
    case 'revolver':
    case 'air':
    case 'dart':
    case 'longPistol':
    case 'microwave':
    case 'sonic':
    case 'stun':
      return pistol(kind);
    default:
      return longGun(kind);
  }
}

/** Ilustração original em perfil, com a mesma proporção no navegador e no app. */
export function weaponArtSvg(kind: CpWeaponArtKey): string {
  const grid = Array.from({ length: 12 }, (_, i) => `M${i * 24} 0v144`).join('');
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 264 144">',
    '<rect width="264" height="144" rx="10" fill="#0b1426"/>',
    line(`${grid}M0 24h264M0 48h264M0 72h264M0 96h264M0 120h264`, '#17263e', 1),
    line('M10 29V11h22m200 0h22v18M10 115v18h22m200 0h22v-18', '#35647b', 2),
    line('M110 132h44', pink, 2),
    '<g transform="translate(0 8)">',
    drawing(kind),
    '</g></svg>',
  ].join('');
}
