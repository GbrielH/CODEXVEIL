/**
 * Fluxo de jogo da ficha, igual no site e no app: quem chama entrega só a função que rola os
 * dados (no servidor, com o mural da mesa, ou localmente). Nada aqui grava nem desenha tela.
 */
import type { CpBook } from './books/pack';
import { activeSituations, isMedical } from './effects';
import { acquireItem, lineCost, type CpCartLine } from './creation';
import {
  attackParts,
  autofireDamage,
  beats,
  brawlingDamage,
  cpWoundLabels,
  embeddedWeapon,
  humanityLossFromRoll,
  humanityMax,
  injuryAttackPenalty,
  isCriticalInjury,
  isSingleShot,
  needsSecondD10,
  penaltyParts,
  qualityCost,
  rangeDv,
  resolveD10,
  roleRank,
  skillValue,
  spendAmmo,
  woundState,
  type CpD10Result,
  type CpPart,
} from './rules';
import { CP_MAX_VEHICLES, type CpWeapon, type CyberpunkSheet } from './sheet';
import { cpStatLabels, type CpStat } from './data';

/** Rola a expressão e devolve os valores dos dados; `null` se a rolagem não aconteceu. */
export type CpRoller = (expression: string, label: string) => Promise<readonly number[] | null>;

export const signed = (value: number): string => (value < 0 ? `−${-value}` : `+${value}`);
const d10 = (bonus: number) => `1d10${bonus ? (bonus > 0 ? `+${bonus}` : `-${-bonus}`) : ''}`;

export interface CpCheck {
  label: string;
  /** O d10 e, no crítico, o segundo d10. */
  dice: number[];
  bonus: number;
  critical: CpD10Result['critical'];
  total: number;
  target: number | null;
  /** `null` sem DV. */
  success: boolean | null;
}

/** Uma parcela da conta aberta de um teste (STAT, perícia, Sorte, modificador…). */
export type CpRollPart = CpPart;

/** Parcelas de uma perícia: o STAT (pelo nome em português), o nível e cada bônus. */
export function skillRollParts(skill: {
  stat: CpStat;
  label: string;
  level: number;
  total: number;
  bonuses: readonly { source: string; value: number }[];
}): CpRollPart[] {
  const bonus = skill.bonuses.reduce((sum, item) => sum + item.value, 0);
  return [
    { label: cpStatLabels[skill.stat].name, value: skill.total - skill.level - bonus },
    { label: skill.label, value: skill.level },
    ...skill.bonuses.map((item) => ({ label: item.source, value: item.value })),
  ];
}

/**
 * A conta inteira de um teste, para o iniciante ver de onde veio o número:
 * "Reflexos 7 + Armas Longas 6 + Sorte 2 + 1d10 (8) = 23". No crítico, o segundo d10 aparece
 * somado (10 + 4) ou subtraído (1 − 3).
 */
export function describeCheck(
  check: Pick<CpCheck, 'dice' | 'critical' | 'total'>,
  parts: readonly CpRollPart[],
): string {
  const terms = parts
    .filter((part, index) => index === 0 || part.value !== 0)
    .map((part, index) =>
      index === 0
        ? `${part.label} ${part.value}`
        : `${part.value < 0 ? '−' : '+'} ${part.label} ${Math.abs(part.value)}`,
    );
  const die = check.dice.join(check.critical === 'falha' ? ' − ' : ' + ');
  return `${terms.join(' ')} + 1d10 (${die}) = ${check.total}`;
}

