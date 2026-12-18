/**
 * Cena arcana do Codexveil: paisagem noturna em SVG (céu violeta, estrelas, lua, montanhas,
 * um castelo de torres pontiagudas sobre um rochedo e névoa). É gerada a partir de uma
 * "semente" (ex.: o nome da campanha), então cada campanha tem a sua própria paisagem, sempre
 * no mesmo estilo. Usada como banner, capa padrão de campanha e fundo (web e mobile).
 *
 * A saída nunca contém o texto da semente: ela só alimenta o gerador pseudoaleatório.
 */

/** Gerador determinístico (mulberry32) a partir do hash da semente. */
function random(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 800;
const H = 450;
const r1 = (value: number) => Math.round(value * 10) / 10;

/** Cordilheira irregular entre `base` e `base - height`. */
function ridge(rand: () => number, base: number, height: number, step: number): string {
  let path = `M0 ${H} L0 ${r1(base - rand() * height)}`;
  for (let x = step; x <= W + step; x += step) {
    const peak = base - height * (0.35 + rand() * 0.65);
    path += ` L${r1(x - step / 2)} ${r1(peak)} L${r1(x)} ${r1(base - rand() * height * 0.4)}`;
  }
  return `${path} L${W} ${H} Z`;
}

/** Castelo: rochedo + torres com telhados pontiagudos e janelas acesas. */
function castle(rand: () => number, cx: number, ground: number): { body: string; windows: string } {
  const towers = 4 + Math.floor(rand() * 4);
  const spread = 150 + rand() * 90;
  let body = '';
  let windows = '';
  // Rochedo
  body += `<path d="M${r1(cx - spread * 0.85)} ${H} L${r1(cx - spread * 0.6)} ${r1(ground + 10)} Q${r1(cx)} ${r1(ground - 18)} ${r1(cx + spread * 0.6)} ${r1(ground + 12)} L${r1(cx + spread * 0.9)} ${H} Z"/>`;
  for (let i = 0; i < towers; i++) {
    const t = towers === 1 ? 0.5 : i / (towers - 1);
    const center = i === Math.floor(towers / 2);
    const x = cx - spread / 2 + t * spread + (rand() - 0.5) * 14;
    const w = (center ? 22 : 10) + rand() * (center ? 10 : 10);
    const h = (center ? 150 : 55) + rand() * (center ? 70 : 85);
    const top = ground - h;
    const roof = w * (1.4 + rand() * 1.2);
    body += `<rect x="${r1(x - w / 2)}" y="${r1(top)}" width="${r1(w)}" height="${r1(h + 20)}"/>`;
    body += `<path d="M${r1(x - w / 2 - 2)} ${r1(top)} L${r1(x)} ${r1(top - roof)} L${r1(x + w / 2 + 2)} ${r1(top)} Z"/>`;
    // Pináculo fino no alto das torres maiores
    if (h > 120) body += `<rect x="${r1(x - 0.8)}" y="${r1(top - roof - 14)}" width="1.6" height="14"/>`;
    const lit = 1 + Math.floor(rand() * 3);
    for (let k = 0; k < lit; k++) {
      if (rand() < 0.35) continue;
      const wy = top + 14 + rand() * Math.max(10, h - 40);
      windows += `<rect x="${r1(x - 1.6)}" y="${r1(wy)}" width="3.2" height="5.5" rx="1.2"/>`;
    }
  }
  // Muralha entre as torres
  body += `<rect x="${r1(cx - spread / 2)}" y="${r1(ground - 38)}" width="${r1(spread)}" height="60"/>`;
  return { body, windows };
}

export interface ArcaneSceneOptions {
  /** Esconde o castelo (fundos discretos). */
  noCastle?: boolean;
  /** Esconde a lua (quando outro elemento ocupa o céu, como o círculo arcano do Tomo). */
  noMoon?: boolean;
}

/** SVG da cena (viewBox 800×450, cobre a área como `object-fit: cover`). */
export function arcaneSceneSvg(seed: string, options: ArcaneSceneOptions = {}): string {
  const rand = random(seed || 'codexveil');
  const hue = 258 + (rand() - 0.5) * 30; // violeta, puxando para índigo ou magenta
  const sky = [`hsl(${r1(hue)} 55% 4%)`, `hsl(${r1(hue)} 52% 14%)`, `hsl(${r1(hue + 6)} 48% 30%)`];
  const moonX = W * (0.55 + rand() * 0.3);
  const moonY = H * (0.16 + rand() * 0.14);
  const moonR = 34 + rand() * 26;
  const crescent = rand() < 0.35;
  const castleLeft = rand() < 0.5;
  const castleX = castleLeft ? W * (0.2 + rand() * 0.15) : W * (0.62 + rand() * 0.18);
  const ground = H * (0.72 + rand() * 0.06);

  let stars = '';
  for (let i = 0; i < 70; i++) {
    const x = rand() * W;
    const y = rand() * H * 0.62;
    const r = rand() < 0.1 ? 1.6 : 0.4 + rand() * 0.8;
    stars += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" opacity="${r1(0.3 + rand() * 0.7)}"/>`;
  }
  // Duas estrelas de quatro pontas (o símbolo da marca)
  let sparkles = '';
  for (let i = 0; i < 2; i++) {
    const x = rand() * W;
    const y = 20 + rand() * H * 0.4;
    const s = 5 + rand() * 5;
    sparkles += `<path d="M${r1(x)} ${r1(y - s)} L${r1(x + s * 0.22)} ${r1(y - s * 0.22)} L${r1(x + s)} ${r1(y)} L${r1(x + s * 0.22)} ${r1(y + s * 0.22)} L${r1(x)} ${r1(y + s)} L${r1(x - s * 0.22)} ${r1(y + s * 0.22)} L${r1(x - s)} ${r1(y)} L${r1(x - s * 0.22)} ${r1(y - s * 0.22)} Z"/>`;
  }

  const far = ridge(rand, H * 0.66, H * 0.22, 90);
  const mid = ridge(rand, H * 0.8, H * 0.16, 70);
  const build = options.noCastle ? null : castle(rand, castleX, ground);
  const near = ridge(rand, H * 0.95, H * 0.1, 60);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">`,
    '<defs>',
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>`,
    `<radialGradient id="g"><stop offset="0" stop-color="#F5EDE7" stop-opacity=".55"/><stop offset=".35" stop-color="#A88BFF" stop-opacity=".22"/><stop offset="1" stop-color="#A88BFF" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A88BFF" stop-opacity="0"/><stop offset="1" stop-color="#C2AEFF" stop-opacity=".22"/></linearGradient>`,
    '</defs>',
    `<rect width="${W}" height="${H}" fill="url(#s)"/>`,
    `<g fill="#F5EDE7">${stars}</g>`,
    `<g fill="#DCD0FF" opacity=".9">${sparkles}</g>`,
    options.noMoon ? '' : `<circle cx="${r1(moonX)}" cy="${r1(moonY)}" r="${r1(moonR * 3.2)}" fill="url(#g)"/>`,
    options.noMoon ? '' : `<circle cx="${r1(moonX)}" cy="${r1(moonY)}" r="${r1(moonR)}" fill="#F3EAF2"/>`,
    crescent && !options.noMoon ? `<circle cx="${r1(moonX + moonR * 0.45)}" cy="${r1(moonY - moonR * 0.2)}" r="${r1(moonR * 0.92)}" fill="${sky[1]}"/>` : '',
    `<path d="${far}" fill="hsl(${r1(hue)} 40% 20%)" opacity=".85"/>`,
    `<rect y="${r1(H * 0.55)}" width="${W}" height="${r1(H * 0.3)}" fill="url(#m)"/>`,
    `<path d="${mid}" fill="hsl(${r1(hue)} 38% 11%)"/>`,
    build ? `<g fill="hsl(${r1(hue)} 40% 7%)">${build.body}</g><g fill="#C2AEFF" opacity=".95">${build.windows}</g>` : '',
    `<path d="${near}" fill="#07070A"/>`,
    '</svg>',
  ].join('');
}

