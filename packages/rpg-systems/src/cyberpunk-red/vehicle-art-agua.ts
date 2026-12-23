/** Embarcações do catálogo, de lado e viradas para a direita. */
import {
  beam,
  bodyFill,
  darkFill,
  disc,
  glassFill,
  glow,
  line,
  linear,
  metalFill,
  shape,
  type Ink,
} from './vehicle-art-kit';
import type { VehicleModel } from './vehicle-art-models';

const TAIL = '#ff2f47';

/** Água na frente do casco: esconde o fundo e leva a espuma da proa à popa. */
const waterline = (ink: Ink, left: number, right: number, y: number) =>
  shape(
    `M0 ${y + 8}Q${left - 20} ${y + 2} ${left + 30} ${y + 4}T${(left + right) / 2} ${y + 5}T${right - 20} ${y + 1}Q${right + 60} ${y + 6} 640 ${y + 8}V360H0Z`,
    linear(
      ink,
      [0, y, 0, 360],
      [
        [0, '#14466a', 0.96],
        [0.3, '#0b2540', 0.96],
        [1, '#040a14', 0.96],
      ],
    ),
  ) +
  shape(
    `M${left + 16} ${y + 10}H${right - 30}L${right - 70} ${y + 44}H${left + 50}Z`,
    linear(
      ink,
      [0, y + 8, 0, y + 46],
      [
        [0, ink.paint.light, 0.36],
        [1, ink.paint.base, 0],
      ],
    ),
  ) +
  line(
    `M${left - 6} ${y + 5}Q${left + 60} ${y + 1} ${(left + right) / 2} ${y + 6}T${right} ${y + 1}`,
    '#e8f8ff',
    4,
    0.85,
  ) +
  line(
    `M${left - 70} ${y + 12}H${left + 10}M${left - 110} ${y + 22}H${left - 30}M${left - 60} ${y + 32}H${left + 40}M${right - 40} ${y + 14}H${right + 44}M${right - 100} ${y + 26}H${right - 20}`,
    '#bfe6f7',
    2.6,
    0.5,
  );

/** Leque de água levantado atrás do casco. */
const spray = (x: number, y: number, size: number) =>
  shape(
    `M${x} ${y}Q${x - 46 * size} ${y - 4 * size} ${x - 92 * size} ${y - 50 * size}Q${x - 74 * size} ${y - 8 * size} ${x - 118 * size} ${y - 12 * size}Q${x - 78 * size} ${y + 8 * size} ${x} ${y + 12 * size}Z`,
    '#dff5ff',
    0.55,
  ) +
  line(
    `M${x - 60 * size} ${y - 44 * size}h.1M${x - 100 * size} ${y - 62 * size}h.1M${x - 116 * size} ${y - 36 * size}h.1M${x - 80 * size} ${y - 66 * size}h.1M${x - 132 * size} ${y - 24 * size}h.1`,
    '#ffffff',
    4 * size,
    0.8,
  );

const jetski: VehicleModel = {
  scene: 'agua',
  color: '#1f8fd6',
  accent: '#ffd23d',
  emblem: [410, 238, 17],
  draw: (ink) => {
    const { accent, bright } = ink.paint;
    return [
      spray(176, 262, 1.15),
      // Casco curto, com o bico levantado.
      shape(
        'M168 236L186 270Q210 282 300 282H420Q478 276 522 206Q500 204 470 208L350 222L196 222Q170 224 168 236Z',
        bodyFill(ink, 200, 284),
      ),
      shape(
        'M168 238L176 254L450 248Q486 232 508 206L522 206Q482 268 430 274H210Q188 274 182 264Z',
        accent,
        0.9,
      ),
      shape(
        'M168 238L180 262Q192 274 220 274H424Q470 262 500 222L508 226Q472 278 420 284H300Q210 284 186 270Z',
        darkFill(ink, 236, 286),
      ),
      // Capô alto, banco de moto e guidão.
      shape(
        'M344 224Q352 178 392 164Q424 158 446 178L500 208L470 214L350 230Z',
        bodyFill(ink, 156, 232),
      ),
      shape('M358 214Q368 184 398 174L414 178Q386 194 376 220Z', '#0a0b10'),
      shape('M196 222Q200 194 222 192L286 186Q328 186 352 202L346 226H200Z', '#14161d'),
      line('M208 206Q224 200 286 196Q322 196 342 206', '#4a5161', 3),
      shape('M196 222H350L346 234H200Z', accent),
      line('M392 166L370 132L346 130', '#11131a', 9),
      line('M392 166L370 132', '#8c96a8', 5),
      line('M374 131L342 129', '#14161d', 10),
      shape('M388 162Q396 132 416 136L440 172Z', '#7fd3ef', 0.5),
      line('M388 162Q396 132 416 136L440 172', '#d8f5ff', 2.4, 0.8),
      line('M400 164Q424 164 444 182L494 208', bright, 2.6, 0.85),
      line('M452 196L482 208M440 200L468 211', '#0a0b10', 3.4),
      glow(ink, 492, 210, 30, '#bfeaff', 0.9),
      shape('M466 200L504 206L496 214L468 212Z', '#e9fbff'),
      glow(ink, 178, 236, 24, TAIL, 0.8),
      shape('M170 228H188V240H172Z', TAIL),
      waterline(ink, 164, 474, 264),
    ].join('');
  },
};