/** STAT + perícia + 1d10 contra a DV, com o segundo dado no 10 e no 1 naturais (p. 128-130). */
export async function rollCheck(
  roll: CpRoller,
  input: { label: string; bonus: number; target?: number | null; ignoreFumble?: boolean },
): Promise<CpCheck | null> {
  const first = (await roll(d10(input.bonus), input.label))?.[0];
  if (first === undefined) return null;
  let second: number | null = null;
  if (needsSecondD10(first) && !(first === 1 && input.ignoreFumble)) {
    const label = `${input.label}: ${first === 10 ? 'crítico, some' : 'falha crítica, subtraia'}`;
    second = (await roll('1d10', label))?.[0] ?? null;
  }
  const result = resolveD10(first, second);
  const total = result.value + input.bonus;
  const target = input.target ?? null;
  return {
    label: input.label,
    dice: second === null ? [first] : [first, second],
    bonus: input.bonus,
    critical: result.critical === 'falha' && input.ignoreFumble ? null : result.critical,
    total,
    target,
    success: target === null ? null : beats(total, target),
  };
}

/** Ajustes do próximo teste marcados na tela. */
export interface CpSituationInput {
  modifier: number;
  luck: number;
  /** Compatibilidade com telas antigas. As penalidades vêm sempre da ficha. */
  penalty?: boolean;
  /** Ação usada para estabilizar neste turno. */
  stabilizationSpent?: boolean;
  /** Situações marcadas (`situationalModifiers`): "ouvindo", "cantando"… */
  active: readonly string[];
}
/** Parcelas que entram em qualquer teste além do STAT e da perícia, cada uma com nome. */
export function situationParts(
  sheet: CyberpunkSheet,
  hp: number,
  maxHp: number,
  input: CpSituationInput,
  skill = '',
): CpRollPart[] {
  return [
    ...activeSituations(sheet, input.active, skill).map((item) => ({
      label: `${item.source} (${item.label.toLowerCase()})`,
      value: item.value,
    })),
    ...(input.luck ? [{ label: 'Sorte', value: input.luck }] : []),
    ...(input.modifier ? [{ label: 'Modificador', value: input.modifier }] : []),
    ...penaltyParts(sheet, hp, maxHp),
  ];
}
export const partsTotal = (parts: readonly CpRollPart[]): number =>
  parts.reduce((total, part) => total + part.value, 0);

// --- Estabilização (p. 222) ------------------------------------------------------------------------

export const CP_STABILIZATION_SKILLS = [
  { key: 'first-aid', label: 'Primeiros Socorros' },
  { key: 'paramedic', label: 'Paramédico' },
] as const;

export type CpStabilizationSkill = (typeof CP_STABILIZATION_SKILLS)[number]['key'];

export interface CpStabilizationResult {
  check: CpCheck;
  parts: CpRollPart[];
  actionSpent: true;
  heal: number;
}

export async function rollStabilization(
  roll: CpRoller,
  sheet: CyberpunkSheet,
  hp: number,
  maxHp: number,
  skill: CpStabilizationSkill,
  situation: CpSituationInput,
): Promise<CpStabilizationResult | null> {
  const state = woundState(hp, maxHp);
  const target = cpWoundLabels[state].dv;
  if (target === null || sheet.stabilized || situation.stabilizationSpent) return null;
  const value = skillValue(sheet, skill);
  const parts = [...skillRollParts(value), ...situationParts(sheet, hp, maxHp, situation, skill)];
  const check = await rollCheck(roll, {
    label: `Estabilizar com ${value.label} (1 Ação)`,
    bonus: partsTotal(parts),
    target,
  });
  if (!check) return null;
  return {
    check,
    parts,
    actionSpent: true,
    heal: check.success && state === 'mortal' ? 1 - hp : 0,
  };
}

export const stabilizedSheet = (sheet: CyberpunkSheet): CyberpunkSheet => ({
  ...sheet,
  stabilized: true,
  deathPenalty: 0,
});

// --- Ataques --------------------------------------------------------------------------------------

export interface CpAttackOption {
  id: string;
  weapon: CpWeapon;
  /** Posição em `sheet.weapons`; `null` para armas implantadas e ataques sem arma. */
  index: number | null;
  source: 'arma' | 'cyberware' | 'desarmado';
  /** Armas brancas e Artes Marciais ignoram metade da armadura; Briga, não (p. 176-178). */
  halfArmor: boolean;
}

