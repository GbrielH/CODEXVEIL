/** Carros, motos e utilitários, de lado e virados para a direita. */
import {
  arch,
  beam,
  bodyFill,
  darkFill,
  disc,
  glassFill,
  glow,
  ground,
  line,
  metalFill,
  oval,
  shape,
  wheel,
  type Ink,
} from './vehicle-art-kit';
import type { VehicleModel } from './vehicle-art-models';

const TAIL = '#ff2f47';
const LAMP = '#e9fbff';

/** Luzes de trás e da frente, com o brilho em volta. */
const lights = (ink: Ink, tail: string, lamp: string, [tx, ty]: number[], [lx, ly]: number[]) =>
  glow(ink, tx!, ty!, 34, TAIL, 0.7) +
  shape(tail, TAIL) +
  glow(ink, lx!, ly!, 38, '#bfeaff', 0.9) +
  shape(lamp, LAMP);

const compact: VehicleModel = {
  scene: 'rua',
  color: '#2f9c95',
  accent: '#ffb547',
  emblem: [318, 218, 19],
  draw: (ink) => {
    const body = bodyFill(ink, 122, 266);
    const { accent, bright, deep } = ink.paint;
    const glass = glassFill(ink, 134, 186);
    return [
      ground(ink, 150, 504, 290),
      beam(ink, 498, 214),
      shape('M164 250H494V274H164Z', '#08090d'),
      shape(
        'M160 264L154 212Q153 196 163 189L182 140Q187 126 204 125L332 122Q350 122 362 134L412 181L480 192Q498 196 500 214L502 256Q502 266 492 266H168Q160 266 160 264Z',
        body,
      ),
      // Teto de outra cor, com bagageiro.
      shape('M186 134Q190 125 204 125L332 122Q350 122 358 130L356 133L190 138Z', deep),
      line('M206 116H318M214 116V124M262 116V123M310 116V122', '#9aa5b8', 3.4),
      shape('M196 142L258 140V183L178 185Z', glass),
      shape('M268 140L336 139Q344 139 350 144L394 183H268Z', glass),
      line('M336 140L352 183', '#0a0d14', 5),
      line('M206 146L190 180M284 144L272 178', '#d8f5ff', 3, 0.35),
      // Proteção de plástico embaixo.
      shape('M158 240H502L502 256Q502 266 492 266H168Q160 266 160 262Z', darkFill(ink, 238, 268)),
      line('M157 192L412 187L478 196', bright, 2, 0.75),
      line('M263 141V240M180 188Q182 214 196 224M396 188Q388 214 378 240', '#05070b', 1.8, 0.6),
      line('M236 200H252M368 199H384', '#dfe7f3', 3.4, 0.8),
      line('M202 240H384', accent, 3),
      shape('M472 236H502V246H472Z', '#30353f'),
      lights(
        ink,
        'M154 198H164V226H156Z',
        'M478 200L498 204Q500 212 500 224L476 220Z',
        [158, 212],
        [492, 213],
      ),
      line('M480 210H496', '#78cfee', 1.6),
      arch(222, 260, 40),
      arch(430, 260, 40),
      wheel(ink, 222, 258, 33, 'disco'),
      wheel(ink, 430, 258, 33, 'disco'),
    ].join('');
  },
};

