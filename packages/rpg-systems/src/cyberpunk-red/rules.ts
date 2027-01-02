/**
 * Regras do Cyberpunk RED usadas pela ficha e pela criação (páginas do livro impresso nos
 * comentários). Nenhum texto do livro vive aqui; o que o livro não define está marcado como
 * regra da casa e listado em `docs/CYBERPUNK_RED.md`.
 */
import type { CpBook, CpWeaponData } from './books/pack';
import {
  CP_BODY_SLOT_GROUPS,
  CP_BODY_SLOTS,
  CP_BOOSTERS,
  CP_SKILLS,
  CP_STATS,
  cpCyberwareGroupLabels,
  cpRoleLabels,
  cpSoloLabels,
  cpStatLabels,
  findCpSkill,
  type CpRole,
  type CpSoloOption,
  type CpStat,
} from './data';
import { CP_MEDICAL_HELP, isMedical } from './effects';
import type { CpCyberware, CpWeapon, CyberpunkSheet } from './sheet';

// --- Papéis -----------------------------------------------------------------------------------

export const roleRank = (sheet: CyberpunkSheet, role: CpRole): number =>
  sheet.roles.find((item) => item.role === role)?.rank ?? 0;

/** Maior degrau alcançado com os pontos postos numa opção do Solo (p. 146). */
export function soloEffect(sheet: CyberpunkSheet, option: CpSoloOption): number {
  if (!roleRank(sheet, 'solo')) return 0;
  const spent = sheet.abilities.solo[option];
  return cpSoloLabels[option].steps.findLastIndex((cost) => cost <= spent);
}

/** Ações NET por turno conforme o posto de Interface (p. 147). */
export const netActions = (rank: number): number =>
  rank <= 0 ? 0 : rank <= 3 ? 2 : rank <= 6 ? 3 : rank <= 9 ? 4 : 5;

/** Instala na ordem da lista. Uma cópia que não cabe continua guardada. */
export function deckLoad(sheet: CyberpunkSheet) {
  const { programs, deckSlots } = sheet.netrunning;
  let used = 0;
  const installed = programs.map((program) => {
    if (!deckSlots || used + program.slots > deckSlots) return false;
    used += program.slots;
    return true;
  });
  return { used, installed };
}

/** Posto de Interface somado ao programa instalado e ativado que melhora a ação. */
export function interfaceBonus(sheet: CyberpunkSheet, action: string): number {
  const rank = roleRank(sheet, 'netrunner');
  const { installed } = deckLoad(sheet);
  const boosted = sheet.netrunning.programs.some(
    (program, index) => installed[index] && program.active && CP_BOOSTERS[program.key] === action,
  );
  return rank + (boosted ? 2 : 0);
}

/** Distribuição dos pontos de habilidade de papel que não fecha com o posto. */
export function roleAbilityIssues(sheet: CyberpunkSheet): string[] {
  const issues: string[] = [];
  const sum = (values: Record<string, number>) =>
    Object.values(values).reduce((total, value) => total + value, 0);
  const solo = roleRank(sheet, 'solo');
  const spentSolo = sum(sheet.abilities.solo);
  if (spentSolo > solo)
    issues.push(`Consciência de Combate: ${spentSolo} pontos usados de ${solo}.`);
  const tech = roleRank(sheet, 'tech');
  const spentTech = sum(sheet.abilities.tech);
  if (spentTech > tech * 2) issues.push(`Artífice: ${spentTech} pontos usados de ${tech * 2}.`);
  if (Object.values(sheet.abilities.tech).some((value) => value > tech))
    issues.push(`Artífice: cada especialidade vai até o seu posto (${tech}).`);
  const medtech = roleRank(sheet, 'medtech');
  const spentMed = sum(sheet.abilities.medtech);
  if (spentMed > medtech) issues.push(`Medicina: ${spentMed} pontos usados de ${medtech}.`);
  if (sheet.abilities.medtech.pharmaceuticals > 5 || sheet.abilities.medtech.cryosystems > 5)
    issues.push('Medicina: Fármacos e Criosistemas vão até 5 pontos cada.');
  return issues;
}

// --- Humanidade (p. 80, 108-109 e 230-231) ------------------------------------------------------

/**
 * Máxima pela regra do livro (p. 230 impressa): EMP × 10, menos 2 por peça que tirou Humanidade
 * (borgware, 4); peças sem perda não reduzem. O corpo projetado (`vessel`) pode somar ao limite.
 */
export function humanityMaxByBook(sheet: CyberpunkSheet): number {
  const chrome = sheet.cyberware.reduce(
    (total, piece) => total + (piece.humanityLost > 0 ? (piece.group === 'borgware' ? 4 : 2) : 0),
    0,
  );
  const vessel = sheet.vessel?.humanityBonus ?? 0;
  return Math.max(0, sheet.stats.emp * 10 + vessel - chrome - sheet.humanity.permanentLoss);
}
/** O valor manual do mestre, quando existe, ou a conta do livro (no banco, `cp_humanity_cap`). */
export const humanityMax = (sheet: CyberpunkSheet): number =>
  sheet.humanity.maxOverride ?? humanityMaxByBook(sheet);
/** A EMP atual é a dezena da Humanidade. */
export const currentEmp = (humanity: number): number => Math.max(0, Math.floor(humanity / 10));
export const isCyberpsycho = (humanity: number): boolean => humanity < 0;

/** "1d6/2" → metade arredondada para cima; devolve o total da perda. */
export function humanityLossFromRoll(dice: string, total: number): number {
  return dice.endsWith('/2') ? Math.ceil(total / 2) : total;
}

// --- Cyberware ----------------------------------------------------------------------------------

const has = (sheet: CyberpunkSheet, key: string) =>
  sheet.cyberware.some((piece) => piece.key === key);
const amount = (sheet: CyberpunkSheet, key: string) =>
  sheet.cyberware.filter((piece) => piece.key === key).length;

/** CORPO com enxertos (+2 cada, até 10) e frames lineares (12 ou 14), p. 114 e 116. */
function bodyWithChrome(sheet: CyberpunkSheet): number {
  const grafted = Math.max(
    sheet.stats.body,
    Math.min(10, sheet.stats.body + 2 * amount(sheet, 'enxerto-muscular-e-malha-ossea')),
  );
  if (has(sheet, 'frame-linear-implantado-beta')) return Math.max(grafted, 14);
  if (has(sheet, 'frame-linear-implantado-sigma')) return Math.max(grafted, 12);
  return grafted;
}

/**
 * Bônus fixos de cyberware nas perícias (pela chave do pacote). Os situacionais (Audição
 * Amplificada só ouvindo, Audiovox só cantando) ficam no texto da peça, sem somar sozinhos.
 */