const unarmed = (name: string, skill: 'brawling' | 'martial-arts', damage: string): CpWeapon => ({
  mode: 'melee',
  skill,
  damage,
  magazine: 0,
  magazines: [],
  ammo: '',
  rof: 2,
  hands: 1,
  conceal: false,
  autofire: 0,
  suppressive: false,
  range: '',
  name,
  key: '',
  quality: 'padrao',
  loaded: 0,
  host: '',
  notes: '',
});

/** A arma vazia continua selecionável para recarga. */
export function attackOptionLabel({ weapon }: CpAttackOption): string {
  const ammo = weapon.magazine
    ? weapon.loaded
      ? ` · ${weapon.loaded}/${weapon.magazine}`
      : ' · sem munição'
    : '';
  return `${weapon.name} (${weapon.damage})${ammo}`;
}

/** Todas as armas da ficha, implantes e ataques desarmados. */
export function attackOptions(sheet: CyberpunkSheet, book?: CpBook): CpAttackOption[] {
  const half = (weapon: CpWeapon) => weapon.mode === 'melee' && weapon.skill !== 'brawling';
  const damage = brawlingDamage(sheet);
  const martial = sheet.skills.some((item) => item.skill === 'martial-arts' && item.level > 0);
  return [
    ...sheet.weapons.map((weapon, index) => ({
      id: `w${index}`,
      weapon,
      index,
      source: 'arma' as const,
      halfArmor: half(weapon),
    })),
    ...sheet.cyberware.flatMap((piece) => {
      const data = isMedical(piece) ? undefined : (piece.weapon ?? embeddedWeapon(piece.key, book));
      if (!data) return [];
      const weapon: CpWeapon = {
        ...data,
        name: piece.name,
        key: piece.key,
        // As presas do Vampiros já são de qualidade excelente (p. 114).
        quality: piece.key === 'vampiros' ? 'excelente' : 'padrao',
        // Disparo único: `active` é a carga (gasta no tiro, volta ao recarregar).
        loaded: isSingleShot(piece.key) ? (piece.active ? 1 : 0) : data.magazine,
        host: '',
        notes: '',
      };
      return [
        {
          id: piece.id,
          weapon,
          index: null,
          source: 'cyberware' as const,
          halfArmor: half(weapon),
        },
      ];
    }),
    ...(martial
      ? [
          {
            id: 'marciais',
            weapon: unarmed('Artes Marciais', 'martial-arts', damage),
            index: null,
            source: 'desarmado' as const,
            halfArmor: true,
          },
        ]
      : []),
    {
      id: 'briga',
      weapon: unarmed('Briga', 'brawling', damage),
      index: null,
      source: 'desarmado' as const,
      halfArmor: false,
    },
  ];
}

export const CP_ATTACK_MODES = ['normal', 'mirado', 'automatico', 'supressivo'] as const;
export type CpAttackMode = (typeof CP_ATTACK_MODES)[number];
export const cpAttackModeLabels: Record<CpAttackMode, { name: string; hint: string }> = {
  normal: { name: 'Normal', hint: 'Um ataque; a CDT da arma diz quantos cabem na Ação.' },
  mirado: {
    name: 'Mirado',
    hint: 'Ação inteira, −8: mire na cabeça, na perna ou no que o alvo segura.',
  },
  automatico: {
    name: 'Automático',
    hint: 'Ação inteira, 10 balas: 2d6 vezes a margem do acerto, até o limite da arma.',
  },
  supressivo: {
    name: 'Supressivo',
    hint: '10 balas: quem está a até 25 m testa VON + Concentração contra o seu total.',
  },
};
export function attackModes(weapon: CpWeapon): CpAttackMode[] {
  if (weapon.mode === 'melee') return ['normal', 'mirado'];
  return [
    'normal',
    'mirado',
    ...(weapon.autofire > 0 ? (['automatico'] as const) : []),
    ...(weapon.suppressive ? (['supressivo'] as const) : []),
  ];
}