const performance: VehicleModel = {
  scene: 'rua',
  color: '#d9651f',
  accent: '#15171e',
  emblem: [330, 214, 19],
  draw: (ink) => {
    const { accent, bright } = ink.paint;
    const glass = glassFill(ink, 149, 188);
    return [
      ground(ink, 92, 562, 292),
      beam(ink, 556, 214),
      shape('M112 246H546V276H112Z', '#07080b'),
      shape(
        'M96 252L92 214Q92 198 108 192L176 182L240 153Q256 144 276 143L330 143Q348 144 364 154L410 181L516 190Q548 196 554 216L558 252Q557 266 544 267H110Q98 266 96 252Z',
        bodyFill(ink, 140, 268),
      ),
      // Aerofólio curto e entrada de ar no capô.
      shape('M74 164L136 168L176 180L108 193Q96 194 92 202L88 180Z', accent),
      shape('M424 184Q446 168 482 174L500 191Z', '#0c0e14'),
      shape('M196 178L248 157Q260 151 274 151H290V183H190Z', glass),
      shape('M298 151H328Q342 151 354 159L390 182L298 183Z', glass),
      line('M266 156L240 178M318 154L306 180', '#d8f5ff', 3, 0.35),
      line('M106 194L180 186L416 184L520 193', bright, 2, 0.8),
      // Faixa lateral e saia.
      shape('M124 226L540 218L542 228L124 238Z', accent, 0.92),
      shape('M222 262H424L434 276H212Z', '#12141b'),
      line('M294 151V256M196 186Q196 220 214 244M404 186Q400 224 414 252', '#06070b', 1.8, 0.6),
      line('M262 201H280M372 200H390', '#e9eef7', 3.4, 0.8),
      line('M440 206L462 204M440 213L460 211M440 220L458 218', '#08090d', 3),
      shape('M524 240H557L558 252Q557 262 546 266H518Z', '#090a0e'),
      line('M530 248H554M528 256H552', '#4a5161', 2),
      shape('M100 262H132V270H100Z', metalFill(ink, 258, 272)),
      lights(
        ink,
        'M92 206L122 202V212L93 217Z',
        'M516 200L548 206L554 218L512 212Z',
        [98, 210],
        [540, 210],
      ),
      arch(184, 254, 46),
      arch(464, 254, 46),
      wheel(ink, 184, 252, 39, 'raios'),
      wheel(ink, 464, 252, 39, 'raios'),
    ].join('');
  },
};

const superCar: VehicleModel = {
  scene: 'rua',
  color: '#e2c118',
  accent: '#35e0ff',
  emblem: [404, 224, 17],
  draw: (ink) => {
    const { accent, bright, deep } = ink.paint;
    return [
      ground(ink, 72, 574, 292),
      beam(ink, 568, 228),
      glow(ink, 330, 276, 150, accent, 0.4),
      shape('M88 246H560V276H88Z', '#07080b'),
      // Asa traseira.
      shape('M58 172L146 166L150 174L60 181Z', '#12141b'),
      shape('M104 176H116L132 202H116Z', '#1c1f28'),
      shape(
        'M78 244L84 206Q88 196 104 193L190 180L258 160Q304 147 346 157L426 190L540 222Q566 231 570 246L566 266H86Q78 262 78 244Z',
        bodyFill(ink, 148, 268),
      ),
      shape('M262 170Q304 155 342 164L414 193Q330 200 236 196Z', glassFill(ink, 156, 200)),
      line('M300 162L280 192M330 163L340 193', '#d8f5ff', 2.6, 0.4),
      line('M322 160L330 196', '#0a0d14', 5),
      // Persianas do motor e a grande entrada de ar lateral.
      line('M160 190L196 186M170 184L210 179M182 179L222 173', '#07080b', 4),
      shape('M232 206L318 204L288 244L238 250Q252 226 232 206Z', '#07080b'),
      line('M244 214H306M252 226H296M254 238H288', '#3b4150', 2.4),
      shape('M318 204L432 206L546 236L520 240L424 226L300 236Z', deep, 0.55),
      line('M90 204L236 199L420 196L540 226', bright, 2, 0.85),
      line('M336 199Q356 226 340 262M426 194L414 214', '#06070b', 1.8, 0.65),
      shape('M226 262H432L446 276H214Z', '#12141b'),
      line('M232 268H430', accent, 3),
      shape('M508 248L568 250L565 268H500Z', '#0a0b10'),
      line('M80 268L64 276H104', '#2b303c', 5),
      lights(
        ink,
        'M81 214L150 206V211L80 221Z',
        'M480 216L548 232L562 242L500 232Z',
        [96, 214],
        [548, 236],
      ),
      arch(176, 254, 45),
      arch(472, 256, 43),
      wheel(ink, 176, 252, 39, 'turbina'),
      wheel(ink, 472, 254, 37, 'turbina'),
    ].join('');
  },
};