const CYBER_SKILL_BONUSES: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  'imagem-aperfeicoada': { perception: 2, 'lip-reading': 2, conceal: 2 },
  'analisador-de-estresse-por-voz': { 'human-perception': 2, interrogation: 2 },
  'aglutinador-de-toxina': { resist: 2 },
  'cobertura-de-supercromo': { wardrobe: 2 },
  medscanner: { 'first-aid': 2, paramedic: 2 },
  techscanner: {
    'basic-tech': 2,
    cybertech: 2,
    'electronics-security': 2,
    weaponstech: 2,
    'land-vehicle-tech': 2,
    'sea-vehicle-tech': 2,
    'air-vehicle-tech': 2,
  },
};
/** O aparelho de mão dá o mesmo bônus do implante e não soma com ele (p. 101 e 355). */
const HANDHELD_SCANNERS: Readonly<Record<string, string>> = {
  'gear-escaner-medico': 'medscanner',
  'gear-techscanner': 'techscanner',
};
/** Tatuagens Luminosas para o bônus de estilo (p. 110). */
const TATTOOS_FOR_STYLE = 3;

export function skillBonuses(
  sheet: CyberpunkSheet,
  skill: string,
): { source: string; value: number }[] {
  const out: { source: string; value: number }[] = [];
  const used = new Set<string>();
  for (const piece of sheet.cyberware) {
    const value = CYBER_SKILL_BONUSES[piece.key]?.[skill];
    if (value && !used.has(piece.key)) {
      used.add(piece.key);
      out.push({ source: piece.name, value });
    }
  }
  for (const item of sheet.inventory) {
    const twin = HANDHELD_SCANNERS[item.key];
    const value = twin && item.quantity > 0 ? CYBER_SKILL_BONUSES[twin]?.[skill] : 0;
    if (twin && value && !used.has(twin)) {
      used.add(twin);
      out.push({ source: item.name, value });
    }
  }
  if (skill === 'wardrobe' && amount(sheet, 'tatuagem-luminosa') >= TATTOOS_FOR_STYLE)
    out.push({ source: 'Três Tatuagens Luminosas', value: 2 });
  if (
    skill === 'personal-grooming' &&
    has(sheet, 'techcabelo') &&
    has(sheet, 'pigmentacao-artificial')
  )
    out.push({ source: 'Techcabelo + Pigmentação Artificial', value: 2 });
  const threat = skill === 'perception' ? soloEffect(sheet, 'threat') : 0;
  if (threat) out.push({ source: cpSoloLabels.threat.name, value: threat });
  const field = roleRank(sheet, 'tech') ? sheet.abilities.tech.field : 0;
  if (field && TECH_FIELD_SKILLS.includes(skill))
    out.push({ source: 'Perícia de campo', value: field });
  return out;
}
const TECH_FIELD_SKILLS = [
  'basic-tech',
  'cybertech',
  'electronics-security',
  'weaponstech',
  'land-vehicle-tech',
  'sea-vehicle-tech',
  'air-vehicle-tech',
];

/** Espaços da peça: os dela e os 5 que a Matriz de Sensores abre no Conjunto de Cyberáudio. */
export const slotsOf = (sheet: Pick<CyberpunkSheet, 'cyberware'>, piece: CpCyberware): number =>
  isMedical(piece)
    ? 0
    : piece.gives +
      (piece.key === 'conjunto-de-cyberaudio' &&
      sheet.cyberware.some((item) => item.key === 'matriz-de-sensores')
        ? SENSOR_ARRAY_SLOTS
        : 0);
const SENSOR_ARRAY_SLOTS = 5;
/** Espaços da peça já ocupados pelas opções instaladas nela. */
export const slotsUsed = (sheet: Pick<CyberpunkSheet, 'cyberware'>, id: string): number =>
  sheet.cyberware
    .filter((piece) => piece.host === id)
    .reduce((total, piece) => total + piece.uses, 0);
/** Coberturas e afins exigem a peça, mas não gastam espaço dela (p. 116). */
export const slotUseLabel = (uses: number): string =>
  uses ? `ocupa ${uses} espaço${uses === 1 ? '' : 's'}` : 'não ocupa espaço';
/** A peça aceita opções daquela base? Classe médica nunca aceita. */
export const isHostFor = (host: CpCyberware, base: string): boolean =>
  !isMedical(host) &&
  (base === 'limb' ? ['cyberbraco', 'cyberperna'].includes(host.key) : host.key === base);

/** Peças que exigem base, slots ou corpo que a ficha não tem (p. 110-116). */
export function cyberwareIssues(sheet: CyberpunkSheet): string[] {
  const issues: string[] = [];
  for (const group of CP_BODY_SLOT_GROUPS) {
    const used = sheet.cyberware.filter((piece) => piece.group === group).length;
    if (used > CP_BODY_SLOTS)
      issues.push(`${cpCyberwareGroupLabels[group]}: ${used} peças para ${CP_BODY_SLOTS} slots.`);
  }
  const byId = new Map(sheet.cyberware.map((piece) => [piece.id, piece]));
  for (const piece of sheet.cyberware) {
    const slots = slotsOf(sheet, piece);
    const used = slotsUsed(sheet, piece.id);
    if (slots > 0 && used > slots)
      issues.push(`${piece.name}: ${used} espaços ocupados de ${slots}.`);
    if (isMedical(piece) && sheet.cyberware.some((item) => item.host === piece.id))
      issues.push(
        `${piece.name} de classe médica não aceita opções: troque pela peça comum ou tire o que está nela.`,
      );
    if (!piece.base) continue;
    const host = byId.get(piece.host);
    const fits = host
      ? isHostFor(host, piece.base) || isMedical(host)
      : piece.flesh && (piece.base !== 'link-neural' || has(sheet, 'link-neural'));
    if (!fits) issues.push(`${piece.name}: falta a peça em que ele é instalado.`);
  }
  const pairs = new Map<string, CpCyberware[]>();
  for (const piece of sheet.cyberware)
    if (piece.paired) pairs.set(piece.key, [...(pairs.get(piece.key) ?? []), piece]);
  for (const pieces of pairs.values())
    if (pieces.length % 2 || new Set(pieces.map((piece) => piece.host)).size < pieces.length)
      issues.push(
        `${pieces[0]!.name}: precisa ser instalado em par, uma peça em cada lado do corpo.`,
      );
  if (amount(sheet, 'kerenzikov') + amount(sheet, 'sandevistan') > 1)
    issues.push('Só uma peça de Speedware pode ser instalada por vez.');
  const grafts = amount(sheet, 'enxerto-muscular-e-malha-ossea');
  if (has(sheet, 'frame-linear-implantado-sigma') && (sheet.stats.body < 6 || grafts < 1))
    issues.push('O Frame Linear Sigma exige CORPO 6 e um Enxerto Muscular.');
  if (has(sheet, 'frame-linear-implantado-beta') && (sheet.stats.body < 8 || grafts < 2))
    issues.push('O Frame Linear Beta exige CORPO 8 e dois Enxertos Musculares.');
  return issues;
}