export interface CpAttackInput {
  mode: CpAttackMode;
  /** Distância do alvo em metros (armas à distância). */
  meters?: number | null;
  /** Total do defensor (corpo a corpo, ou à distância contra quem desvia com REF 8+). */
  defense?: number | null;
  /** Pontos de Sorte gastos, cobertura, situação… */
  modifier?: number;
  /** PV atuais para calcular os ferimentos diretamente da ficha. */
  health?: { hp: number; maxHp: number };
  /** Compatibilidade com chamadas que já entregam as parcelas calculadas. */
  penalties?: readonly CpRollPart[];
  stabilizationSpent?: boolean;
}
export interface CpAttackPlan {
  label: string;
  bonus: number;
  /** A conta aberta do bônus: STAT, perícia, qualidade, mira, ferimento, lesões e modificador. */
  parts: CpRollPart[];
  target: number | null;
  shots: number;
  /** Motivo para não atacar (sem munição ou fora de alcance). */
  blocked: string | null;
}

export function planAttack(
  sheet: CyberpunkSheet,
  book: CpBook,
  option: CpAttackOption,
  input: CpAttackInput,
): CpAttackPlan {
  const { weapon } = option;
  const auto = input.mode === 'automatico' || input.mode === 'supressivo';
  const shots = weapon.mode === 'ranged' && weapon.magazine ? (auto ? 10 : 1) : 0;
  const parts: CpRollPart[] = [
    ...attackParts(sheet, weapon, {
      autofire: auto,
      aimed: input.mode === 'mirado',
      meters: weapon.mode === 'ranged' ? (input.meters ?? null) : null,
    }),
    ...injuryAttackPenalty(sheet, weapon.mode),
    ...(input.health
      ? penaltyParts(sheet, input.health.hp, input.health.maxHp)
      : (input.penalties ?? [])),
    ...(input.modifier ? [{ label: 'modificador', value: input.modifier }] : []),
  ];
  const bonus = parts.reduce((total, part) => total + part.value, 0);
  let target: number | null = input.defense ?? null;
  let blocked: string | null = null;
  if (weapon.mode === 'ranged' && target === null && input.mode !== 'supressivo') {
    const meters = input.meters ?? null;
    if (meters !== null && book.tables.length) {
      target = rangeDv(book, weapon, meters, auto);
      if (target === null) blocked = 'O alvo está fora do alcance desta arma.';
    }
  }
  if (shots && !spendAmmo(weapon, shots).enough)
    blocked =
      option.source === 'cyberware'
        ? `${weapon.name} já disparou: recarregue antes.`
        : `Faltam balas: ${weapon.loaded} no carregador para ${shots}.`;
  if (input.stabilizationSpent) blocked = 'Ação já usada para estabilizar neste turno.';
  const mode = input.mode === 'normal' ? '' : ` (${cpAttackModeLabels[input.mode].name})`;
  return { label: `Ataque: ${weapon.name}${mode}`, bonus, parts, target, shots, blocked };
}

/** Gasta a munição do ataque; só armas da lista têm carregador controlado. */
export function afterAttack(
  sheet: CyberpunkSheet,
  option: CpAttackOption,
  shots: number,
): CyberpunkSheet {
  if (option.source === 'cyberware' && shots && isSingleShot(option.weapon.key))
    return setEmbeddedLoaded(sheet, option.id, false);
  if (option.index === null || !shots) return sheet;
  return {
    ...sheet,
    weapons: sheet.weapons.map((weapon, index) =>
      index === option.index ? spendAmmo(weapon, shots).weapon : weapon,
    ),
  };
}