/** A cena como `data:` URL (para `background-image` ou `<img>`). */
export function arcaneSceneDataUrl(seed: string, options?: ArcaneSceneOptions): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(arcaneSceneSvg(seed, options))}`;
}

/** Uma mesa (morro de topo chato do deserto), com a base em `ground`. */
function mesa(x: number, width: number, height: number, ground: number): string {
  const top = ground - height;
  const cap = width * 0.18;
  return `M${r1(x)} ${r1(ground)} L${r1(x + cap)} ${r1(top + height * 0.12)} L${r1(x + cap * 1.4)} ${r1(top)} L${r1(x + width - cap * 1.5)} ${r1(top)} L${r1(x + width - cap)} ${r1(top + height * 0.1)} L${r1(x + width)} ${r1(ground)} Z`;
}

/** Cacto saguaro (tronco e dois braços) em silhueta, com a base em `ground`. */
function cactus(x: number, height: number, ground: number, flip: boolean): string {
  const w = height * 0.16;
  const top = ground - height;
  const armY = top + height * 0.42;
  const armH = height * 0.3;
  const s = flip ? -1 : 1;
  const trunk = `<rect x="${r1(x - w / 2)}" y="${r1(top)}" width="${r1(w)}" height="${r1(height)}" rx="${r1(w / 2)}"/>`;
  const left = `<rect x="${r1(x - s * w * 1.9 - w / 2)}" y="${r1(armY - armH)}" width="${r1(w * 0.85)}" height="${r1(armH)}" rx="${r1(w * 0.42)}"/><rect x="${r1(Math.min(x, x - s * w * 1.9))}" y="${r1(armY - w * 0.8)}" width="${r1(w * 1.9)}" height="${r1(w * 0.8)}" rx="${r1(w * 0.4)}"/>`;
  const right = `<rect x="${r1(x + s * w * 1.5 - w / 2)}" y="${r1(armY - armH * 0.6)}" width="${r1(w * 0.8)}" height="${r1(armH * 0.75)}" rx="${r1(w * 0.4)}"/><rect x="${r1(Math.min(x, x + s * w * 1.5))}" y="${r1(armY + armH * 0.1)}" width="${r1(w * 1.5)}" height="${r1(w * 0.75)}" rx="${r1(w * 0.37)}"/>`;
  return trunk + left + right;
}

/**
 * Cena de faroeste (O Som das Seis): pôr do sol sobre o deserto, mesas no horizonte, poeira,
 * cactos e uma cerca de madeira. Mesma ideia da cena arcana: gerada pela semente, sem texto.
 */
export function frontierSceneSvg(seed: string): string {
  const rand = random(`frontier:${seed || 'codexveil'}`);
  const sunX = W * (0.3 + rand() * 0.4);
  const horizon = H * 0.66;
  const sunR = 46 + rand() * 18;

  let mesas = '';
  for (let i = 0; i < 3; i++) {
    const width = 140 + rand() * 170;
    const x = rand() * (W - width * 0.6) - width * 0.2;
    mesas += `<path d="${mesa(x, width, 50 + rand() * 70, horizon + 4)}"/>`;
  }
  let dust = '';
  for (let i = 0; i < 40; i++) {
    dust += `<circle cx="${r1(rand() * W)}" cy="${r1(horizon - 30 + rand() * (H - horizon + 30))}" r="${r1(0.6 + rand() * 1.6)}" opacity="${r1(0.2 + rand() * 0.5)}"/>`;
  }
  const cactusLeft = rand() < 0.5;
  const cx1 = cactusLeft ? W * (0.08 + rand() * 0.12) : W * (0.8 + rand() * 0.12);
  const cx2 = cactusLeft ? W * (0.24 + rand() * 0.08) : W * (0.68 + rand() * 0.08);
  const cacti = cactus(cx1, 120 + rand() * 40, H * 0.97, !cactusLeft) + cactus(cx2, 50 + rand() * 20, H * 0.86, cactusLeft);
  // Cerca de madeira do lado oposto aos cactos
  const fenceStart = cactusLeft ? W * 0.62 : W * 0.04;
  let fence = '';
  for (let i = 0; i < 6; i++) {
    const px = fenceStart + i * 54;
    fence += `<rect x="${r1(px)}" y="${r1(H * 0.8 - (i % 2) * 3)}" width="7" height="${r1(H * 0.2)}"/>`;
  }
  fence += `<rect x="${r1(fenceStart - 8)}" y="${r1(H * 0.84)}" width="${r1(5 * 54 + 22)}" height="6" transform="rotate(-1.5 ${r1(fenceStart)} ${r1(H * 0.84)})"/>`;
  fence += `<rect x="${r1(fenceStart - 8)}" y="${r1(H * 0.9)}" width="${r1(5 * 54 + 22)}" height="6" transform="rotate(1 ${r1(fenceStart)} ${r1(H * 0.9)})"/>`;

  const far = ridge(rand, horizon + 10, H * 0.05, 80);
  const near = ridge(rand, H * 0.93, H * 0.05, 60);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">`,
    '<defs>',
    '<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A1238"/><stop offset=".35" stop-color="#8A2E2A"/><stop offset=".62" stop-color="#E0782F"/><stop offset=".72" stop-color="#F6C46A"/><stop offset="1" stop-color="#7A3A1E"/></linearGradient>',
    '<radialGradient id="g"><stop offset="0" stop-color="#FFE6A8" stop-opacity=".9"/><stop offset=".4" stop-color="#F59E42" stop-opacity=".35"/><stop offset="1" stop-color="#F59E42" stop-opacity="0"/></radialGradient>',
    '<linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2B266" stop-opacity="0"/><stop offset="1" stop-color="#E8A25A" stop-opacity=".45"/></linearGradient>',
    '</defs>',
    `<rect width="${W}" height="${H}" fill="url(#s)"/>`,
    `<circle cx="${r1(sunX)}" cy="${r1(horizon - sunR * 0.35)}" r="${r1(sunR * 3.4)}" fill="url(#g)"/>`,
    `<circle cx="${r1(sunX)}" cy="${r1(horizon - sunR * 0.35)}" r="${r1(sunR)}" fill="#FFD27A"/>`,
    `<g fill="#6B2A22" opacity=".92">${mesas}</g>`,
    `<path d="${far}" fill="#4A1E18"/>`,
    `<rect y="${r1(horizon - 40)}" width="${W}" height="${r1(H - horizon + 40)}" fill="url(#d)"/>`,
    `<g fill="#F6D29A">${dust}</g>`,
    `<path d="${near}" fill="#24110C"/>`,
    `<g fill="#3A1E12">${fence}</g>`,
    `<g fill="#140906">${cacti}</g>`,
    '</svg>',
  ].join('');
}

