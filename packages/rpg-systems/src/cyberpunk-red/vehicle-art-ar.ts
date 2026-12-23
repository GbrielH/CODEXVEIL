/** Aeronaves do catálogo, em voo sobre a cidade e viradas para a direita. */
import {
  beam,
  bodyFill,
  darkFill,
  disc,
  glassFill,
  glow,
  line,
  metalFill,
  oval,
  ring,
  rotor,
  shape,
  thrust,
  wheel,
  type Ink,
} from './vehicle-art-kit';
import type { VehicleModel } from './vehicle-art-models';

const TAIL = '#ff2f47';

/** Luz de navegação piscando. */
const blinker = (ink: Ink, x: number, y: number, color: string) =>
  glow(ink, x, y, 22, color, 0.85) + disc(x, y, 3.4, '#ffffff');

const helicopter: VehicleModel = {
  scene: 'ceu',
  color: '#3e5a4c',
  accent: '#ffb547',
  emblem: [330, 212, 19],
  draw: (ink) => {
    const { accent, bright, deep } = ink.paint;
    const glass = glassFill(ink, 146, 226);
    return [
      beam(ink, 478, 238, 150, 88),
      // Cauda comprida, deriva e rotor de cauda.
      shape('M286 164L108 158L96 172L290 214Z', bodyFill(ink, 152, 216)),
      shape('M118 164L84 100L106 98L146 164Z', bodyFill(ink, 98, 168)),
      shape('M124 172L98 208H116L150 176Z', deep),
      shape('M150 158L196 150L204 158L160 168Z', accent),
      disc(94, 126, 31, '#cfe6ff', 0.14),
      ring(94, 126, 31, '#cfe6ff', 1.4, 0.45),
      line('M94 96V156M66 118L122 134', '#d9e6f7', 3, 0.8),
      disc(94, 126, 5, '#59627a'),
      // Cabine em bolha.
      shape(
        'M262 176Q276 146 322 142L402 142Q446 146 472 188Q490 216 478 236Q466 254 424 256H308Q270 252 262 214Z',
        bodyFill(ink, 138, 258),
      ),
      shape('M404 150Q438 156 462 192Q474 214 468 226L410 224L396 150Z', glass),
      shape('M334 152H386L400 222H334Z', glass),
      line('M414 158L432 218M350 158L342 214', '#d8f5ff', 3, 0.35),
      line('M330 148V250M266 200H330M392 226H474', '#06070b', 2, 0.65),
      line('M340 232H356', '#e6ecf7', 3.4, 0.85),
      line('M268 190Q272 158 322 148H400', bright, 2.2, 0.75),
      shape('M266 232H478Q466 254 424 256H308Q276 252 266 232Z', accent, 0.9),
      // Motor, mastro e rotor principal.
      shape('M276 144Q284 122 316 120H372Q392 124 396 142Z', darkFill(ink, 118, 146)),
      line('M288 134H312M288 128H310', '#59627a', 2.6),
      shape('M334 92H346V122H334Z', '#59627a'),
      disc(340, 92, 8, metalFill(ink, 84, 100)),
      rotor(ink, 340, 90, 262, 15),
      // Esquis.
      line('M308 254L296 286M416 254L428 286', '#2b303c', 6),
      line('M258 288H446Q462 288 468 276', '#0c0e14', 8),
      line('M258 287H446Q461 287 467 275', '#8c96a8', 3.6),
      blinker(ink, 88, 100, TAIL),
      blinker(ink, 372, 258, '#7dff9a'),
      glow(ink, 474, 238, 30, '#fff3d6', 0.9),
      disc(472, 238, 6, '#fff3d6'),
    ].join('');
  },
};