/**
 * Base em que a peça é instalada. A tabela do livro deixa o Chip de Memória sem base, mas ele está
 * entre o chipware (encaixe sem cirurgia, como os outros chips): vai num Soquete para Chipware.
 */
export const cyberwareBase = (item: Pick<CpBook['cyberware'][number], 'key' | 'data'>): string =>
  item.key === 'chip-de-memoria' ? 'soquete-para-chipware' : item.data.base;
/** Membros e olhos têm lado (esquerdo/direito). */
export const CP_SIDED_CYBERWARE = ['cyberbraco', 'cyberperna', 'cyberolho'] as const;
export const isSidedCyberware = (key: string) =>
  (CP_SIDED_CYBERWARE as readonly string[]).includes(key);

export type CpSide = 'esquerdo' | 'direito';
export type CpLimb = 'cyberbraco' | 'cyberperna' | 'cyberolho';
/** Mão e pé cibernéticos não ocupam espaço nem impedem outra peça no braço ou na perna de carne. */
const PLAIN_ENDS = ['mao-padrao', 'pe-padrao'];
const LEG_PIECES = ['lamina-embutida', 'pe-padrao'];

/**
 * Em que parte de dois lados a peça vai: braço, perna ou olho; `limb` = braço ou perna (as
 * coberturas); `''` = a peça não tem lado. Vale para o membro e para as opções dele.
 */
export function cyberwareLimb(item: {
  key: string;
  base: string;
  group: string;
}): CpLimb | 'limb' | '' {
  if (isSidedCyberware(item.key)) return item.key as CpLimb;
  if (item.base === 'limb' || isSidedCyberware(item.base)) return item.base as CpLimb | 'limb';
  if (item.group !== 'cyberlimbs') return '';
  return LEG_PIECES.includes(item.key) ? 'cyberperna' : 'cyberbraco';
}

/** Peça que cabe também no braço ou na perna de carne, mas só uma por membro. */
export const isMeatLimbPiece = (item: { key: string; group: string; flesh: boolean }) =>
  item.flesh && item.group === 'cyberlimbs' && !PLAIN_ENDS.includes(item.key);

/** Lado da peça: o anotado nela ou, nas opções antigas, o do membro em que está instalada. */
export function pieceSide(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CpCyberware,
): CpCyberware['side'] {
  if (piece.side || !cyberwareLimb(piece)) return piece.side;
  return sheet.cyberware.find((item) => item.id === piece.host)?.side ?? '';
}

/** Parte do corpo da peça, já resolvendo braço ou perna nas coberturas. */
export function pieceLimb(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CpCyberware,
): CpLimb | '' {
  const limb = cyberwareLimb(piece);
  if (limb !== 'limb') return limb;
  const host = sheet.cyberware.find((item) => item.id === piece.host);
  return host && isSidedCyberware(host.key) ? (host.key as CpLimb) : '';
}

/** "braço direito", "perna esquerda", "olho direito". */
export function limbSideLabel(limb: CpLimb | '', side: CpCyberware['side']): string {
  if (!side) return '';
  if (limb === 'cyberperna') return `perna ${side === 'direito' ? 'direita' : 'esquerda'}`;
  if (!limb) return `lado ${side}`;
  return `${limb === 'cyberbraco' ? 'braço' : 'olho'} ${side}`;
}

/** Onde a peça está, para mostrar ao lado do nome ('' = peça sem lado ou lado não anotado). */
export const pieceSideLabel = (
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CpCyberware,
): string => limbSideLabel(pieceLimb(sheet, piece), pieceSide(sheet, piece));

/** A peça tem lado, mas a ficha ainda não sabe qual (compras de antes desta regra). */
export const isSideMissing = (sheet: Pick<CyberpunkSheet, 'cyberware'>, piece: CpCyberware) =>
  cyberwareLimb(piece) !== '' && !pieceSide(sheet, piece);

/** Anota o lado de uma peça que já está na ficha. */
export const setCyberwareSide = (
  sheet: CyberpunkSheet,
  id: string,
  side: CpSide,
): CyberpunkSheet => ({
  ...sheet,
  cyberware: sheet.cyberware.map((piece) => (piece.id === id ? { ...piece, side } : piece)),
});

/** Lado ainda livre para uma peça de membro (direito primeiro). */
export function freeSide(sheet: CyberpunkSheet, key: string): CpCyberware['side'] {
  const taken = sheet.cyberware
    .filter((piece) => piece.key === key)
    .map((piece) => pieceSide(sheet, piece));
  return !taken.includes('direito') ? 'direito' : !taken.includes('esquerdo') ? 'esquerdo' : '';
}

/** Limite de ocupação da base; as que não têm espaços contados (soquetes) aceitam a peça. */
const roomIn = (sheet: Pick<CyberpunkSheet, 'cyberware'>, host: CpCyberware, uses: number) =>
  slotsOf(sheet, host) || uses;

/**
 * Opções compradas antes da base ficam soltas (sem `host`). Ao instalar a base, elas são ligadas
 * à primeira peça compatível com espaço livre.
 */
export function relinkOrphanCyberware(sheet: CyberpunkSheet): CyberpunkSheet {
  let pieces = sheet.cyberware;
  for (const orphan of sheet.cyberware) {
    if (!orphan.base || orphan.host) continue;
    const used = (id: string) =>
      pieces.filter((piece) => piece.host === id).reduce((total, piece) => total + piece.uses, 0);
    const taken = pieces.filter((piece) => piece.key === orphan.key).map((piece) => piece.host);
    const host = pieces.find(
      (piece) =>
        piece.id !== orphan.id &&
        isHostFor(piece, orphan.base) &&
        used(piece.id) + orphan.uses <= roomIn(sheet, piece, orphan.uses) &&
        !(orphan.side && piece.side && orphan.side !== piece.side) &&
        !(orphan.paired && taken.includes(piece.id)),
    );
    if (host)
      pieces = pieces.map((piece) =>
        piece.id === orphan.id ? { ...piece, host: host.id } : piece,
      );
  }
  return pieces === sheet.cyberware ? sheet : { ...sheet, cyberware: pieces };
}

/** Base que a peça ocupa ao ser instalada (garras no cyberbraço também gastam um espaço dele). */
export const hostBase = (item: CpBook['cyberware'][number]): string =>
  cyberwareBase(item) ||
  (isMeatLimbPiece({ key: item.key, ...item.data })
    ? cyberwareLimb({ key: item.key, base: '', group: item.data.group })
    : '');

/**
 * Cria a peça de um item do livro, já encaixada numa base com slots livres. Com `side`, a base tem
 * de ser a daquele lado; sem ele, vai na primeira que couber e guarda o lado dela.
 */