const cruiser: VehicleModel = {
  scene: 'rua',
  color: '#8c1f2d',
  accent: '#ffb547',
  emblem: [346, 172, 15],
  draw: (ink) => {
    const { accent, bright } = ink.paint;
    const metal = metalFill(ink, 150, 270);
    return [
      ground(ink, 130, 532, 292),
      beam(ink, 452, 138, 188, 60),
      wheel(ink, 196, 242, 49, 'aro'),
      wheel(ink, 482, 244, 47, 'aro'),
      // Quadro e motor em V.
      line('M196 242L300 262H396L420 158L300 176L240 190L196 242', '#2b303c', 9),
      shape('M296 262H392L398 222H290Z', darkFill(ink, 220, 264)),
      shape('M298 224L276 176L306 166L330 220Z', metal),
      shape('M352 222L372 168L400 178L384 226Z', metal),
      line(
        'M282 186L310 176M286 196L314 186M290 206L318 196M294 216L322 206M370 180L398 190M366 190L394 200M362 200L390 210M358 210L386 220',
        '#20242e',
        2.6,
      ),
      disc(342, 240, 19, metal),
      disc(342, 240, 11, '#14161d'),
      line('M342 233V247M335 240H349', accent, 2.2),
      // Escapamentos.
      line('M300 212Q318 258 262 262H148M372 214Q372 272 300 273H142', '#11131a', 13),
      line('M300 212Q318 258 262 262H148M372 214Q372 272 300 273H142', metal, 9),
      line('M166 259H254M160 270H296', '#ffffff', 1.8, 0.55),
      // Garfo comprido, guidão alto e farol redondo.
      line('M412 132L482 244M424 130L492 240', '#11131a', 9),
      line('M412 132L482 244M424 130L492 240', metal, 5.5),
      line('M414 138Q392 112 398 92Q392 86 370 92', '#c3cddd', 5),
      line('M382 90L364 94', '#12141b', 8),
      disc(438, 138, 17, metal),
      glow(ink, 446, 138, 36, '#ffe9bd', 0.9),
      oval(447, 138, 7, 14, '#fff3d6'),
      // Tanque, banco e para-lamas.
      shape(
        'M300 184Q304 150 350 146Q396 144 414 158Q408 184 366 190Q326 196 300 184Z',
        bodyFill(ink, 142, 196),
      ),
      line('M312 160Q346 146 396 152', bright, 3, 0.85),
      line('M304 180Q350 188 406 166', accent, 3),
      shape(
        'M176 186Q212 172 238 180Q262 200 304 184L306 176Q262 170 236 158Q200 154 172 176Z',
        darkFill(ink, 154, 196),
      ),
      line('M150 160Q158 176 178 178', '#2b303c', 6),
      shape(
        'M142 222Q150 186 196 184Q238 186 252 226L240 230Q226 200 196 198Q164 200 156 224Z',
        bodyFill(ink, 182, 232),
      ),
      shape(
        'M446 206Q470 184 500 194Q528 206 534 238L522 238Q512 212 492 206Q468 202 454 214Z',
        bodyFill(ink, 184, 240),
      ),
      // Alforje de couro.
      shape('M194 204H254Q262 206 262 216L256 250Q252 258 242 258H206Q196 256 194 246Z', '#1d1510'),
      shape('M192 202H258Q264 204 262 218L194 222Z', '#34251a'),
      line('M214 206V240M240 206V240', '#8a6b45', 3),
      disc(214, 236, 3, accent),
      disc(240, 236, 3, accent),
      glow(ink, 143, 206, 24, TAIL, 0.8),
      oval(143, 206, 5, 9, TAIL),
      line('M384 268H410', '#c3cddd', 5),
    ].join('');
  },
};