/** Carga do implante de disparo único (Dartgun, Lançador de Granadas Embutido). */
export const setEmbeddedLoaded = (
  sheet: CyberpunkSheet,
  id: string,
  loaded: boolean,
): CyberpunkSheet => ({
  ...sheet,
  cyberware: sheet.cyberware.map((piece) =>
    piece.id === id ? { ...piece, active: loaded } : piece,
  ),
});

export interface CpDamageRoll {
  label: string;
  dice: number[];
  total: number;
  /** Dois ou mais 6: lesão crítica e 5 de dano direto. */
  critical: boolean;
  halfArmor: boolean;
}
export async function rollAttackDamage(
  roll: CpRoller,
  option: CpAttackOption,
  attack: { mode: CpAttackMode; total: number; target: number | null },
  extra = 0,
): Promise<CpDamageRoll | null> {
  const auto = attack.mode === 'automatico';
  const label = `Dano: ${option.weapon.name}`;
  const dice = await roll(auto ? '2d6' : option.weapon.damage, label);
  if (!dice?.length) return null;
  const sum = dice.reduce((total, value) => total + value, 0);
  const margin = attack.target === null ? 1 : attack.total - attack.target;
  return {
    label,
    dice: [...dice],
    total: (auto ? autofireDamage(sum, margin, option.weapon.autofire) : sum) + extra,
    critical: isCriticalInjury(dice),
    halfArmor: option.halfArmor,
  };
}

/** Rola 2d6 na tabela de lesões do livro; `undefined` quando o livro não está disponível. */
export async function rollInjury(
  roll: CpRoller,
  book: CpBook,
  location: 'body' | 'head',
): Promise<CpBook['injuries'][number] | null | undefined> {
  const dice = await roll('2d6', `Lesão crítica (${location === 'head' ? 'cabeça' : 'corpo'})`);
  if (!dice?.length) return null;
  const total = dice.reduce((sum, value) => sum + value, 0);
  return book.injuries.find((item) => item.data.location === location && item.data.roll === total);
}
export const addInjury = (
  sheet: CyberpunkSheet,
  item: CpBook['injuries'][number],
): CyberpunkSheet => ({
  ...sheet,
  injuries: [
    ...sheet.injuries,
    {
      name: item.name,
      location: item.data.location,
      text: item.data.text,
      treatment: [
        item.data.quickFix && `Reparo rápido: ${item.data.quickFix}`,
        item.data.treatment && `Tratamento: ${item.data.treatment}`,
      ]
        .filter(Boolean)
        .join(' · ')
        .slice(0, 400),
      quickFixed: false,
    },
  ],
});

// --- Munição --------------------------------------------------------------------------------------

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
const CALIBER_WORDS: [RegExp, RegExp][] = [
  [/balote|cartucho/, /balote|cartucho|espingarda/],
  [/flecha/, /flecha/],
  [/gr[ae]nada/, /gr[ae]nada/],
  [/miss[ie]l/, /miss[ie]l/],
  [/rifle/, /rifle/],
];
export function ammoFits(caliber: string, itemName: string): boolean {
  const wanted = plain(caliber);
  const name = plain(itemName);
  if (!wanted) return false;
  const family = CALIBER_WORDS.find(([own]) => own.test(wanted));
  return family ? family[1].test(name) : name.includes(wanted);
}

/**
 * Enche o carregador com a munição do inventário (`slot` escolhe uma pilha quando há mais de um
 * tipo). Sem munição do calibre, devolve o motivo e não muda nada.
 */