export function installCyberware(
  sheet: CyberpunkSheet,
  item: CpBook['cyberware'][number],
  humanityLost: number,
  options: {
    skill?: string;
    side?: CpCyberware['side'];
    limb?: CpLimb;
    /** `id` da peça escolhida ao comprar por um espaço dela. */
    host?: string;
    grade?: CpCyberware['grade'];
    book?: CpBook;
    /** Quem compra não vê o número: guarda o dado, e o banco rola. */
    dice?: string;
  } = {},
): CyberpunkSheet {
  const medical = options.grade === 'medica';
  // A peça comum entra no lugar da prótese médica daquele lado (e vice-versa não acontece).
  if (!medical && isSidedCyberware(item.key)) {
    const side = options.side || freeSide(sheet, item.key);
    const old = sheet.cyberware.find(
      (piece) => isMedical(piece) && piece.key === item.key && (!piece.side || piece.side === side),
    );
    if (old) sheet = removeCyberware(sheet, old.id);
  }
  const data = {
    ...item.data,
    base: cyberwareBase(item),
    ...(medical ? { gives: 0, uses: 0, weapon: undefined } : {}),
  };
  const used = (id: string) =>
    sheet.cyberware
      .filter((piece) => piece.host === id)
      .reduce((total, piece) => total + piece.uses, 0);
  const taken = sheet.cyberware
    .filter((piece) => piece.key === item.key)
    .map((piece) => piece.host);
  const base = hostBase(item);
  const limb = cyberwareLimb({ key: item.key, base: data.base, group: data.group });
  const wanted = limb ? options.side : undefined;
  const hosts = base
    ? sheet.cyberware.filter(
        (piece) =>
          isHostFor(piece, base) &&
          (!options.limb || piece.key === options.limb) &&
          used(piece.id) + data.uses <= roomIn(sheet, piece, data.uses) &&
          !(data.paired && taken.includes(piece.id)),
      )
    : [];
  // O lado só escolhe o membro quando a base é o membro (a Empunhadura vai no Link Neural).
  const sidedHost = isSidedCyberware(base) || base === 'limb';
  const host =
    hosts.find((piece) => piece.id === options.host) ??
    (wanted && sidedHost
      ? (hosts.find((piece) => piece.side === wanted) ??
        hosts.find((piece) => !piece.side) ??
        (data.paired ? hosts[0] : undefined))
      : hosts[0]);
  const side = !limb
    ? ''
    : data.paired && host?.side
      ? host.side
      : wanted || (sidedHost && host ? host.side : freeSide(sheet, item.key));
  let number = sheet.cyberware.length + 1;
  while (sheet.cyberware.some((piece) => piece.id === `c${number}`)) number += 1;
  const armor = /\bSP\s?(\d+)/.exec(data.group === 'external' ? data.text : '');
  const sp = armor ? Number(armor[1]) : 0;
  const weapon = medical ? undefined : (data.weapon ?? embeddedWeapon(item.key, options.book));
  const piece: CpCyberware = {
    id: `c${number}`,
    key: item.key,
    name: item.name,
    group: data.group,
    grade: medical ? 'medica' : 'comum',
    humanityLost: medical ? 0 : humanityLost,
    ...(options.dice && !medical ? { humanityDice: options.dice } : {}),
    gives: data.gives,
    uses: data.uses,
    base: data.base,
    paired: data.paired,
    flesh: data.flesh,
    host: host?.id ?? '',
    skill: options.skill ?? '',
    sp,
    maxSp: sp,
    // Disparo único já vem com a carga; o resto começa desligado ou escondido.
    active: SINGLE_SHOT.includes(item.key),
    side,
    ...(weapon ? { weapon } : {}),
    text: medical ? CP_MEDICAL_HELP : data.text.slice(0, 2000),
  };
  const next = withPopupShield(
    { ...sheet, cyberware: [...sheet.cyberware, piece] },
    piece,
    options.book,
  );
  // O implante também baixa a máxima: a atual nunca fica acima dela.
  const current = Math.min(sheet.humanity.current - piece.humanityLost, humanityMax(next));
  return relinkOrphanCyberware({ ...next, humanity: { ...sheet.humanity, current } });
}

/** Remove a peça (e as instaladas nela). A Humanidade perdida só volta com terapia (p. 230). */
export function removeCyberware(sheet: CyberpunkSheet, id: string): CyberpunkSheet {
  const gone = new Set(
    sheet.cyberware.filter((piece) => piece.id === id || piece.host === id).map((p) => p.id),
  );
  const shield = sheet.cyberware.some((piece) => gone.has(piece.id) && piece.key === POPUP_SHIELD);
  return {
    ...sheet,
    cyberware: sheet.cyberware.filter((piece) => !gone.has(piece.id)),
    // A arma que estava dentro do braço volta para a mão; o escudo embutido sai com o braço.
    weapons: sheet.weapons.map((weapon) =>
      gone.has(weapon.host) ? { ...weapon, host: '' } : weapon,
    ),
    armor:
      shield && sheet.armor.shield?.name === POPUP_SHIELD_NAME
        ? { ...sheet.armor, shield: null }
        : sheet.armor,
  };
}

// --- Armas e escudo embutidos (p. 114-117) --------------------------------------------------------------

const SINGLE_SHOT: readonly string[] = ['dartgun', 'lancador-de-granadas-embutido'];
export const isSingleShot = (key: string): boolean => SINGLE_SHOT.includes(key);
/** Implante de disparo único e a arma do livro que ele é. */
const EMBEDDED_WEAPONS: Readonly<Record<string, string>> = {
  dartgun: 'weapon-pistola-de-dardos',
  'lancador-de-granadas-embutido': 'weapon-lancador-de-granadas',
};
/** A arma do livro com um tiro só no carregador; `undefined` sem o livro. */
export function embeddedWeapon(key: string, book?: CpBook): CpWeaponData | undefined {
  const weapon = book?.gear.find((item) => item.key === EMBEDDED_WEAPONS[key])?.data.weapon;
  return weapon ? { ...weapon, magazine: 1, magazines: [], hands: 1, conceal: true } : undefined;
}
const POPUP_SHIELD = 'escudo-embutido';
export const POPUP_SHIELD_NAME = 'Escudo Embutido';
/** O escudo do braço é um Escudo Balístico: entra na ficha com os PV dele, se não houver outro. */
function withPopupShield(sheet: CyberpunkSheet, piece: CpCyberware, book?: CpBook): CyberpunkSheet {
  const hp = book?.gear.find((item) => item.key === 'armor-escudo-balistico')?.data.armor?.hp ?? 0;
  if (piece.key !== POPUP_SHIELD || !hp || sheet.armor.shield) return sheet;
  return {
    ...sheet,
    armor: { ...sheet.armor, shield: { name: POPUP_SHIELD_NAME, hp, maxHp: hp } },
  };
}

