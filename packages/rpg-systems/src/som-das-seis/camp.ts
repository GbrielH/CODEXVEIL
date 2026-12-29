export const CAMP_AREAS = [
  { id: 'mapas', name: 'Mapas', x: 18, y: 26, mx: 18, my: 23, image: false },
  { id: 'deposito', name: 'Depósito', x: 29, y: 41, mx: 18, my: 38, image: true },
  { id: 'curral', name: 'Curral', x: 38, y: 17, mx: 34, my: 8, image: true },
  { id: 'cozinha', name: 'Cozinha', x: 62, y: 17, mx: 66, my: 8, image: true },
  { id: 'oficina', name: 'Oficina', x: 71, y: 41, mx: 82, my: 38, image: true },
  { id: 'enfermaria', name: 'Enfermaria', x: 81, y: 26, mx: 82, my: 23, image: false },
  { id: 'dormitorio', name: 'Dormitório', x: 18, y: 66, mx: 18, my: 61, image: true },
  { id: 'horta', name: 'Horta', x: 34, y: 72, mx: 18, my: 76, image: true },
  { id: 'cerca', name: 'Cerca', x: 43, y: 85, mx: 34, my: 91, image: true },
  { id: 'vigia', name: 'Vigia', x: 57, y: 85, mx: 66, my: 91, image: false },
  { id: 'poco', name: 'Poço', x: 66, y: 72, mx: 82, my: 76, image: true },
  { id: 'capela', name: 'Capela', x: 81, y: 66, mx: 82, my: 61, image: false },
] as const;

export type CampNode = (typeof CAMP_AREAS)[number];
export type CampId = CampNode['id'];

export type CampMaterial = {
  name: string;
  need: number;
  have: number;
  hint: string;
};

export type CampArea = {
  text: string;
  items: CampMaterial[];
  done: boolean;
  version: number;
  edition: number;
};

export type CampAreas = Record<CampId, CampArea>;

export type CampAction =
  | { action: 'access'; enabled: boolean }
  | {
      action: 'mark';
      area: CampId;
      edition: number;
      index: number;
      delta: -1 | 1;
    }
  | { action: 'finish' | 'undo'; area: CampId; version: number }
  | {
      action: 'edit';
      area: CampId;
      version: number;
      text: string;
      items: CampMaterial[];
    };

export const CAMP_EMPTY = 'O mestre ainda não definiu os materiais';
export const CAMP_ACCESS = 'Jogadores podem marcar materiais e reformar';

export const CAMP_LIMITS = {
  items: 24,
  name: 80,
  hint: 180,
  text: 1200,
  quantity: 999,
} as const;

export function campMaterial(name = '', need = 1, hint = ''): CampMaterial {
  return { name, need, have: 0, hint };
}

function area(...materials: (string | CampMaterial)[]): CampArea {
  return {
    text: '',
    items: materials.map((item) => (typeof item === 'string' ? campMaterial(item) : item)),
    done: false,
    version: 0,
    edition: 0,
  };
}

/** Uma cópia independente para cada campanha, inclusive antes da primeira gravação. */
export function initialCamp(): CampAreas {
  return {
    mapas: area(),
    deposito: area(
      'Tábuas',
      'Pregos',
      'Cadeado',
      'Dobradiças',
      'Lona',
      'Corda',
      'Ferramentas',
      'Barris',
      'Caixas',
      'Carro de mão',
    ),
    curral: area(
      campMaterial('Mourões', 6),
      campMaterial('Tábuas', 8),
      campMaterial('Corda', 2),
      'Pregos',
      'Cocho',
      'Balde',
      'Martelo',
      'Dobradiças',
    ),
    cozinha: area(
      campMaterial('Caldeirão', 1, 'falta o caldeirão que alimenta o bando inteiro'),
      'Grelha',
      'Lenha seca',
      'Mantimentos (feijão, arroz, café e sal)',
      'Mesa',
      'Pratos e canecas',
    ),
    oficina: area('Martelo', 'Bigorna', 'Carvão', 'Fole', 'Ferraduras', 'Ferramentas', 'Bancada'),
    enfermaria: area(),
    dormitorio: area(
      'Lona',
      'Redes',
      'Cobertores',
      'Mourões',
      'Corda',
      'Colchões de palha',
      'Lampião',
    ),
    horta: area(
      'Cercadinho',
      'Enxada',
      'Regador',
      'Terra boa',
      'Mudas',
      campMaterial('Semente misteriosa', 1, 'falta a semente que nasce mesmo na seca'),
    ),
    cerca: area(
      'Postes',
      'Arame',
      'Portão',
      'Pregos',
      'Martelo',
      'Corda',
      'Linha de medição',
      'Carrinho de mão',
    ),
    vigia: area(),
    poco: area(
      'Pedras',
      'Corda',
      'Balde',
      'Manivela',
      'Tampa de madeira',
      campMaterial('Peça misteriosa', 1, 'falta a peça que puxa água limpa sem cansar o braço'),
    ),
    capela: area(),
  };
}