const gyrocopter: VehicleModel = {
  scene: 'ceu',
  color: '#e0a81c',
  accent: '#1b1e27',
  emblem: [310, 226, 16],
  draw: (ink) => {
    const { accent, bright } = ink.paint;
    const frame = metalFill(ink, 100, 270);
    return [
      // Rotor livre inclinado, no alto de um mastro simples.
      line('M296 212L286 98M330 208L290 100', '#11131a', 10),
      line('M296 212L286 98M330 208L290 100', frame, 6),
      `<g transform="rotate(-5 288 92)">${rotor(ink, 288, 92, 206, 11)}</g>`,
      disc(288, 95, 8, frame),
      // Tubo da cauda e duas derivas.
      line('M300 240L140 226', '#11131a', 11),
      line('M300 240L140 226', frame, 7),
      shape('M106 174L142 168L166 232L112 240Z', bodyFill(ink, 164, 242)),
      shape('M106 174L142 168L145 177L108 184Z', accent),
      line('M136 172L158 230', '#06070b', 2, 0.55),
      // Motor à mostra e hélice empurrando atrás do banco.
      shape('M222 188H276V234H222Z', darkFill(ink, 186, 236)),
      line('M228 196H270M228 204H270M228 212H270M228 220H270', '#8c96a8', 3),
      disc(248, 182, 9, frame),
      oval(210, 208, 8, 58, '#cfe6ff', 0.24),
      line('M210 152V264', '#d9e6f7', 4, 0.85),
      disc(212, 208, 7, frame),
      // Casulo aberto, para duas pessoas.
      shape(
        'M270 236Q276 196 318 200L366 202Q420 206 468 236Q480 246 462 254Q400 268 318 266Q276 264 270 236Z',
        bodyFill(ink, 192, 268),
      ),
      shape('M282 204Q286 168 306 170L316 206ZM336 204Q342 172 360 174L370 206Z', '#14161d'),
      shape('M388 206Q396 164 414 168Q440 186 448 224Z', '#7fd3ef', 0.42),
      line('M388 206Q396 164 414 168Q440 186 448 224', '#d8f5ff', 2.4, 0.8),
      line('M376 206L388 184L398 188', '#59627a', 4),
      line('M276 226Q280 206 318 206L366 208Q414 212 462 240', bright, 2.4, 0.85),
      shape('M280 246Q380 256 472 244Q470 252 462 254Q400 268 318 266Q286 264 280 246Z', accent),
      // Triciclo.
      line('M300 262L280 288M432 256L444 282', '#59627a', 6),
      wheel(ink, 276, 292, 16, 'disco'),
      wheel(ink, 446, 288, 13, 'disco'),
      beam(ink, 470, 244, 160, 74),
      glow(ink, 470, 244, 28, '#fff3d6', 0.9),
      disc(468, 244, 5, '#fff3d6'),
      blinker(ink, 126, 170, TAIL),
    ].join('');
  },
};

/** Motor vetorado: um casulo que gira e sopra para baixo. */
const nacelle = (ink: Ink, x: number, y: number, size: number, tilt: number) =>
  `<g transform="translate(${x} ${y}) rotate(${tilt})">${
    thrust(ink, [0, 34 * size], [0, 84 * size], 17 * size, '#48c8ff') +
    shape(
      `M${-24 * size} ${-30 * size}Q0 ${-44 * size} ${24 * size} ${-30 * size}L${20 * size} ${32 * size}H${-20 * size}Z`,
      darkFill(ink, -44 * size, 34 * size),
    ) +
    shape(
      `M${-24 * size} ${-30 * size}Q0 ${-44 * size} ${24 * size} ${-30 * size}L${22.6 * size} ${-6 * size}H${-22.6 * size}Z`,
      bodyFill(ink, -46 * size, 0),
    ) +
    line(
      `M${-20 * size} ${8 * size}H${20 * size}M${-19 * size} ${18 * size}H${19 * size}`,
      '#59627a',
      2.6,
    ) +
    line(`M${-18 * size} ${31 * size}H${18 * size}`, '#dff6ff', 4)
  }</g>`;