/**
 * Cidade de neon à noite (Cyberpunk RED): arranha-céus, letreiros abstratos, trânsito aéreo e
 * chuva fina. Desenho próprio, sem arte do livro nem de outras obras.
 */
export function neonCitySceneSvg(seed: string): string {
  const rand = random(`neon:${seed || 'codexveil'}`);
  const neon = ['#FF3B5C', '#21E6E6', '#FFD23F', '#B14CFF'];
  const pick = () => neon[Math.floor(rand() * neon.length)]!;
  const horizon = H * 0.82;
  const row = (count: number, low: number, high: number, lit: number) => {
    let bodies = '';
    let lights = '';
    for (let i = 0; i < count; i++) {
      const width = (W / count) * (0.75 + rand() * 0.6);
      const x = (W / count) * i - width * 0.1;
      const height = low + rand() * (high - low);
      const top = horizon - height;
      bodies += `<rect x="${r1(x)}" y="${r1(top)}" width="${r1(width)}" height="${r1(H - top)}"/>`;
      if (rand() < 0.4)
        bodies += `<rect x="${r1(x + width * 0.45)}" y="${r1(top - 26)}" width="2" height="26"/>`;
      for (let n = 0; n < lit; n++)
        lights += `<rect x="${r1(x + 5 + rand() * (width - 14))}" y="${r1(top + 10 + rand() * (height - 20))}" width="${r1(3 + rand() * 6)}" height="2.4" fill="${rand() < 0.7 ? '#FFE3B0' : pick()}" opacity="${r1(0.4 + rand() * 0.5)}"/>`;
      if (lit && rand() < 0.45)
        lights += `<rect x="${r1(x + width * 0.2)}" y="${r1(top + 16)}" width="${r1(6 + rand() * 6)}" height="${r1(30 + rand() * 46)}" rx="2" fill="${pick()}" opacity=".85"/>`;
    }
    return { bodies, lights };
  };
  const far = row(16, 90, 210, 0);
  const near = row(9, 110, 290, 11);
  let rain = '';
  for (let i = 0; i < 46; i++) {
    const x = rand() * W;
    const y = rand() * H;
    rain += `<path d="M${r1(x)} ${r1(y)} l-4 18"/>`;
  }
  let traffic = '';
  for (let i = 0; i < 9; i++)
    traffic += `<rect x="${r1(rand() * W)}" y="${r1(60 + rand() * 150)}" width="${r1(10 + rand() * 26)}" height="1.6" fill="${pick()}" opacity=".7"/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">`,
    '<defs>',
    '<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07060F"/><stop offset=".5" stop-color="#2A0D33"/><stop offset=".8" stop-color="#8E1538"/><stop offset="1" stop-color="#1A0B18"/></linearGradient>',
    '<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#21E6E6" stop-opacity=".28"/><stop offset="1" stop-color="#21E6E6" stop-opacity="0"/></linearGradient>',
    '</defs>',
    `<rect width="${W}" height="${H}" fill="url(#s)"/>`,
    `<g fill="#3A1030" opacity=".85">${far.bodies}</g>`,
    traffic,
    `<g fill="#0B0912">${near.bodies}</g>`,
    near.lights,
    `<rect y="${r1(horizon)}" width="${W}" height="${r1(H - horizon)}" fill="#0A0810"/>`,
    `<rect y="${r1(horizon)}" width="${W}" height="${r1(H - horizon)}" fill="url(#w)"/>`,
    `<rect y="${r1(horizon)}" width="${W}" height="1.6" fill="#21E6E6" opacity=".7"/>`,
    `<g stroke="#BFEFFF" stroke-width="1" opacity=".18">${rain}</g>`,
    '</svg>',
  ].join('');
}

/** A cidade de neon como `data:` URL. */
export function neonCitySceneDataUrl(seed: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(neonCitySceneSvg(seed))}`;
}

/** A cena de faroeste como `data:` URL. */
export function frontierSceneDataUrl(seed: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(frontierSceneSvg(seed))}`;
}
