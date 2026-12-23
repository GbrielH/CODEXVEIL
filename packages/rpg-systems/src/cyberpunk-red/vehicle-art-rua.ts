/** Silhuetas dos veículos da história, que não estão no catálogo: a escolha é pelo nome. */
import {
  arch,
  beam,
  bodyFill,
  darkFill,
  glassFill,
  glow,
  ground,
  line,
  metalFill,
  shape,
  wheel,
} from './vehicle-art-kit';
import type { VehicleModel } from './vehicle-art-models';

const TAIL = '#ff2f47';
const LAMP = '#e9fbff';

const sedan: VehicleModel = {
  scene: 'rua',
  color: '#46536b',
  accent: '#35e0ff',
  emblem: [328, 214, 19],
  draw: (ink) => {
    const { accent, bright } = ink.paint;
    const glass = glassFill(ink, 134, 186);
    return [
      ground(ink, 74, 570, 292),
      beam(ink, 564, 216),
      shape('M94 248H556V276H94Z', '#07080b'),
      // Três volumes: porta-malas, cabine e capô.
      shape(
        'M78 252L74 206Q74 192 90 189L176 184L222 138Q234 127 252 126L356 125Q374 126 388 138L434 184L532 192Q560 196 564 214L566 252Q566 268 552 268H94Q80 268 78 252Z',
        bodyFill(ink, 122, 270),
      ),
      shape('M192 184L230 143Q238 135 252 135H276V184Z', glass),
      shape('M284 135H338V184H284Z', glass),
      shape('M346 135H356Q370 136 380 146L416 184H346Z', glass),
      line('M262 140L228 180M330 140L306 180', '#d8f5ff', 3, 0.35),
      line('M84 194L180 189H432L540 198', bright, 2, 0.75),
      line(
        'M280 134V256M342 134V256M190 188Q190 222 208 246M422 188Q418 226 432 252',
        '#06070b',
        1.8,
        0.6,
      ),
      line('M250 200H268M314 200H332M384 200H400', '#e6ecf7', 3.4, 0.8),
      line('M92 232H548', accent, 2.6, 0.95),
      shape('M212 262H440L450 276H202Z', '#12141b'),
      shape('M530 232H565L566 252Q565 264 554 266H526Z', '#0a0b10'),
      line('M536 240H562M536 247H562M534 254H560', '#4a5161', 2),
      glow(ink, 80, 206, 34, TAIL, 0.7),
      shape('M74 200L116 197V210L75 216Z', TAIL),
      glow(ink, 552, 210, 38, '#bfeaff', 0.9),
      shape('M520 200L558 206L564 220L516 212Z', LAMP),
      arch(172, 254, 46),
      arch(474, 254, 46),
      wheel(ink, 172, 252, 39, 'raios'),
      wheel(ink, 474, 252, 39, 'raios'),
    ].join('');
  },
};

const muscle: VehicleModel = {
  scene: 'rua',
  color: '#a81f34',
  accent: '#e8ecf5',
  emblem: [314, 222, 18],
  draw: (ink) => {
    const { accent, bright } = ink.paint;
    return [
      ground(ink, 74, 574, 292),
      beam(ink, 568, 218),
      shape('M92 248H560V276H92Z', '#07080b'),
      // Capô comprido e cabine jogada para trás.
      shape(
        'M78 250L74 206Q75 192 92 189L150 180L214 152Q232 144 258 144L312 146Q330 148 344 158L376 184L552 192Q570 198 570 214L568 252Q566 266 552 267H94Q80 266 78 250Z',
        bodyFill(ink, 140, 268),
      ),
      shape('M70 176L150 168L158 176L92 189Q80 191 76 198Z', '#12141b'),
      shape(
        'M196 180L226 160Q240 153 260 153L310 154Q322 156 332 164L352 184Z',
        glassFill(ink, 150, 188),
      ),
      line('M274 152L270 184', '#0a0d14', 5),
      line('M250 158L224 180M306 158L292 182', '#d8f5ff', 3, 0.35),
      // Persiana no vidro de trás e entrada de ar no capô.
      line('M168 176L210 156M180 179L220 160', '#08090d', 3),
      shape('M424 184L442 172L494 176L506 190Z', '#0c0e14'),
      line('M94 194L190 186H380L556 197', bright, 2, 0.85),
      shape('M94 236L560 228V238L94 246Z', accent, 0.9),
      line('M364 186Q364 224 350 262M206 186Q200 216 214 244', '#06070b', 1.8, 0.6),
      line('M318 200H338', '#e6ecf7', 3.4, 0.8),
      line('M392 204L418 203M392 212L416 211M392 220L414 219', '#08090d', 3),
      line('M226 270H416', metalFill(ink, 262, 278), 7),
      shape('M534 210H570V246H530Z', '#090a0e'),
      line('M538 222H568M538 230H568M538 238H568', '#4a5161', 2),
      glow(ink, 80, 208, 36, TAIL, 0.75),
      line('M77 206H114M77 213H114', TAIL, 4),
      glow(ink, 558, 216, 38, '#bfeaff', 0.9),
      shape('M536 208L568 210V218L534 216Z', LAMP),
      arch(170, 253, 48),
      arch(470, 254, 46),
      wheel(ink, 170, 250, 41, 'raios'),
      wheel(ink, 470, 252, 39, 'raios'),
    ].join('');
  },
};