/** Peças que guardam uma arma do próprio personagem e o tipo de arma que aceitam. */
const WEAPON_BAYS: Readonly<Record<string, 'ranged' | 'melee'>> = {
  'arma-a-distancia-embutida': 'ranged',
  'arma-branca-embutida': 'melee',
};
export const isWeaponBay = (key: string): boolean => key in WEAPON_BAYS;
/** Armas da ficha que cabem na peça: de fogo de uma mão, ou brancas (menos a de punho, a Briga). */
export function weaponsForBay(
  sheet: CyberpunkSheet,
  piece: Pick<CpCyberware, 'id' | 'key'>,
): { index: number; weapon: CpWeapon }[] {
  const mode = WEAPON_BAYS[piece.key];
  return sheet.weapons
    .map((weapon, index) => ({ index, weapon }))
    .filter(
      ({ weapon }) =>
        weapon.mode === mode &&
        (mode === 'melee' || weapon.hands === 1) &&
        (!weapon.host || weapon.host === piece.id),
    );
}
/** Põe a arma escolhida dentro da peça (`null` tira). Cada peça guarda uma. */
export const setBayWeapon = (
  sheet: CyberpunkSheet,
  id: string,
  index: number | null,
): CyberpunkSheet => ({
  ...sheet,
  weapons: sheet.weapons.map((weapon, position) =>
    position === index
      ? { ...weapon, host: id }
      : weapon.host === id
        ? { ...weapon, host: '' }
        : weapon,
  ),
});

// --- Ferimentos (p. 186-189) --------------------------------------------------------------------

export const CP_WOUND_STATES = ['ileso', 'leve', 'grave', 'mortal'] as const;
export type CpWoundState = (typeof CP_WOUND_STATES)[number];
export const cpWoundLabels: Record<
  CpWoundState,
  { name: string; effect: string; dv: number | null }
> = {
  ileso: { name: 'Sem ferimentos', effect: '', dv: null },
  leve: { name: 'Levemente ferido', effect: 'Sem penalidade.', dv: 10 },
  grave: { name: 'Gravemente ferido', effect: '−2 em todas as Ações.', dv: 13 },
  mortal: {
    name: 'Mortalmente ferido',
    effect: '−4 em todas as Ações, −6 no MOVE e Teste de Morte no início do turno.',
    dv: 15,
  },
};
export const seriousThreshold = (maxHp: number): number => Math.ceil(maxHp / 2);
export function woundState(hp: number, maxHp: number): CpWoundState {
  if (hp < 1) return 'mortal';
  if (hp < seriousThreshold(maxHp)) return 'grave';
  return hp < maxHp ? 'leve' : 'ileso';
}

// --- Valores derivados --------------------------------------------------------------------------

export interface CpDerived {
  stats: Record<CpStat, number>;
  maxHp: number;
  seriousThreshold: number;
  deathSave: number;
  deathPenaltyBase: number;
  humanityMax: number;
  humanity: number;
  cyberpsycho: boolean;
  armorPenalty: number;
  sp: { body: number; head: number };
  moveMeters: number;
  initiative: number;
  netActions: number;
  /** Penalidade fixa das lesões críticas em todas as ações. */
  injuryPenalty: number;
}

/** A maior SP usada vale; armaduras não se somam (p. 96 e 184). */
export function armorSp(sheet: CyberpunkSheet, location: 'body' | 'head'): number {
  return Math.max(sheet.armor[location]?.sp ?? 0, implantSp(sheet));
}
const implantSp = (sheet: CyberpunkSheet) =>
  Math.max(0, ...sheet.cyberware.map((piece) => piece.sp));

/** "O Death Save Base é aumentado em 1" no texto da lesão importada. */
const deathSaveIncrease = (text: string) =>
  Number(/Death Save Base é aumentado em (\d+)/i.exec(text)?.[1] ?? 0);
/** "-2 para todas as Ações." (as que dizem "envolvendo…" não valem para tudo). */
const actionPenalty = (text: string) =>
  Number(/-(\d+) par[^ ]* todas as Ações\s*(?:\.|$)/i.exec(text)?.[1] ?? 0);

/** "-2 para ataques corpo a corpo", "-2 para Ataques a Distância": valem só no ataque daquele tipo. */
export function injuryAttackPenalty(sheet: CyberpunkSheet, mode: 'ranged' | 'melee'): CpPart[] {
  const wanted =
    mode === 'melee' ? /-(\d+) para ataques corpo a corpo/i : /-(\d+) para ataques a dist/i;
  return sheet.injuries
    .filter((injury) => !injury.quickFixed)
    .flatMap((injury) => {
      const found = wanted.exec(injury.text);
      return found ? [{ label: injury.name, value: -Number(found[1]) }] : [];
    });
}

/** Uma parcela com nome, para a conta aberta na tela. */
export interface CpPart {
  label: string;
  value: number;
}

export function computeCyberpunkDerived(sheet: CyberpunkSheet): CpDerived {
  const body = bodyWithChrome(sheet);
  const armorPenalty = Math.max(sheet.armor.body?.penalty ?? 0, sheet.armor.head?.penalty ?? 0);
  const stats = Object.fromEntries(CP_STATS.map((key) => [key, sheet.stats[key]])) as Record<
    CpStat,
    number
  >;
  stats.body = body;
  stats.emp = Math.min(sheet.stats.emp, currentEmp(sheet.humanity.current));
  for (const key of ['ref', 'dex', 'move'] as const)
    stats[key] = Math.max(0, stats[key] - armorPenalty);
  const maxHp = 10 + 5 * Math.ceil((body + stats.will) / 2);
  const open = sheet.injuries.filter((injury) => !injury.quickFixed);
  return {
    stats,
    maxHp,
    seriousThreshold: seriousThreshold(maxHp),
    deathSave: body,
    deathPenaltyBase: sheet.injuries.reduce(
      (total, injury) => total + deathSaveIncrease(injury.text),
      0,
    ),
    humanityMax: humanityMax(sheet),
    humanity: sheet.humanity.current,
    cyberpsycho: isCyberpsycho(sheet.humanity.current),
    armorPenalty,
    sp: { body: armorSp(sheet, 'body'), head: armorSp(sheet, 'head') },
    moveMeters: stats.move * 2,
    initiative: cyberpunkInitiative(sheet, stats.ref),
    netActions: netActions(roleRank(sheet, 'netrunner')),
    injuryPenalty: open.reduce((total, injury) => total + actionPenalty(injury.text), 0),
  };
}