/** Moto esportiva; `naked` mostra o quadro no lugar da carenagem. */
const sportBike = (naked: boolean): VehicleModel => ({
  scene: 'rua',
  color: naked ? '#3b6bd6' : '#c9203a',
  accent: naked ? '#ff7a1f' : '#35e0ff',
  emblem: naked ? [352, 150, 14] : [372, 204, 19],
  draw: (ink) => {
    const { accent, bright, deep } = ink.paint;
    const metal = metalFill(ink, 160, 270);
    const fairing = bodyFill(ink, 112, 272);
    return [
      ground(ink, 134, 520, 292),
      beam(ink, naked ? 470 : 474, naked ? 142 : 154, 166, 62),
      glow(ink, 190, 242, 66, accent, 0.45),
      glow(ink, 464, 242, 66, accent, 0.45),
      wheel(ink, 190, 241, 50, naked ? 'raios' : 'disco'),
      wheel(ink, 464, 241, 50, naked ? 'raios' : 'disco'),
      // Braço traseiro, garfo e escapamento.
      line('M190 241L300 232', '#11131a', 15),
      line('M190 241L300 232', metal, 10),
      line('M418 146L464 241', '#11131a', 13),
      line('M418 146L464 241', metal, 8),
      line('M312 262L282 262L232 214', '#11131a', 15),
      line('M312 262L282 262L234 216', metal, 10),
      naked
        ? shape('M282 262L276 198L338 176L410 188L404 250L372 268H300Z', darkFill(ink, 176, 270)) +
          line('M296 208H392M296 220H392M298 232H390M300 244H388', '#59627a', 3) +
          line('M282 198L340 166L420 154M300 262L282 198L404 250', '#c3cddd', 7) +
          disc(318, 246, 15, metal) +
          disc(318, 246, 8, '#14161d')
        : shape(
            'M268 266L262 214L300 178L398 146Q430 140 442 156L432 196L404 250L372 272H290Z',
            fairing,
          ) +
          shape('M288 258L296 224L352 216L344 256L330 268H298Z', '#0a0b10') +
          line('M302 234H340M300 246H338', '#4a5161', 3) +
          shape('M424 162L436 160L410 226L396 238Z', deep) +
          line('M272 216L306 184L402 152', bright, 2.4, 0.85) +
          shape('M300 268L346 206L420 178L414 192L360 218L322 272Z', accent, 0.85),
      // Tanque, banco e rabeta.
      shape(
        naked
          ? 'M290 176Q306 138 356 132Q402 128 420 148L404 178Q350 172 318 188Z'
          : 'M286 184Q304 148 352 142Q392 138 418 146L398 160Q340 172 308 192Z',
        fairing,
      ),
      line('M306 160Q336 140 398 142', bright, 3, 0.8),
      shape('M196 160L166 146L214 146Q256 150 296 172L290 186Q246 182 222 172Z', fairing),
      shape('M206 146Q250 144 298 170L306 160Q262 134 214 138Z', '#14161d'),
      line('M176 149L220 153L280 176', accent, 2.6),
      // Frente: bolha e farol, ou farol e guidão largo.
      naked
        ? line('M412 142L396 112L376 114', '#c3cddd', 5) +
          line('M386 113L368 116', '#12141b', 8) +
          shape('M424 122L458 128Q472 138 466 156L432 162Z', fairing) +
          glow(ink, 466, 143, 36, '#bfeaff', 0.95) +
          shape('M452 130Q474 138 464 156L450 154Z', LAMP)
        : shape('M398 146Q412 108 432 112L464 146L442 156Z', '#5fc4e6', 0.5) +
          line('M400 144Q412 110 432 112L464 146', '#d8f5ff', 2.4, 0.8) +
          line('M404 150L386 148', '#12141b', 8) +
          shape('M428 146L466 146Q484 156 482 168L442 178L430 168Z', fairing) +
          glow(ink, 476, 160, 38, '#bfeaff', 0.95) +
          shape('M448 154L478 158L480 166L452 164Z', LAMP),
      shape(
        'M420 214Q440 184 474 186Q506 194 514 222L502 222Q490 202 466 200Q444 202 434 220Z',
        fairing,
      ),
      glow(ink, 168, 150, 28, TAIL, 0.85),
      shape('M164 146L190 147L192 153L170 153Z', TAIL),
      line('M292 262H312', '#c3cddd', 5),
    ].join('');
  },
});

export const landModels = {
  'vehicle-motocicleta-estradeira': cruiser,
  'vehicle-superbike': sportBike(false),
  'vehicle-compact-groundcar': compact,
  'vehicle-high-performance-groundcar': performance,
  'vehicle-super-groundcar': superCar,
  moto: sportBike(true),
} satisfies Record<string, VehicleModel>;