const pickup: VehicleModel = {
  scene: 'rua',
  color: '#b08a4e',
  accent: '#ff7a1f',
  emblem: [338, 212, 19],
  draw: (ink) => {
    const { accent, bright, deep } = ink.paint;
    const glass = glassFill(ink, 112, 170);
    return [
      ground(ink, 70, 578, 294),
      beam(ink, 572, 204),
      shape('M90 238H560V268H90Z', '#07080b'),
      // Carga presa na caçamba.
      shape('M104 142H168V176H104Z', '#39424f'),
      shape('M174 126H226V176H174Z', '#5a4632'),
      line('M104 154H168M126 142V176M174 140H226M200 126V176', '#12141b', 2.6),
      shape(
        'M70 174H252L262 116Q264 104 278 103L374 102Q390 102 400 114L432 168L546 178Q572 182 574 202L576 246Q576 256 564 256H78Q70 256 70 246Z',
        bodyFill(ink, 100, 262),
      ),
      shape('M70 172H252V180H70Z', deep),
      shape('M272 122Q273 113 282 113H322V168H266Z', glass),
      shape('M332 113H372Q384 113 390 121L416 168H332Z', glass),
      line('M312 118L286 164M372 118L352 164', '#d8f5ff', 3, 0.35),
      // Barra de luz e santantônio.
      line('M250 172L258 98H282', '#2b303c', 7),
      shape('M290 92H360V101H290Z', '#14161d'),
      glow(ink, 325, 96, 40, '#ffe9bd', 0.6),
      line('M296 96H354', '#fff3d6', 4),
      line('M74 186H250M264 176H430L548 187', bright, 2, 0.75),
      line('M256 178V250M327 112V250M424 172Q424 206 412 240', '#06070b', 1.8, 0.6),
      line('M282 188H300M376 188H394', '#e6ecf7', 3.4, 0.8),
      line('M84 202H240M84 214H150', deep, 3, 0.8),
      line('M264 232H410', accent, 4),
      shape('M218 252H424V266H218Z', '#1d2029'),
      shape('M540 206H584V258H540Z', '#101218'),
      line('M546 218H578M546 230H578M546 242H578', '#5b6476', 3),
      glow(ink, 74, 202, 32, TAIL, 0.75),
      shape('M70 188H80V220H70Z', TAIL),
      glow(ink, 562, 196, 40, '#bfeaff', 0.9),
      shape('M536 186H566L572 202H536Z', LAMP),
      arch(156, 248, 53),
      arch(482, 248, 53),
      wheel(ink, 156, 248, 45, 'bruta'),
      wheel(ink, 482, 248, 45, 'bruta'),
    ].join('');
  },
};

const van: VehicleModel = {
  scene: 'rua',
  color: '#c9ced6',
  accent: '#ff3d9a',
  emblem: [232, 172, 30],
  draw: (ink) => {
    const { accent, bright, deep } = ink.paint;
    const glass = glassFill(ink, 104, 172);
    return [
      ground(ink, 84, 564, 294),
      beam(ink, 556, 220),
      shape('M104 248H546V276H104Z', '#07080b'),
      shape(
        'M90 252V104Q90 86 108 85L394 82Q414 82 428 98L488 176L540 190Q558 196 560 214V252Q560 268 546 268H104Q90 268 90 252Z',
        bodyFill(ink, 80, 270),
      ),
      // Teto com antena, caixa de ar e escada.
      shape('M150 70H232V85H150Z', '#2b303c'),
      line('M160 77H222', '#59627a', 3),
      line('M330 83V52M330 60H342', '#8c96a8', 3),
      shape('M400 102Q412 104 420 114L464 174H378V102Z', glass),
      shape('M322 104H368V174H322Z', glass),
      line('M412 110L394 170M362 110L340 168', '#d8f5ff', 3, 0.35),
      line('M96 100L400 96', bright, 2.4, 0.8),
      line('M96 186H312M316 90V262M372 90V262M476 182Q474 214 464 238', '#06070b', 1.8, 0.55),
      line('M304 132V152M386 192H404', '#1a1d25', 4),
      line('M118 198H300', deep, 5, 0.55),
      shape('M90 214H560V224H90Z', accent, 0.92),
      shape('M90 244H560V252Q560 268 546 268H104Q90 268 90 252Z', darkFill(ink, 242, 270)),
      line('M100 108V166M112 108V166M100 122H112M100 138H112M100 154H112', '#3b4150', 3),
      shape('M520 226H562V244H520Z', '#0a0b10'),
      line('M526 232H560M526 238H560', '#5b6476', 2),
      glow(ink, 92, 196, 34, TAIL, 0.75),
      shape('M90 178H98V210H90Z', TAIL),
      glow(ink, 548, 208, 40, '#bfeaff', 0.9),
      shape('M518 196L550 204L556 216H518Z', LAMP),
      arch(178, 254, 45),
      arch(466, 254, 45),
      wheel(ink, 178, 254, 38, 'disco'),
      wheel(ink, 466, 254, 38, 'disco'),
    ].join('');
  },
};