const av4: VehicleModel = {
  scene: 'ceu',
  color: '#66788f',
  accent: '#ff7a1f',
  emblem: [264, 190, 23],
  draw: (ink) => {
    const { accent, bright, deep } = ink.paint;
    const glass = glassFill(ink, 118, 190);
    return [
      beam(ink, 536, 206, 104, 70),
      // Motores do outro lado, mais escuros.
      `<g opacity="0.55">${nacelle(ink, 204, 214, 0.8, 0)}${nacelle(ink, 418, 214, 0.8, 0)}</g>`,
      // Corpo de furgão voador: alto, com porta de correr.
      shape(
        'M96 196L112 126Q118 108 140 106L392 102Q420 102 440 120L506 178L540 194Q552 204 546 218L528 238H140Q104 236 96 196Z',
        bodyFill(ink, 98, 242),
      ),
      shape('M70 84L140 90L158 108H110Z', accent),
      shape('M66 82L78 82L122 150L104 158Z', bodyFill(ink, 80, 160)),
      shape('M400 112Q420 112 432 124L488 178H396V112Z', glass),
      shape('M330 114H384V168H330Z', glass),
      line('M424 122L410 172M372 120L344 162', '#d8f5ff', 3, 0.35),
      line('M112 124Q120 114 140 113L392 109', bright, 2.4, 0.8),
      line('M206 108V236M320 106V238M390 104V238M96 196H540', '#06070b', 2, 0.65),
      line('M212 176H314', '#1a1d25', 4),
      line('M300 186V204M402 190H420', '#14161d', 5),
      shape('M124 130H194V148H124Z', '#0b0d12'),
      line('M132 136H186M132 142H186', '#59627a', 2.4),
      shape('M110 208H538L528 238H140Q116 236 110 208Z', deep, 0.7),
      line('M124 220H526', accent, 4),
      // Asas curtas que seguram os motores.
      shape('M126 196H214L198 222H142Z', '#1a1d25'),
      shape('M428 196H512L498 222H446Z', '#1a1d25'),
      nacelle(ink, 166, 216, 1.08, 5),
      nacelle(ink, 470, 216, 1.08, 5),
      blinker(ink, 72, 84, TAIL),
      blinker(ink, 320, 240, '#7dff9a'),
      glow(ink, 534, 204, 38, '#bfeaff', 0.95),
      shape('M508 192L540 200L546 212H514Z', '#e9fbff'),
    ].join('');
  },
};

const av9: VehicleModel = {
  scene: 'ceu',
  color: '#8e1230',
  accent: '#35e0ff',
  emblem: [286, 196, 17],
  draw: (ink) => {
    const { accent, bright, deep } = ink.paint;
    return [
      line('M10 150H96M0 176H74M18 236H110M40 262H130', '#d8f0ff', 2, 0.35),
      // Jato principal para trás e sustentação embaixo.
      thrust(ink, [128, 194], [-122, 8], 21, '#48c8ff'),
      thrust(ink, [246, 236], [-26, 62], 14, '#48c8ff'),
      thrust(ink, [410, 236], [-22, 54], 11, '#48c8ff'),
      // Asa de trás do outro lado.
      shape('M196 164L128 96L166 94L268 160Z', deep),
      // Fuselagem de flecha.
      shape(
        'M126 176L190 158L300 146Q352 138 404 158L520 194L598 214L520 230L380 242H200L130 218Z',
        bodyFill(ink, 138, 244),
      ),
      shape('M300 152Q352 140 398 162L446 186Q380 194 282 184Z', glassFill(ink, 142, 192)),
      line('M362 148L372 190', '#0a0d14', 5),
      line('M334 152L314 182M388 162L396 186', '#d8f5ff', 2.8, 0.4),
      // Entrada de ar, asa em delta e canard.
      shape('M250 200L336 196L304 228H236Z', '#07080b'),
      line('M262 208H320M254 218H308', '#59627a', 2.4),
      shape('M300 214L176 214L92 278L150 280L330 232Z', bodyFill(ink, 210, 284)),
      line('M300 218L110 274', bright, 2.2, 0.75),
      shape('M92 278L150 280L170 270L108 268Z', accent),
      shape('M452 208L420 210L392 240L420 240L476 218Z', deep),
      line('M392 240L420 240', accent, 4),
      shape('M192 166L138 92L176 90L262 156Z', bodyFill(ink, 88, 170)),
      shape('M138 92L176 90L188 100L146 103Z', accent),
      line('M132 184L250 166Q344 150 410 172L588 212', bright, 2.2, 0.8),
      line('M450 206L590 214', accent, 3),
      line('M210 162L228 240M346 194L338 240M466 190L456 234', '#06070b', 1.8, 0.6),
      // Bocal.
      shape('M112 172L138 168V224L112 216Z', darkFill(ink, 166, 226)),
      line('M118 178V212M126 176V216', '#8c96a8', 3),
      blinker(ink, 140, 92, TAIL),
      glow(ink, 566, 214, 32, '#bfeaff', 0.9),
      shape('M528 204L584 213L530 214Z', '#e9fbff'),
    ].join('');
  },
};