export function campProgress(value: CampArea) {
  const total = value.items.length;
  const collected = value.items.filter((item) => item.have >= item.need).length;
  const started = value.items.some((item) => item.have > 0);
  const ready = total > 0 && collected === total;
  const count = `${collected} de ${total}`;
  const state = value.done
    ? 'Reformada'
    : total === 0
      ? CAMP_EMPTY
      : ready
        ? `Pronta para reformar, ${count}`
        : started
          ? `Em andamento, ${count}`
          : `Fechada, ${count}`;

  return { total, collected, started, ready, state, count, canFinish: ready && !value.done };
}

export function campMissing(item: CampMaterial): string {
  const missing = item.need - item.have;
  if (missing <= 0) return '';
  return `${missing === 1 ? 'Falta' : 'Faltam'} ${missing}${item.hint ? ` · ${item.hint}` : ''}`;
}

export function campEditError(value: CampArea): string | null {
  if (value.text.length > CAMP_LIMITS.text) return 'O texto pode ter até 1.200 caracteres.';
  if (value.items.length > CAMP_LIMITS.items) return 'Use até 24 materiais por área.';
  for (const item of value.items) {
    if (!item.name.trim() || item.name.length > CAMP_LIMITS.name) {
      return 'Dê um nome de até 80 caracteres a cada material.';
    }
    if (item.hint.length > CAMP_LIMITS.hint) return 'Cada dica pode ter até 180 caracteres.';
    if (!Number.isInteger(item.need) || item.need < 1 || item.need > CAMP_LIMITS.quantity) {
      return 'A quantidade necessária deve ser um número inteiro de 1 a 999.';
    }
    if (!Number.isInteger(item.have) || item.have < 0 || item.have > item.need) {
      return 'A quantidade reunida deve estar entre zero e a quantidade necessária.';
    }
  }
  if (value.done && !campProgress(value).ready) {
    return 'Desfaça a reforma antes de deixar materiais faltando.';
  }
  return null;
}

export function campEditAction(id: CampId, draft: CampArea): CampAction {
  return {
    action: 'edit',
    area: id,
    version: draft.version,
    text: draft.text.trim(),
    items: draft.items.map((item) => ({
      ...item,
      name: item.name.trim(),
      hint: item.hint.trim(),
    })),
  };
}

export function campImage(node: CampNode): string | null {
  return node.image ? `/som-das-seis/acampamento/${node.id}.webp` : null;
}

/** As trilhas usam as mesmas coordenadas dos botões nas duas telas. */
export function campTrail(node: CampNode, compact: boolean): string {
  const x = compact ? node.mx * 3.2 : node.x * 10;
  const y = compact ? node.my * 6.2 : node.y * 6;
  const cx = compact ? 160 : 500;
  const cy = compact ? 297.6 : 270;
  const dx = x - cx;
  const dy = y - cy;
  const side = Math.sign(dx);
  const bend = (compact ? 14 : 35) * Math.sign(dy);
  const middleX = cx + dx * 0.52 + side * Math.min(20, Math.abs(dx) * 0.12);
  const middleY = cy + dy * 0.52 + bend;
  return [
    `M ${cx} ${cy}`,
    `C ${cx + dx * 0.38} ${cy - bend}`,
    `${middleX - side * 25} ${middleY} ${middleX} ${middleY}`,
    `S ${x - dx * 0.08} ${y - dy * 0.3} ${x} ${y}`,
  ].join(' ');
}

export const CAMP_ART = {
  wide: {
    mountains:
      'M142 91l28-20 12 7 24-27 25 25 13-9 26 20 M682 508l41-27 12 7 23-31 33 33 22-11 27 23',
    crosses:
      'M264 118l16 16m0-16-16 16 M711 118l16 16m0-16-16 16 M212 259l13 13m0-13-13 13 M782 259l13 13m0-13-13 13 M260 432l15 15m0-15-15 15 M727 432l15 15m0-15-15 15',
    coast:
      'M8 203Q92 169 86 95T223 8 M8 219Q106 180 96 99T241 8 M8 422Q78 431 81 493T246 592 M8 441Q64 445 71 499T221 592 M992 200Q919 252 954 348T818 592 M992 219Q935 265 965 354T836 592',
    compass: 'translate(910 84) scale(1.15)',
  },
  compact: {
    mountains: 'M9 79l14-11 6 4 11-15 15 15 8-5 15 11 M231 539l14-10 7 5 12-15 15 15 10-6 15 11',
    crosses:
      'M109 155l9 9m0-9-9 9 M202 155l9 9m0-9-9 9 M102 383l9 9m0-9-9 9 M209 383l9 9m0-9-9 9 M148 475l10 10m0-10-10 10',
    coast:
      'M5 111Q32 94 18 54T64 5 M5 128Q42 99 26 54T78 5 M315 372Q284 404 302 453T254 615 M315 390Q292 410 309 454T270 615 M5 486Q42 516 17 557T63 615',
    compass: 'translate(277 45) scale(0.55)',
  },
};

export const CAMP_STAR =
  'M0 -42L7 -8L28 -28L8 -7L42 0L8 7L28 28L7 8L0 42L-7 8L-28 28L-8 7L-42 0L-8 -7L-28 -28L-7 -8Z';