export function reloadWeapon(
  sheet: CyberpunkSheet,
  index: number,
  slot?: number,
): { sheet: CyberpunkSheet; message: string | null } {
  const weapon = sheet.weapons[index];
  if (!weapon?.magazine) return { sheet, message: 'Esta arma não usa carregador.' };
  const need = weapon.magazine - weapon.loaded;
  if (need <= 0) return { sheet, message: 'O carregador já está cheio.' };
  const found =
    slot ??
    sheet.inventory.findIndex(
      (item) => item.type === 'ammo' && item.quantity > 0 && ammoFits(weapon.ammo, item.name),
    );
  const stack = sheet.inventory[found];
  if (!stack?.quantity)
    return { sheet, message: `Sem munição de ${weapon.ammo || 'deste calibre'} no inventário.` };
  const loaded = Math.min(need, stack.quantity);
  return {
    message: null,
    sheet: {
      ...sheet,
      weapons: sheet.weapons.map((item, position) =>
        position === index ? { ...item, loaded: item.loaded + loaded } : item,
      ),
      inventory: sheet.inventory.map((item, position) =>
        position === found ? { ...item, quantity: item.quantity - loaded } : item,
      ),
    },
  };
}

// --- Compras em jogo ------------------------------------------------------------------------------

/** Preço da compra em jogo, com a qualidade das armas. */
export function purchaseCost(
  book: CpBook,
  line: CpCartLine,
  quality: CpWeapon['quality'] = 'padrao',
): number {
  const gear = line.kind === 'cp_gear' && book.gear.find((item) => item.key === line.key);
  return gear && gear.data.weapon
    ? qualityCost(gear.data.cost, quality) * line.quantity
    : lineCost(book, line);
}

/** Dado da perda de Humanidade de uma peça ("1d6/2" rola 1d6); `null` quando não há perda. */
export const humanityExpression = (dice: string): string | null =>
  /^\d{1,2}d\d{1,2}/.exec(dice)?.[0] ?? null;

/**
 * Compra um item e desconta o dinheiro. Cyberware rola a Humanidade (uma rolagem, aplicada a cada
 * peça do par). `null` se a rolagem não aconteceu ou se falta dinheiro. Na ficha do jogador (sem os
 * números), quem rola a perda é o banco, em segredo: a peça só leva o dado.
 */
export async function buyItem(
  roll: CpRoller,
  sheet: CyberpunkSheet,
  book: CpBook,
  line: CpCartLine,
  quality: CpWeapon['quality'] = 'padrao',
  /** Mestre pondo cromo num NPC pela história: não cobra. */
  free = false,
): Promise<{ sheet: CyberpunkSheet; cost: number; humanity: number } | null> {
  const cost = free ? 0 : purchaseCost(book, line, quality);
  if (cost > sheet.money) return null;
  // Garagem cheia: não cobra por um veículo que não caberia na ficha.
  const vehicle =
    line.kind === 'cp_gear' &&
    book.gear.find((item) => item.key === line.key)?.data.type === 'vehicle';
  if (vehicle && sheet.vehicles.length + line.quantity > CP_MAX_VEHICLES) return null;
  let humanity = 0;
  let hidden = '';
  const chrome = line.kind === 'cp_cyberware' && book.cyberware.find((i) => i.key === line.key);
  if (chrome) {
    const expression = humanityExpression(chrome.data.dice);
    if (expression && line.grade !== 'medica' && sheet.humanity.masked) hidden = chrome.data.dice;
    else if (expression && line.grade !== 'medica') {
      const dice = await roll(expression, `Humanidade: ${chrome.name}`);
      if (!dice?.length) return null;
      humanity = humanityLossFromRoll(
        chrome.data.dice,
        dice.reduce((total, value) => total + value, 0),
      );
    }
  }
  const before = sheet.weapons.length;
  const next = acquireItem(sheet, book, line, chrome ? { humanity, dice: hidden } : {});
  return {
    cost,
    humanity: sheet.humanity.current - next.humanity.current,
    sheet: {
      ...next,
      money: next.money - cost,
      weapons: next.weapons.map((weapon, index) =>
        index >= before ? { ...weapon, quality } : weapon,
      ),
    },
  };
}

/** Terapia bem-sucedida (p. 230): 2d6 na padrão, 4d6 na extrema, sem passar do máximo atual. */
/**
 * Ajuste manual do mestre: Humanidade atual e/ou máxima, com motivo no registro. O máximo vem
 * da EMP e do cromo; o mestre só consegue baixá-lo (perda permanente) ou devolver o que já tirou.
 */