const armored: VehicleModel = {
  scene: 'rua',
  color: '#5b6650',
  accent: '#ffb547',
  emblem: [276, 200, 24],
  draw: (ink) => {
    const { accent, bright, deep } = ink.paint;
    const metal = metalFill(ink, 80, 110);
    return [
      ground(ink, 60, 590, 296),
      beam(ink, 578, 204),
      shape('M84 236H568V270H84Z', '#07080b'),
      // Caixa alta de placas retas.
      shape(
        'M66 236V166L98 104L372 96L436 152L548 166L580 188V240L562 262H84Z',
        bodyFill(ink, 92, 266),
      ),
      shape('M98 104L372 96L384 107L92 116Z', bright, 0.5),
      shape('M66 166L98 104L112 104L88 166V250L74 250L66 236Z', deep, 0.5),
      // Janelas estreitas, com moldura grossa.
      shape('M366 108L424 158H350V108Z', '#0b0d12'),
      shape('M366 118L408 152H358V118Z', glassFill(ink, 114, 154)),
      shape('M290 112H342V148H290ZM222 114H276V148H222ZM132 116H202V148H132Z', '#0b0d12'),
      shape(
        'M298 119H334V141H298ZM230 121H268V141H230ZM142 123H192V141H142Z',
        glassFill(ink, 114, 146),
      ),
      // Torre no teto.
      shape('M196 96L208 74H272L288 94Z', darkFill(ink, 72, 98)),
      line('M272 82H346', '#14161d', 9),
      line('M272 82H346', metal, 5),
      line('M168 98V58M168 64H176', '#8c96a8', 3),
      glow(ink, 240, 72, 22, '#ff5e4a', 0.7),
      // Emendas, rebites e placas aparafusadas.
      line('M216 112V256M346 104V258M88 166H436M438 154L436 256M120 166V252', '#06070b', 2.2, 0.7),
      line(
        'M100 176V176.1M100 206V206.1M100 236V236.1M228 176V176.1M334 176V176.1M228 244V244.1M334 244V244.1M360 176V176.1M424 176V176.1M360 244V244.1M424 244V244.1',
        '#b8c0cc',
        4,
        0.75,
      ),
      line('M312 206V224M374 206H392', '#14161d', 5),
      line('M440 164L546 176L572 192', bright, 2.2, 0.7),
      shape('M452 176H518V188H452Z', '#0b0d12'),
      line('M458 182H512', '#59627a', 3),
      shape('M128 156H208L200 164H128Z', accent, 0.9),
      // Para-choque de aço com guincho.
      shape('M556 206H600L606 222V250L592 262H552Z', darkFill(ink, 204, 264)),
      line('M590 176V256M572 180H590M572 214H604', '#1a1d25', 7),
      line('M590 176V256', '#59627a', 3),
      glow(ink, 70, 186, 34, TAIL, 0.75),
      shape('M66 174H78V204H66Z', TAIL),
      glow(ink, 566, 194, 42, '#ffe9bd', 0.95),
      shape('M544 182L572 190V204H544Z', '#fff3d6'),
      arch(160, 246, 56),
      arch(494, 246, 56),
      wheel(ink, 160, 246, 49, 'bruta'),
      wheel(ink, 494, 246, 49, 'bruta'),
    ].join('');
  },
};

export const streetModels = {
  seda: sedan,
  esportivo: muscle,
  picape: pickup,
  van,
  blindado: armored,
} satisfies Record<string, VehicleModel>;