const speedboat: VehicleModel = {
  scene: 'agua',
  color: '#c42532',
  accent: '#f2f5ff',
  emblem: [300, 238, 18],
  draw: (ink) => {
    const { accent, bright } = ink.paint;
    return [
      spray(94, 266, 1),
      // Motor de popa.
      shape('M62 178Q64 162 84 162H104Q118 164 118 180V206H66Z', darkFill(ink, 158, 208)),
      line('M70 184H114', accent, 4),
      shape('M76 206H104V276H84Z', '#1d2029'),
      // Casco baixo e pontudo, sem teto.
      shape(
        'M96 208L346 200Q470 192 592 188Q560 246 486 276H140Q108 262 96 208Z',
        bodyFill(ink, 186, 280),
      ),
      shape('M98 220L340 212Q470 204 584 196L576 208Q470 218 340 226L102 234Z', accent),
      shape('M116 256H520Q504 268 486 276H140Q126 270 116 256Z', darkFill(ink, 250, 280)),
      // Bancos, volante e para-brisa.
      shape(
        'M140 206V178Q142 170 152 170H172L180 206ZM214 204V174Q216 166 226 166H246L254 204Z',
        '#e7e2da',
      ),
      shape('M140 206V196H178L180 206ZM214 204V194H252L254 204Z', '#a9a298'),
      line('M296 200L282 180', '#59627a', 5),
      line('M274 186L290 172', '#14161d', 5),
      shape('M294 202L332 154Q340 150 348 156L412 197Z', '#7fd3ef', 0.45),
      line('M294 202L332 154Q340 150 348 156L412 197M344 154L352 199', '#d8f5ff', 3, 0.85),
      line('M100 210L346 202Q470 194 588 190', bright, 2.6, 0.85),
      line('M430 194L520 184L584 188', '#c3cddd', 3.4),
      line('M456 192V198M520 184V192', '#c3cddd', 3),
      glow(ink, 572, 196, 26, '#7dff9a', 0.8),
      disc(572, 196, 3.6, '#ffffff'),
      glow(ink, 110, 212, 24, TAIL, 0.8),
      disc(110, 212, 4, '#ffd9dd'),
      waterline(ink, 100, 524, 262),
    ].join('');
  },
};