export function gmAdjustHumanity(
  sheet: CyberpunkSheet,
  change: { current?: number; max?: number; reason?: string },
  at: string = new Date().toISOString(),
): CyberpunkSheet {
  // Motivo obrigatório: sem ele, nada muda (a mesa precisa saber por que a Humanidade mudou).
  const reason = change.reason?.trim();
  if (!reason) return sheet;
  const before = { current: sheet.humanity.current, max: humanityMax(sheet) };
  const ceiling = before.max + sheet.humanity.permanentLoss;
  const max = change.max === undefined ? before.max : Math.max(0, Math.min(ceiling, change.max));
  const permanentLoss = Math.min(100, ceiling - max);
  const wanted = change.current ?? sheet.humanity.current;
  const current = Math.max(-200, Math.min(max, wanted));
  const pieces: string[] = [];
  if (current !== before.current) pieces.push(`atual ${before.current} → ${current}`);
  if (max !== before.max) pieces.push(`máxima ${before.max} → ${max}`);
  if (!pieces.length) return sheet;
  const text = `${pieces.join('; ')} · ${reason}`.slice(0, 300);
  return {
    ...sheet,
    humanity: {
      ...sheet.humanity,
      current,
      permanentLoss,
      log: [{ at, text }, ...sheet.humanity.log].slice(0, 40),
    },
  };
}

/** Preço de uma semana de terapia, descontado na hora em que ela é marcada. */
export const CP_THERAPY_COST = { padrao: 500, extrema: 1000 } as const;

/** Por que a terapia não pode ser marcada agora (null = pode). Sem número de Humanidade. */
export function therapyBlock(sheet: CyberpunkSheet, kind: 'padrao' | 'extrema'): string | null {
  const cost = CP_THERAPY_COST[kind];
  const { humanity } = sheet;
  if (humanity.masked ? humanity.healable === false : humanity.current >= humanityMax(sheet))
    return 'A terapia não tem mais o que devolver agora: você está inteiro, ou o que falta só volta tirando implantes.';
  if (sheet.money < cost)
    return `Dinheiro insuficiente: a terapia ${kind === 'extrema' ? 'extrema' : 'padrão'} custa ${cost.toLocaleString('pt-BR')}eb e você tem ${sheet.money.toLocaleString('pt-BR')}eb.`;
  return null;
}

/** Rola a terapia e já desconta o preço. Sem dinheiro, não rola (devolve null). */
export async function rollTherapy(
  roll: CpRoller,
  sheet: CyberpunkSheet,
  kind: 'padrao' | 'extrema',
): Promise<CyberpunkSheet | null> {
  if (therapyBlock(sheet, kind)) return null;
  // Ficha do jogador: o banco rola em segredo e soma onde só o mestre lê.
  if (sheet.humanity.masked)
    return {
      ...sheet,
      money: sheet.money - CP_THERAPY_COST[kind],
      humanity: { ...sheet.humanity, therapy: kind },
    };
  const dice = await roll(kind === 'extrema' ? '4d6' : '2d6', `Terapia ${kind}`);
  if (!dice?.length) return null;
  const healed = sheet.humanity.current + dice.reduce((total, value) => total + value, 0);
  const current = Math.max(sheet.humanity.current, Math.min(humanityMax(sheet), healed));
  return {
    ...sheet,
    money: sheet.money - CP_THERAPY_COST[kind],
    humanity: { ...sheet.humanity, current },
  };
}

/** A aba de netrunning aparece para Netrunners e para quem tem um cyberdeck. */
export const usesNet = (sheet: CyberpunkSheet): boolean =>
  roleRank(sheet, 'netrunner') > 0 || sheet.netrunning.deckSlots > 0;
export const deckSlotsUsed = (sheet: CyberpunkSheet): number =>
  sheet.netrunning.programs.reduce((total, program) => total + program.slots, 0);