/** REF + Reação de iniciativa + Speedware (Kerenzikov +2; Sandevistan +3 quando ligado). */
export function cyberpunkInitiative(sheet: CyberpunkSheet, ref?: number): number {
  const armorPenalty = Math.max(sheet.armor.body?.penalty ?? 0, sheet.armor.head?.penalty ?? 0);
  const base = ref ?? Math.max(0, sheet.stats.ref - armorPenalty);
  const speedware = has(sheet, 'kerenzikov')
    ? 2
    : sheet.cyberware.some((piece) => piece.key === 'sandevistan' && piece.active)
      ? 3
      : 0;
  return base + soloEffect(sheet, 'initiative') + speedware;
}

/**
 * De onde vem cada penalidade das ações, com nome: o estado de ferimento e cada lesão. O Editor de
 * Dor ignora só "gravemente ferido".
 */
export function penaltyParts(sheet: CyberpunkSheet, hp: number, maxHp: number): CpPart[] {
  const state = woundState(hp, maxHp);
  const wound = state === 'mortal' ? 4 : state === 'grave' && !has(sheet, 'editor-de-dor') ? 2 : 0;
  return [
    ...(wound ? [{ label: cpWoundLabels[state].name, value: -wound }] : []),
    ...sheet.injuries
      .filter((injury) => !injury.quickFixed && actionPenalty(injury.text))
      .map((injury) => ({ label: injury.name, value: -actionPenalty(injury.text) })),
  ];
}
/** Penalidade total das ações agora (número positivo, para subtrair). */
export const actionPenaltyFor = (sheet: CyberpunkSheet, hp: number, maxHp: number): number =>
  penaltyParts(sheet, hp, maxHp).reduce((total, part) => total - part.value, 0);

/** MOVE que o ferimento mortal tira (p. 187). */
const MORTAL_MOVE = 6;
/** Patins Embutidos na Ação de Corrida (p. 117). */
const SKATE_METERS = 6;
const movePenalty = (text: string) => Number(/-(\d+) no MOVE/i.exec(text)?.[1] ?? 0);
export interface CpMove {
  move: number;
  /** Metros da Ação de Movimento (MOVE × 2). */
  meters: number;
  /** O MOVE da ficha e cada redução, para mostrar a conta. */
  parts: CpPart[];
  reduced: boolean;
  /** Metros da Ação de Corrida (outro tanto, e +6 com os patins à mostra). */
  runMeters: number;
}
/**
 * Movimento de agora: o MOVE da ficha (já com a armadura) menos as lesões e o ferimento mortal. As
 * reduções nunca levam abaixo de 1.
 */
export function moveNow(sheet: CyberpunkSheet, hp: number, maxHp: number): CpMove {
  const base = computeCyberpunkDerived(sheet).stats.move;
  const parts: CpPart[] = [
    { label: cpStatLabels.move.name, value: base },
    ...sheet.injuries
      .filter((injury) => !injury.quickFixed && movePenalty(injury.text))
      .map((injury) => ({ label: injury.name, value: -movePenalty(injury.text) })),
    ...(woundState(hp, maxHp) === 'mortal'
      ? [{ label: cpWoundLabels.mortal.name, value: -MORTAL_MOVE }]
      : []),
  ];
  const reduced = parts.length > 1;
  const sum = parts.reduce((total, part) => total + part.value, 0);
  const move = reduced ? Math.max(Math.min(1, base), sum) : base;
  const skates = sheet.cyberware.some((piece) => piece.key === 'patins-embutidos' && piece.active);
  return {
    move,
    meters: move * 2,
    parts,
    reduced,
    runMeters: move * 2 + (skates ? SKATE_METERS : 0),
  };
}

// --- Perícias e testes (p. 128-130) -------------------------------------------------------------

export interface CpSkillValue {
  key: string;
  label: string;
  stat: CpStat;
  level: number;
  total: number;
  bonuses: { source: string; value: number }[];
}

export function skillValue(sheet: CyberpunkSheet, key: string, specialty = ''): CpSkillValue {
  const definition = findCpSkill(key);
  const matching = sheet.skills.filter((item) => item.skill === key);
  const entry = specialty
    ? matching.find((item) => item.specialty === specialty)
    : matching.reduce<(typeof matching)[number] | undefined>(
        (best, item) => (!best || item.level > best.level ? item : best),
        undefined,
      );
  // Chip de Habilidade: nível 3, a menos que o seu já seja igual ou maior (p. 112).
  const chip = sheet.cyberware.some(
    (piece) => piece.key === 'chip-de-habilidade' && piece.skill === key,
  );
  const level = Math.max(entry?.level ?? 0, chip ? 3 : 0);
  const stat = definition?.stat ?? 'int';
  const bonuses = skillBonuses(sheet, key);
  return {
    key,
    label: `${definition?.label ?? key}${specialty ? ` (${specialty})` : ''}`,
    stat,
    level,
    total:
      computeCyberpunkDerived(sheet).stats[stat] +
      level +
      bonuses.reduce((total, bonus) => total + bonus.value, 0),
    bonuses,
  };
}

/** Todas as perícias da ficha: as do livro e uma linha por especialidade aprendida. */
export function listSkills(sheet: CyberpunkSheet): (CpSkillValue & { specialty: string })[] {
  return CP_SKILLS.flatMap((definition) => {
    const learned = sheet.skills.filter((item) => item.skill === definition.key);
    const rows = learned.length ? learned.map((item) => item.specialty) : [''];
    return [...new Set(rows)].map((specialty) => ({
      ...skillValue(sheet, definition.key, specialty),
      specialty,
    }));
  });
}

export interface CpD10Result {
  /** Valor do d10 já com o segundo dado, se houve crítico. */
  value: number;
  critical: 'sucesso' | 'falha' | null;
}
/** 10 natural soma outro d10 e 1 natural subtrai outro d10; nenhum dos dois repete (p. 129). */
export function resolveD10(first: number, second: number | null): CpD10Result {
  if (first === 10) return { value: 10 + (second ?? 0), critical: 'sucesso' };
  if (first === 1) return { value: 1 - (second ?? 0), critical: 'falha' };
  return { value: first, critical: null };
}
export const needsSecondD10 = (first: number): boolean => first === 10 || first === 1;
/** É preciso superar a DV (ou o defensor); empate não basta (p. 128). */
export const beats = (total: number, target: number): boolean => total > target;

// --- Combate (p. 168-188) -----------------------------------------------------------------------

/** DV do ataque à distância (p. 173). `null`: a arma não alcança. */
export function rangeDv(
  book: CpBook,
  weapon: Pick<CpWeaponData, 'range'>,
  meters: number,
  autofire = false,
): number | null {
  const table = book.tables.find((item) => item.key === (autofire ? 'autofire-dv' : 'range-dv'));
  const row = table?.data.rows.find((item) => item.key === weapon.range);
  const column = table?.data.columns.findIndex((limit) => meters <= limit) ?? -1;
  return column < 0 ? null : (row?.values[column] ?? null);
}

