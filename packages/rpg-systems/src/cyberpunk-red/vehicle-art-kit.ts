/**
 * Peças do desenho dos veículos: tinta, gradientes, cenário, rodas e luzes. Tudo vira SVG simples
 * (sem filtro, CSS nem fonte), que o navegador e o `react-native-svg` mostram igual.
 */

export interface VehiclePaint {
  base: string;
  light: string;
  bright: string;
  dark: string;
  deep: string;
  /** Faixas, luzes de roda e detalhes. */
  accent: string;
}

/** Uma folha de desenho: guarda os gradientes, com ids que não se repetem entre desenhos. */
export interface Ink {
  id: string;
  paint: VehiclePaint;
  defs: Map<string, string>;
}

type Stop = readonly [offset: number, color: string, opacity?: number];

const channels = (hex: string): [number, number, number] => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

/** Mistura duas cores `#rrggbb`; `amount` 0 dá a primeira, 1 dá a segunda. */
export function mix(from: string, to: string, amount: number): string {
  const [a, b] = [channels(from), channels(to)];
  const mixed = a.map((value, index) => Math.round(value + (b[index]! - value) * amount));
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

const distance = (left: string, right: string) => {
  const [a, b] = [channels(left), channels(right)];
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
};

/** Tons da pintura. O detalhe que sumiria na lataria (mesma cor) fica claro ou escuro. */
export function paintOf(base: string, accent: string): VehiclePaint {
  const clash = distance(base, accent) < 90;
  const [r, g, b] = channels(base);
  return {
    base,
    light: mix(base, '#ffffff', 0.26),
    bright: mix(base, '#ffffff', 0.58),
    dark: mix(base, '#05060a', 0.42),
    deep: mix(base, '#05060a', 0.72),
    accent: clash ? (r + g + b > 330 ? '#14161d' : '#e8ecf5') : accent,
  };
}

const fixed = (value: number) => String(Math.round(value * 10) / 10);

function gradient(ink: Ink, build: (id: string) => string): string {
  const key = build('');
  const known = ink.defs.get(key);
  if (known) return `url(#${known})`;
  const id = `${ink.id}-g${ink.defs.size}`;
  ink.defs.set(key, id);
  return `url(#${id})`;
}

const stopTags = (stops: readonly Stop[]) =>
  stops
    .map(
      ([offset, color, opacity]) =>
        `<stop offset="${offset}" stop-color="${color}"${opacity === undefined ? '' : ` stop-opacity="${opacity}"`}/>`,
    )
    .join('');

/** Gradiente reto, em coordenadas do desenho. */
export const linear = (
  ink: Ink,
  [x1, y1, x2, y2]: readonly [number, number, number, number],
  stops: readonly Stop[],
): string =>
  gradient(
    ink,
    (id) =>
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stopTags(stops)}</linearGradient>`,
  );

/** Gradiente redondo, em coordenadas do desenho. */
export const radial = (
  ink: Ink,
  [cx, cy, r]: readonly [number, number, number],
  stops: readonly Stop[],
): string =>
  gradient(
    ink,
    (id) =>
      `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${stopTags(stops)}</radialGradient>`,
  );

export const defsOf = (ink: Ink): string =>
  `<defs>${[...ink.defs].map(([key, id]) => key.replace('id=""', `id="${id}"`)).join('')}</defs>`;

// --- Traços ---------------------------------------------------------------------------------------

export const shape = (d: string, fill: string, opacity = 1): string =>
  `<path d="${d}" fill="${fill}"${opacity === 1 ? '' : ` opacity="${opacity}"`}/>`;

export const line = (d: string, color: string, width: number, opacity = 1): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${opacity === 1 ? '' : ` opacity="${opacity}"`}/>`;

export const disc = (cx: number, cy: number, r: number, fill: string, opacity = 1): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"${opacity === 1 ? '' : ` opacity="${opacity}"`}/>`;

export const ring = (
  cx: number,
  cy: number,
  r: number,
  color: string,
  width: number,
  opacity = 1,
): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${width}"${opacity === 1 ? '' : ` opacity="${opacity}"`}/>`;

export const oval = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  opacity = 1,
): string =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${opacity === 1 ? '' : ` opacity="${opacity}"`}/>`;

// --- Materiais ------------------------------------------------------------------------------------

/** Lataria: brilho em cima, a linha do horizonte refletida no meio e sombra embaixo. */
export const bodyFill = (ink: Ink, top: number, bottom: number): string => {
  const { base, light, bright, dark, deep } = ink.paint;
  return linear(
    ink,
    [0, top, 0, bottom],
    [
      [0, bright],
      [0.1, light],
      [0.36, base],
      [0.58, dark],
      [0.62, base],
      [0.8, dark],
      [1, deep],
    ],
  );
};

/** Vidro escuro que reflete o céu. */
export const glassFill = (ink: Ink, top: number, bottom: number): string =>
  linear(
    ink,
    [0, top, 0, bottom],
    [
      [0, '#a9ecff'],
      [0.18, '#4f93b8'],
      [0.46, '#1d3d55'],
      [0.5, '#0d1a28'],
      [1, '#060a12'],
    ],
  );

export const metalFill = (ink: Ink, top: number, bottom: number): string =>
  linear(
    ink,
    [0, top, 0, bottom],
    [
      [0, '#e6ecf5'],
      [0.35, '#8b95a7'],
      [0.55, '#3d4453'],
      [0.7, '#8590a3'],
      [1, '#23272f'],
    ],
  );

export const darkFill = (ink: Ink, top: number, bottom: number): string =>
  linear(
    ink,
    [0, top, 0, bottom],
    [
      [0, '#4a5161'],
      [0.3, '#262a34'],
      [1, '#0a0b10'],
    ],
  );

// --- Peças ----------------------------------------------------------------------------------------

/** Raios de uma roda num traço só. */
const spokes = (cx: number, cy: number, from: number, to: number, count: number, twist = 0) =>
  Array.from({ length: count }, (_, index) => {
    const angle = (index * 2 * Math.PI) / count - Math.PI / 2;
    const end = angle + twist;
    return `M${fixed(cx + Math.cos(angle) * from)} ${fixed(cy + Math.sin(angle) * from)}L${fixed(cx + Math.cos(end) * to)} ${fixed(cy + Math.sin(end) * to)}`;
  }).join('');

export type WheelKind = 'raios' | 'turbina' | 'disco' | 'aro' | 'bruta';

export function wheel(ink: Ink, cx: number, cy: number, r: number, kind: WheelKind): string {
  const { accent } = ink.paint;
  const rim = kind === 'aro' ? 0.78 : kind === 'bruta' ? 0.56 : 0.72;
  const metal = metalFill(ink, cy - r, cy + r);
  const parts = [
    disc(cx, cy, r, '#07080b'),
    ring(cx, cy, r - 1.5, '#343a48', 2),
    disc(cx, cy, r * (rim + 0.04), '#1b1e27'),
  ];
  if (kind === 'disco')
    parts.push(
      disc(cx, cy, r * rim, darkFill(ink, cy - r, cy + r)),
      ring(cx, cy, r * 0.42, '#5b6476', 2),
      line(spokes(cx, cy, r * 0.44, r * 0.68, 12), '#59627a', 1.6, 0.8),
    );
  else if (kind === 'aro')
    parts.push(
      disc(cx, cy, r * rim, '#0e1016'),
      line(spokes(cx, cy, 4, r * rim, 14, 0.34), '#aeb8ca', 1.1, 0.85),
      line(spokes(cx, cy, 4, r * rim, 14, -0.34), '#7e889b', 1.1, 0.85),
      ring(cx, cy, r * rim, metal, 4),
    );
  else
    parts.push(
      disc(cx, cy, r * rim, '#0b0d12'),
      line(
        spokes(
          cx,
          cy,
          r * 0.1,
          r * (rim - 0.04),
          kind === 'turbina' ? 9 : kind === 'bruta' ? 6 : 5,
          kind === 'turbina' ? 0.5 : 0,
        ),
        metal,
        kind === 'turbina' ? r * 0.1 : r * 0.17,
      ),
      ring(cx, cy, r * rim, metal, 3),
    );
  if (kind === 'bruta')
    parts.push(
      line(spokes(cx, cy, r * 0.88, r - 1, 22), '#2d323e', 3.4),
      ring(cx, cy, r, '#000', 1),
    );
  parts.push(
    kind === 'bruta' ? '' : ring(cx, cy, r * (rim + 0.05), accent, 1.6, 0.9),
    disc(cx, cy, r * 0.15, metal),
    disc(cx, cy, r * 0.07, accent),
    line(
      `M${fixed(cx - r * 0.7)} ${fixed(cy - r * 0.62)}A${r * 0.93} ${r * 0.93} 0 0 1 ${fixed(cx + r * 0.5)} ${fixed(cy - r * 0.79)}`,
      '#a7c8ff',
      1.6,
      0.45,
    ),
  );
  return parts.join('');
}

/** Caixa de roda: o vão escuro na lataria. */
export const arch = (cx: number, cy: number, r: number): string => disc(cx, cy, r, '#040508');

/** Facho de farol, da esquerda para a direita. */
export const beam = (ink: Ink, x: number, y: number, length = 640 - x, spread = 46): string =>
  shape(
    `M${x} ${y - 4}L${x + length} ${y - spread * 0.45}V${y + spread}L${x} ${y + 5}Z`,
    linear(
      ink,
      [x, y, x + length, y],
      [
        [0, '#dff6ff', 0.62],
        [0.45, '#a8dcff', 0.16],
        [1, '#a8dcff', 0],
      ],
    ),
  );

/** Brilho em volta de uma luz. */
export const glow = (ink: Ink, x: number, y: number, r: number, color: string, power = 0.85) =>
  disc(
    x,
    y,
    r,
    radial(
      ink,
      [x, y, r],
      [
        [0, color, power],
        [0.35, color, power * 0.4],
        [1, color, 0],
      ],
    ),
  );

/** Sombra e reflexo do veículo no asfalto molhado. */
export const ground = (ink: Ink, left: number, right: number, y: number): string => {
  const middle = (left + right) / 2;
  return (
    oval(middle, y + 3, (right - left) / 2 + 14, 9, '#010103', 0.85) +
    shape(
      `M${left + 14} ${y + 6}H${right - 10}L${right - 34} ${y + 46}H${left + 40}Z`,
      linear(
        ink,
        [0, y + 6, 0, y + 46],
        [
          [0, ink.paint.light, 0.34],
          [1, ink.paint.base, 0],
        ],
      ),
    )
  );
};

/** Hélice em movimento: uma lâmina fina e o borrão em volta. */
export const rotor = (ink: Ink, cx: number, cy: number, rx: number, ry: number): string =>
  oval(
    cx,
    cy,
    rx,
    ry,
    linear(
      ink,
      [cx - rx, cy, cx + rx, cy],
      [
        [0, '#cfe6ff', 0.05],
        [0.25, '#cfe6ff', 0.3],
        [0.5, '#cfe6ff', 0.08],
        [0.75, '#cfe6ff', 0.3],
        [1, '#cfe6ff', 0.05],
      ],
    ),
  ) +
  line(`M${cx - rx} ${cy + ry * 0.4}L${cx + rx} ${cy - ry * 0.4}`, '#d9e6f7', 3, 0.85) +
  line(
    `M${fixed(cx - rx * 0.7)} ${fixed(cy - ry * 0.7)}L${fixed(cx + rx * 0.7)} ${fixed(cy + ry * 0.7)}`,
    '#8494ab',
    2.4,
    0.6,
  );

/** Jato de empuxo: do bocal para onde o ar sai. */
export const thrust = (
  ink: Ink,
  [x, y]: readonly [number, number],
  [dx, dy]: readonly [number, number],
  width: number,
  color: string,
): string => {
  const length = Math.hypot(dx, dy);
  const [nx, ny] = [(-dy / length) * width, (dx / length) * width];
  const cone = (scale: number, reach: number) =>
    `M${fixed(x + nx * scale)} ${fixed(y + ny * scale)}Q${fixed(x + dx * reach * 0.5 + nx * scale * 1.1)} ${fixed(y + dy * reach * 0.5 + ny * scale * 1.1)} ${fixed(x + dx * reach)} ${fixed(y + dy * reach)}Q${fixed(x + dx * reach * 0.5 - nx * scale * 1.1)} ${fixed(y + dy * reach * 0.5 - ny * scale * 1.1)} ${fixed(x - nx * scale)} ${fixed(y - ny * scale)}Z`;
  const fade = (tint: string, power: number, reach: number) =>
    linear(
      ink,
      [x, y, Math.round(x + dx * reach), Math.round(y + dy * reach)],
      [
        [0, tint, power],
        [1, tint, 0],
      ],
    );
  return (
    glow(ink, x, y, width * 2.4, color, 0.6) +
    shape(cone(1, 1), fade(color, 0.85, 1)) +
    shape(cone(0.5, 0.6), fade('#ffffff', 0.95, 0.6))
  );
};

// --- Cenário --------------------------------------------------------------------------------------

/** Sorteio com semente: o mesmo modelo tem sempre a mesma cidade atrás. */
export function seeded(seed: string): () => number {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.codePointAt(0)!, 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Céu de cima a baixo e os neons da rua, por noite. */
const NIGHTS = [
  { sky: ['#070817', '#1d1546', '#7a2a6e'], neon: ['#ff3d9a', '#35e0ff', '#ffb547'] },
  { sky: ['#050b18', '#0d2a47', '#1f7a8c'], neon: ['#35e0ff', '#ff5e7a', '#9dff6b'] },
  { sky: ['#0b0713', '#3a1430', '#b5482f'], neon: ['#ffb547', '#ff3d9a', '#35e0ff'] },
  { sky: ['#060718', '#231a5c', '#5b45b8'], neon: ['#b06bff', '#35e0ff', '#ff5e7a'] },
] as const;

export type SceneKind = 'rua' | 'agua' | 'ceu';

export function scene(ink: Ink, kind: SceneKind, seed: string): string {
  const next = seeded(seed);
  const between = (min: number, max: number) => Math.round(min + next() * (max - min));
  const night = NIGHTS[between(0, NIGHTS.length - 1)]!;
  const [top, middle, haze] = night.sky;
  const horizon = kind === 'rua' ? 254 : kind === 'agua' ? 218 : 360;
  /** Fileira de prédios e as janelas acesas dela. */
  const skyline = (low: number, high: number, wide: number, windows: number) => {
    let x = -10;
    let d = `M-10 ${horizon}`;
    const lit: string[] = [];
    while (x < 650) {
      const width = between(wide * 0.6, wide * 1.4);
      const height = between(low, high);
      const roof = horizon - height;
      d += `V${roof}H${x + width}`;
      if (next() < 0.3) d += `V${roof - between(10, 26)}h2V${roof}`;
      for (let index = 0; index < windows; index += 1)
        lit.push(
          `M${x + 5 + 9 * between(0, Math.max(0, Math.floor((width - 14) / 9)))} ${roof + 8 + 8 * between(0, Math.max(0, Math.floor((height - 18) / 8)))}h5v3h-5z`,
        );
      x += width + 1;
    }
    return { d: `${d}V${horizon}Z`, lit };
  };
  const tall = kind === 'ceu' ? 0.62 : 1;
  const far = skyline(70 * tall, 175 * tall, 46, 0);
  const near = skyline(34 * tall, 128 * tall, 62, 9);
  const third = Math.ceil(near.lit.length / 3);
  const signs = Array.from({ length: 4 }, (_, index) => {
    const x = between(20 + index * 155, 130 + index * 155);
    return {
      x,
      y: horizon - between(46, 104) * tall,
      h: between(20, 42),
      color: night.neon[index % 3]!,
    };
  });
  const parts = [
    `<rect width="640" height="360" fill="${linear(
      ink,
      [0, 0, 0, horizon],
      [
        [0, top],
        [0.55, middle],
        [1, haze],
      ],
    )}"/>`,
    glow(ink, 350, kind === 'ceu' ? 180 : horizon - 26, 250, mix(haze, '#ffffff', 0.3), 0.6),
  ];
  if (kind === 'ceu')
    parts.push(
      disc(538, 66, 30, '#f4e9ff', 0.85),
      glow(ink, 538, 66, 92, '#d8c7ff', 0.5),
      shape(
        'M0 128Q120 106 250 124T470 116T640 128V146Q520 134 400 144T160 142T0 152Z',
        '#ffffff',
        0.06,
      ),
      shape('M0 236Q150 214 300 232T640 222V252Q480 240 330 250T0 258Z', '#ffffff', 0.08),
    );
  parts.push(
    shape(far.d, mix(middle, haze, 0.42), 0.75),
    shape(near.d, mix(top, middle, 0.34)),
    ...night.neon.map((color, index) =>
      shape(near.lit.slice(index * third, (index + 1) * third).join(''), color, 0.72),
    ),
    ...signs.map(
      ({ x, y, h, color }) =>
        `<rect x="${x}" y="${Math.round(y)}" width="7" height="${h}" rx="2" fill="${color}"/>` +
        glow(ink, x + 3, Math.round(y + h / 2), 34, color, 0.55),
    ),
  );
  if (kind === 'rua')
    parts.push(
      `<rect y="${horizon}" width="640" height="${360 - horizon}" fill="${linear(
        ink,
        [0, horizon, 0, 360],
        [
          [0, mix(haze, '#0a0a12', 0.72)],
          [0.3, '#12111c'],
          [1, '#050509'],
        ],
      )}"/>`,
      ...signs.map(({ x, color }) =>
        shape(
          `M${x - 6} ${horizon}h20l10 78h-40z`,
          linear(
            ink,
            [0, horizon, 0, horizon + 78],
            [
              [0, color, 0.42],
              [1, color, 0],
            ],
          ),
        ),
      ),
      line(`M0 ${horizon + 1}H640`, mix(haze, '#ffffff', 0.35), 1.4, 0.5),
      shape(
        'M20 338h84l-8 5h-86zM172 338h84l-4 5h-86zM324 338h84l2 5h-86zM476 338h84l8 5h-86z',
        '#d8d2ea',
        0.3,
      ),
    );
  if (kind === 'agua') {
    const waves = (count: number, from: number, to: number) =>
      Array.from({ length: count }, () => {
        const y = between(from, to);
        return `M${between(-10, 600)} ${y}h${between(18, 30 + (y - horizon) * 0.6)}`;
      }).join('');
    parts.push(
      `<rect y="${horizon}" width="640" height="${360 - horizon}" fill="${linear(
        ink,
        [0, horizon, 0, 360],
        [
          [0, mix(haze, '#0b2036', 0.45)],
          [0.35, '#0c2238'],
          [1, '#040a14'],
        ],
      )}"/>`,
      ...signs.map(({ x, color }) =>
        line(
          `M${x - 8} ${horizon + 8}h22M${x - 4} ${horizon + 18}h16M${x - 14} ${horizon + 30}h30M${x - 6} ${horizon + 46}h20`,
          color,
          2.6,
          0.42,
        ),
      ),
      line(waves(26, horizon + 5, horizon + 60), '#8fd0ee', 1.4, 0.3),
      line(waves(18, horizon + 62, 352), '#7fb8dd', 2.2, 0.24),
    );
  }
  return parts.join('');
}