const cabinBoat: VehicleModel = {
  scene: 'agua',
  color: '#23466f',
  accent: '#ffb547',
  emblem: [190, 236, 18],
  draw: (ink) => {
    const { accent, bright } = ink.paint;
    const cabin = linear(
      ink,
      [0, 128, 0, 212],
      [
        [0, '#ffffff'],
        [0.5, '#ccd4e0'],
        [1, '#7e899b'],
      ],
    );
    return [
      // Casco alto com escotilhas dos quartos.
      shape('M82 196H372L586 186Q560 254 500 282H122Q92 262 82 196Z', bodyFill(ink, 184, 286)),
      shape('M84 208H372L580 198L574 210L372 220H86Z', accent),
      disc(276, 240, 11, '#c3cddd'),
      disc(326, 240, 11, '#c3cddd'),
      disc(376, 239, 11, '#c3cddd'),
      disc(426, 237, 11, '#c3cddd'),
      disc(276, 240, 7.4, '#ffd98a'),
      disc(326, 240, 7.4, '#ffd98a'),
      disc(376, 239, 7.4, '#0d1a28'),
      disc(426, 237, 7.4, '#ffd98a'),
      // Uma cabine fechada e o posto de comando em cima.
      shape('M176 198L188 150Q192 142 204 142H344Q356 142 366 152L424 196Z', cabin),
      shape(
        'M196 178L202 154H252V178ZM262 154H312V178H262ZM322 154H342L374 178H322Z',
        glassFill(ink, 150, 182),
      ),
      line('M242 158L228 174M302 158L288 174', '#d8f5ff', 2.8, 0.45),
      shape('M178 142H352L344 130H188Z', '#e9eef7'),
      shape('M288 130L306 104H314L346 130Z', '#7fd3ef', 0.5),
      line('M288 130L306 104H314L346 130', '#d8f5ff', 2.6, 0.85),
      shape('M232 130V108H258L264 130Z', '#39424f'),
      line('M196 130V84M196 88H212M196 100H208', '#c3cddd', 3),
      disc(196, 82, 4, '#ffffff'),
      glow(ink, 196, 82, 24, '#ffffff', 0.7),
      // Balaústre da proa.
      line('M424 194L440 172L560 166L582 186M476 170V192M520 168V190', '#c3cddd', 3),
      line('M86 200H374L580 190', bright, 2.4, 0.8),
      line('M92 196V174H170M118 174V196M146 174V196', '#c3cddd', 3),
      beam(ink, 556, 196, 84, 40),
      glow(ink, 562, 196, 28, '#fff3d6', 0.9),
      disc(560, 196, 4, '#ffffff'),
      waterline(ink, 88, 540, 266),
    ].join('');
  },
};

const yacht: VehicleModel = {
  scene: 'agua',
  color: '#e8ecf2',
  accent: '#1fb6d6',
  emblem: [150, 230, 18],
  draw: (ink) => {
    const { accent, bright, light, dark } = ink.paint;
    const deck = linear(
      ink,
      [0, 78, 0, 204],
      [
        [0, bright],
        [0.6, light],
        [1, dark],
      ],
    );
    const glass = glassFill(ink, 90, 200);
    const metal = metalFill(ink, 40, 84);
    return [
      // Mastro com radar.
      shape('M286 82L296 50H312L322 82Z', darkFill(ink, 48, 84)),
      line('M280 58H330M304 50V32', metal, 5),
      disc(304, 48, 7, '#e9eef7'),
      glow(ink, 304, 32, 24, TAIL, 0.85),
      disc(304, 32, 3.4, '#ffd9dd'),
      // Três andares acima do casco.
      shape('M218 104L230 80H352Q372 82 396 104Z', deck),
      shape('M160 142L170 104H400Q428 108 458 142Z', deck),
      shape('M96 188L108 142H466Q500 148 540 184Z', deck),
      shape('M242 98L248 86H348Q362 88 376 98Z', glass),
      shape('M184 134L190 114H396Q416 116 436 134Z', glass),
      shape('M124 176L130 152H462Q486 156 508 176Z', glass),
      // Quartos com luz acesa e passadiços.
      line('M150 164H208M226 164H282M196 124H242M320 164H352', '#ffd98a', 9, 0.9),
      line('M216 152V176M300 152V176M388 152V176M262 114V134M340 114V134M306 86V98', '#e9eef7', 4),
      line('M88 142H110M150 104H172M212 80H232', '#c3cddd', 3),
      line('M84 188V168H110M98 168V188M136 142V124H166M150 124V142', '#c3cddd', 2.8),
      line('M110 143H466M172 105H400', accent, 3),
      // Casco comprido.
      shape('M40 190H440L616 178Q590 246 536 284H88Q52 258 40 190Z', bodyFill(ink, 176, 288)),
      shape('M43 204H440L606 194L600 206L440 216H46Z', accent),
      line(
        'M200 234H214M234 234H248M268 234H282M302 234H316M336 234H350M370 234H384M404 234H418M438 233H452M472 231H486',
        '#ffd98a',
        9,
      ),
      line('M44 192H440L608 181', '#ffffff', 2.6, 0.8),
      line('M540 182L548 164L600 160L612 178M572 162V180', '#c3cddd', 3),
      shape('M40 190H64V204H43Z', '#2b303c'),
      glow(ink, 594, 190, 28, '#7dff9a', 0.8),
      disc(592, 190, 3.6, '#ffffff'),
      waterline(ink, 58, 566, 268),
    ].join('');
  },
};

export const waterModels = {
  'vehicle-jetski': jetski,
  'vehicle-lancha': speedboat,
  'vehicle-lancha-com-cabine': cabinBoat,
  'vehicle-iate': yacht,
} satisfies Record<string, VehicleModel>;