const aerozep: VehicleModel = {
  scene: 'ceu',
  color: '#a9a08e',
  accent: '#ff5e7a',
  emblem: [330, 140, 38],
  draw: (ink) => {
    const { accent, bright, deep } = ink.paint;
    return [
      // Lemes em cruz.
      shape('M96 132L38 66H92L168 108Z', bodyFill(ink, 62, 134)),
      shape('M96 150L38 218H92L168 176Z', deep),
      shape('M38 66H92L100 74H46Z', accent),
      // Balão com gomos.
      `<ellipse cx="326" cy="142" rx="262" ry="80" fill="${bodyFill(ink, 62, 224)}"/>`,
      line(
        'M112 106Q326 40 548 108M66 136Q326 118 586 136M74 166Q326 196 578 166',
        '#06070b',
        1.6,
        0.4,
      ),
      line('M190 74Q160 142 190 210M326 62V222M462 74Q492 142 462 210', '#06070b', 1.6, 0.32),
      line('M150 86Q326 42 502 86', bright, 3.4, 0.75),
      shape('M72 160Q326 210 580 160Q570 172 556 180Q326 226 96 180Q80 170 72 160Z', accent, 0.85),
      shape('M58 126H96V158H58Z', deep),
      // Conveses de carga e janelas dos quartos.
      line('M212 212V234M440 212V234', '#2b303c', 6),
      shape('M172 230H470L496 248L478 270H188L160 250Z', darkFill(ink, 226, 274)),
      shape('M430 236H472L488 248L482 256H430Z', glassFill(ink, 232, 262)),
      line('M196 244H414', '#ffd98a', 7),
      line(
        'M212 238V250M234 238V250M256 238V250M278 238V250M300 238V250M322 238V250M344 238V250M366 238V250M388 238V250',
        '#14161d',
        4,
      ),
      line('M184 260H474', accent, 2.6),
      // Contêineres pendurados.
      line(
        'M222 270V286M262 270V286M318 270V286M358 270V286M396 270V286M430 270V286',
        '#8c96a8',
        2.4,
      ),
      shape('M212 286H272V314H212Z', '#a5472a'),
      shape('M308 286H368V314H308Z', '#2c6b88'),
      shape('M386 286H440V314H386Z', '#6b7a3a'),
      line(
        'M224 290V310M236 290V310M248 290V310M260 290V310M320 290V310M332 290V310M344 290V310M356 290V310M398 290V310M410 290V310M422 290V310',
        '#0b0d12',
        2.4,
        0.5,
      ),
      // Motores de empurrar.
      shape('M128 222H178V244H128Z', darkFill(ink, 220, 246)),
      oval(126, 233, 6, 30, '#cfe6ff', 0.32),
      line('M126 205V261', '#d9e6f7', 3, 0.8),
      blinker(ink, 588, 142, '#7dff9a'),
      blinker(ink, 44, 68, TAIL),
      blinker(ink, 326, 222, '#fff3d6'),
    ].join('');
  },
};

export const airModels = {
  'vehicle-helicoptero': helicopter,
  'vehicle-gyrocoptero': gyrocopter,
  'vehicle-av-4-polivalente-aerodyne': av4,
  'vehicle-av-9-super-aerodyne': av9,
  'vehicle-aerozep': aerozep,
} satisfies Record<string, VehicleModel>;