/** Bônus do ataque: STAT + perícia + qualidade + Ataque de precisão. */
export function attackBonus(
  sheet: CyberpunkSheet,
  weapon: Pick<CpWeapon, 'skill' | 'quality'>,
  options: { autofire?: boolean; aimed?: boolean; meters?: number | null } = {},
): number {
  return attackParts(sheet, weapon, options).reduce((total, part) => total + part.value, 0);
}
/** Alvo a partir desta distância conta com a Lente de Aumento no tiro mirado (p. 112). */
const TELESCOPIC_RANGE = 51;
/** Parcelas do ataque: STAT, perícia, bônus, qualidade, Solo e mira. */
export function attackParts(
  sheet: CyberpunkSheet,
  weapon: Pick<CpWeapon, 'skill' | 'quality'>,
  options: { autofire?: boolean; aimed?: boolean; meters?: number | null } = {},
): CpPart[] {
  const skill = skillValue(sheet, options.autofire ? 'autofire' : weapon.skill);
  const precision = soloEffect(sheet, 'precision');
  const far = (options.meters ?? 0) >= TELESCOPIC_RANGE;
  return [
    {
      label: cpStatLabels[skill.stat].name,
      value: computeCyberpunkDerived(sheet).stats[skill.stat],
    },
    { label: skill.label, value: skill.level },
    ...skill.bonuses.map((bonus) => ({ label: bonus.source, value: bonus.value })),
    ...(weapon.quality === 'excelente' ? [{ label: 'arma excelente', value: 1 }] : []),
    ...(precision ? [{ label: cpSoloLabels.precision.name, value: precision }] : []),
    ...(options.aimed ? [{ label: 'tiro mirado', value: -8 }] : []),
    ...(options.aimed && has(sheet, 'sensor-de-mira')
      ? [{ label: 'Sensor de Mira', value: 1 }]
      : []),
    ...(options.aimed && far && has(sheet, 'lente-de-aumento')
      ? [{ label: 'Lente de Aumento', value: 1 }]
      : []),
  ];
}

/** Dano de Briga pelo CORPO (p. 176); um Cyberbraço garante pelo menos 2d6. */
export function brawlingDamage(sheet: CyberpunkSheet): string {
  const body = computeCyberpunkDerived(sheet).stats.body;
  const dice = body <= 4 ? 1 : body <= 6 ? 2 : body <= 10 ? 3 : 4;
  // Prótese médica não conta como cyberware para o dano (p. 227).
  const arm = sheet.cyberware.some((piece) => piece.key === 'cyberbraco' && !isMedical(piece));
  return `${Math.max(dice, arm ? 2 : 1)}d6`;
}

/** Disparo Automático: 2d6 vezes a margem sobre a DV, até o multiplicador da arma (p. 173). */
export const autofireDamage = (roll: number, margin: number, limit: number): number =>
  roll * Math.max(0, Math.min(margin, limit));

/** Dois ou mais 6 nos dados de dano causam lesão crítica (p. 187). */
export const isCriticalInjury = (dice: readonly number[]): boolean =>
  dice.filter((value) => value === 6).length >= 2;
export const CRITICAL_INJURY_DAMAGE = 5;

export interface DamageInput {
  hp: number;
  damage: number;
  location: 'body' | 'head';
  /** Armas brancas e artes marciais ignoram metade da armadura (arredondada para cima). */
  halfArmor?: boolean;
  /** Fogo, veneno e outros danos que ignoram a armadura por completo. */
  ignoreArmor?: boolean;
  /** Munição antiblindagem reduz a SP em 2 em vez de 1. */
  ablation?: number;
  /** Lesão crítica: 5 de dano direto, sem armadura e sem dobrar na cabeça. */
  critical?: boolean;
  /** Já sofreu dano nesta rodada (a Deflexão do Solo só vale no primeiro). */
  deflected?: boolean;
}
export interface DamageResult {
  sheet: CyberpunkSheet;
  hp: number;
  /** Dano que passou para os Pontos de Vida, com o bônus da lesão crítica. */
  taken: number;
  armor: number;
  ablated: boolean;
  /** Já estava mortalmente ferido e levou dano: sofre uma lesão crítica automática (p. 187). */
  autoInjury: boolean;
}

/** Aplica um dano: armadura do local, dobro na cabeça, desgaste da SP e Pontos de Vida. */
export function applyDamage(sheet: CyberpunkSheet, input: DamageInput): DamageResult {
  const mortal = input.hp < 1;
  const full = input.ignoreArmor ? 0 : armorSp(sheet, input.location);
  const armor = input.halfArmor ? Math.ceil(full / 2) : full;
  let through = Math.max(0, input.damage - armor);
  const ablated = through > 0 && !input.ignoreArmor && full > 0;
  // Cabeça dobra; com Traumatismo Craniano, triplica (p. 188).
  if (input.location === 'head')
    through *= sheet.injuries.some(
      (injury) => !injury.quickFixed && /multiplica[^.]*por 3/i.test(injury.text),
    )
      ? 3
      : 2;
  if (!input.deflected) through = Math.max(0, through - soloEffect(sheet, 'deflection'));
  const autoInjury = mortal && through > 0 && !input.critical;
  const taken = through + (input.critical || autoInjury ? CRITICAL_INJURY_DAMAGE : 0);
  const hp = input.hp - taken;
  let next = sheet;
  if (ablated) {
    // Toda a armadura do local se desgasta junta, a vestida e a implantada (p. 184).
    const loss = input.ablation ?? 1;
    const worn = sheet.armor[input.location];
    next = {
      ...next,
      armor: worn
        ? { ...next.armor, [input.location]: { ...worn, sp: Math.max(0, worn.sp - loss) } }
        : next.armor,
      cyberware: next.cyberware.map((piece) =>
        piece.sp > 0 ? { ...piece, sp: Math.max(0, piece.sp - loss) } : piece,
      ),
    };
  }
  if (taken > 0) next = { ...next, stabilized: false };
  // Mortalmente ferido e atingido: a penalidade do Teste de Morte sobe 1 (p. 186).
  if (taken > 0 && mortal) next = { ...next, deathPenalty: next.deathPenalty + 1 };
  return { sheet: next, hp, taken, armor, ablated, autoInjury };
}

/** Cura: de volta a 1 PV ou mais, a penalidade de morte zera (fica só a das lesões). */
export function applyHealing(
  sheet: CyberpunkSheet,
  hp: number,
  amountHealed: number,
  maxHp: number,
): { sheet: CyberpunkSheet; hp: number } {
  const next = Math.min(maxHp, hp + Math.max(0, amountHealed));
  return { hp: next, sheet: next >= 1 ? { ...sheet, deathPenalty: 0 } : sheet };
}

/**
 * Dano ou cura lançados direto nos PV (atalho do mestre): o que muda na ficha. Atingir quem já
 * está mortalmente ferido sobe 1 no Teste de Morte e pede uma Lesão Crítica (p. 186); voltar a
 * 1 PV zera a penalidade. `null` quando a ficha fica igual.
 */
export function quickHpChange(
  sheet: CyberpunkSheet,
  hpBefore: number,
  operation: 'damage' | 'heal',
  amount: number,
): { sheet: CyberpunkSheet; injuryDue: boolean } | null {
  if (amount <= 0) return null;
  if (operation === 'damage') {
    if (hpBefore >= 1)
      return sheet.stabilized ? { sheet: { ...sheet, stabilized: false }, injuryDue: false } : null;
    return {
      sheet: { ...sheet, stabilized: false, deathPenalty: sheet.deathPenalty + 1 },
      injuryDue: true,
    };
  }
  return hpBefore + amount >= 1 && sheet.deathPenalty > 0
    ? { sheet: { ...sheet, deathPenalty: 0 }, injuryDue: false }
    : null;
}

/** Um dia de descanso depois de estabilizado recupera o CORPO em PV e 1 SP das blindagens. */
export function restDay(sheet: CyberpunkSheet, hp: number): { sheet: CyberpunkSheet; hp: number } {
  const derived = computeCyberpunkDerived(sheet);
  const healing = derived.stats.body * (has(sheet, 'anticorpos-reforcados') ? 2 : 1);
  const healed = applyHealing(sheet, hp, healing, derived.maxHp);
  return {
    hp: healed.hp,
    sheet: {
      ...healed.sheet,
      injuries: healed.sheet.injuries.map((injury) => ({ ...injury, quickFixed: false })),
      cyberware: healed.sheet.cyberware.map((piece) =>
        piece.sp < piece.maxSp ? { ...piece, sp: piece.sp + 1 } : piece,
      ),
    },
  };
}

/** Teste de Morte: 1d10 + penalidades abaixo do CORPO; 10 natural sempre falha (p. 188). */
export function deathSave(
  sheet: CyberpunkSheet,
  die: number,
): { sheet: CyberpunkSheet; total: number; target: number; success: boolean } {
  const derived = computeCyberpunkDerived(sheet);
  const total = die + sheet.deathPenalty + derived.deathPenaltyBase;
  const success = die !== 10 && total < derived.deathSave;
  return {
    sheet: { ...sheet, deathPenalty: sheet.deathPenalty + 1 },
    total,
    target: derived.deathSave,
    success,
  };
}

// --- Evolução (p. 411) --------------------------------------------------------------------------

/** Custo em PM para subir uma perícia até `level` (o nível anterior precisa existir). */
export const skillUpgradeCost = (key: string, level: number): number =>
  level * 20 * (findCpSkill(key)?.double ? 2 : 1);
export const roleUpgradeCost = (rank: number): number => rank * 60;

/** Sobe a perícia em 1 nível com os PM guardados; `null` se não der. */
export function improveSkill(
  sheet: CyberpunkSheet,
  key: string,
  specialty = '',
): CyberpunkSheet | null {
  const index = sheet.skills.findIndex(
    (item) => item.skill === key && item.specialty === specialty,
  );
  const level = (index < 0 ? 0 : sheet.skills[index]!.level) + 1;
  const cost = skillUpgradeCost(key, level);
  const definition = findCpSkill(key);
  if (
    !definition ||
    (definition.specialty && !specialty.trim()) ||
    level > 10 ||
    sheet.improvementPoints === undefined ||
    cost > sheet.improvementPoints
  )
    return null;
  const entry = { skill: key, level, specialty };
  return {
    ...sheet,
    improvementPoints: sheet.improvementPoints - cost,
    skills:
      index < 0
        ? [...sheet.skills, entry]
        : sheet.skills.map((item, position) => (position === index ? entry : item)),
  };
}

/** O último papel adquirido precisa chegar ao posto 4 antes de abrir outro. */
export function roleUpgradeIssues(sheet: CyberpunkSheet, role: CpRole): string[] {
  const current = roleRank(sheet, role);
  if (current >= 10) return ['Posto máximo.'];
  const missing: string[] = [];
  const last = sheet.roles.at(-1);
  if (!current && (!last || last.rank < 4)) {
    missing.push(
      last
        ? `Exige posto 4 em ${cpRoleLabels[last.role].name} (atual ${last.rank}).`
        : 'Escolha o papel inicial.',
    );
  }
  if (sheet.improvementPoints === undefined) return [...missing, 'Consulte o saldo de PM.'];
  const deficit = roleUpgradeCost(current + 1) - sheet.improvementPoints;
  if (deficit > 0) missing.push(`Faltam ${deficit} PM.`);
  return missing;
}

export function improveRole(sheet: CyberpunkSheet, role: CpRole): CyberpunkSheet | null {
  if (sheet.improvementPoints === undefined || roleUpgradeIssues(sheet, role).length) return null;
  const current = roleRank(sheet, role);
  const rank = current + 1;
  return {
    ...sheet,
    improvementPoints: sheet.improvementPoints - roleUpgradeCost(rank),
    roles: current
      ? sheet.roles.map((item) => (item.role === role ? { role, rank } : item))
      : [...sheet.roles, { role, rank }],
  };
}

// --- Itens --------------------------------------------------------------------------------------

export function weaponFromBook(
  item: { key: string; name: string; data: { weapon?: CpWeaponData; text?: string } },
  quality: CpWeapon['quality'] = 'padrao',
): CpWeapon | null {
  if (!item.data.weapon) return null;
  return {
    ...item.data.weapon,
    name: item.name,
    key: item.key,
    quality,
    loaded: item.data.weapon.magazine,
    host: '',
    notes: '',
  };
}

/** Preço conforme a qualidade (p. 342); outros preços seguem a faixa logo abaixo ou acima. */
export function qualityCost(cost: number, quality: CpWeapon['quality']): number {
  if (quality === 'padrao') return cost;
  const steps = [10, 20, 50, 100, 500, 1000, 5000, 10000];
  const index = steps.indexOf(cost);
  if (index < 0) return cost;
  return steps[Math.min(steps.length - 1, Math.max(0, index + (quality === 'ruim' ? -1 : 1)))]!;
}

/** Munição para os ataques: 10 no automático e na supressão, 1 por tiro nos demais. */
export function spendAmmo(weapon: CpWeapon, shots: number): { weapon: CpWeapon; enough: boolean } {
  if (!weapon.magazine) return { weapon, enough: true };
  if (weapon.loaded < shots) return { weapon, enough: false };
  return { weapon: { ...weapon, loaded: weapon.loaded - shots }, enough: true };
}

export const roleSummary = (sheet: CyberpunkSheet): string =>
  sheet.roles.map((item) => `${cpRoleLabels[item.role].name} ${item.rank}`).join(' / ');
