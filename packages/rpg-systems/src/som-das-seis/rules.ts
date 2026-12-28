/**
 * Motor de regras de O Som das Seis (Ramon Mineiro, CC BY-SA 4.0). Funções puras: os dados chegam
 * já rolados (do rolador da mesa ou de um `random` injetado), para que tudo seja testável.
 */
import {
  SDS_ABILITIES,
  SDS_ATTRIBUTES,
  SDS_BACKGROUNDS,
  SDS_DEFENSE_MODS,
  SDS_MANEUVERS,
  SDS_SHOP,
  SDS_SWEET_EMOTION,
  SDS_TORMENTS,
  SDS_WEAPON_MODS,
  SDS_WEAPONS,
  sdsAbilityByKey,
  sdsWeaponByKey,
  type SdsSuit,
} from './data';
import {
  SDS_MAX_LEVEL,
  SDS_MAX_SCORE,
  type SdsCard,
  type SdsSheet,
  type SdsWeaponEntry,
} from './sheet';

export const SDS_BASE_HP = 6;
export const SDS_BASE_DEFENSE = 5;
export const SDS_BASE_ACTIONS = 1;
export const SDS_BASE_INITIATIVE = 1;
export const SDS_START_MONEY_CENTS = 15000;
export const SDS_CREATION_ATTRIBUTE_POINTS = 4;
export const SDS_CREATION_ABILITIES = 2;
export const SDS_MAX_BACKGROUND_AT_LEVEL_1 = 2;
export const SDS_DEFAULT_TARGET = 7;
export const SDS_FATE_PER_SESSION = 2;
export const SDS_MOUNT_POINTS = 3;

export type Random = (sides: number) => number;
export const defaultRandom: Random = (sides) => 1 + Math.floor(Math.random() * sides);

const has = (sheet: SdsSheet, key: string) => sheet.abilities.some((entry) => entry.key === key);
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

// ------------------------------------------------------------------------------- dados

/** 1d3 no Som das Seis: rola-se 1d6 e 4 = 1, 5 = 2, 6 = 3. */
export function d3FromD6(value: number): number {
  return value > 3 ? value - 3 : value;
}

/** 1d66: um dado é a dezena e o outro a unidade (11–66). */
export function d66(tens: number, units: number): number {
  return tens * 10 + units;
}

/** Teste de Sorte: par = SIM. */
export function luckTest(value: number): boolean {
  return value % 2 === 0;
}

export interface DamageExpression {
  count: number;
  sides: 3 | 6;
  bonus: number;
}

/** Lê "1d6", "2d6+3", "1d3", "6" (valor fixo). */
export function parseDamage(expression: string): DamageExpression | null {
  const clean = expression.replace(/\s+/g, '').toLowerCase();
  const fixed = /^(\d+)$/.exec(clean);
  if (fixed) return { count: 0, sides: 6, bonus: Number(fixed[1]) };
  const match = /^(\d*)d(3|6)([+-]\d+)?$/.exec(clean);
  if (!match) return null;
  return {
    count: match[1] ? Number(match[1]) : 1,
    sides: match[2] === '3' ? 3 : 6,
    bonus: match[3] ? Number(match[3]) : 0,
  };
}

export function formatDamage({ count, sides, bonus }: DamageExpression): string {
  const dice = count ? `${count}d${sides}` : '';
  if (!bonus) return dice || '0';
  return dice ? `${dice}${bonus > 0 ? '+' : ''}${bonus}` : String(bonus);
}

/** Soma dados extras e bônus a uma expressão (ex.: 1d6 + 1d6 de modificação + 2 de Agilidade). */
export function addToDamage(expression: string, extraDice: number, extraBonus: number): string {
  const parsed = parseDamage(expression);
  if (!parsed) return expression;
  if (parsed.sides === 3 && extraDice) {
    // 1d3 com dados extras de d6: mostra as duas partes.
    const base = formatDamage({ ...parsed, bonus: 0 });
    const total = parsed.bonus + extraBonus;
    return `${base}+${extraDice}d6${total ? `${total > 0 ? '+' : ''}${total}` : ''}`;
  }
  return formatDamage({
    count: parsed.count + extraDice,
    sides: parsed.sides,
    bonus: parsed.bonus + extraBonus,
  });
}

/** Total do dano a partir dos d6 rolados (1d3 converte cada d6). */
export function damageTotal(expression: DamageExpression, d6Values: readonly number[]): number {
  const dice = d6Values.slice(0, expression.count);
  const sum = dice.reduce(
    (acc, value) => acc + (expression.sides === 3 ? d3FromD6(value) : value),
    0,
  );
  return Math.max(0, sum + expression.bonus);
}

// ------------------------------------------------------------------------------- derivados

export interface SdsDerived {
  hpMax: number;
  /** Pontos de Físico ainda sem rolagem de 1d6+2. */
  missingHpRolls: number;
  actions: number;
  initiative: number;
  defense: number;
  backgroundBudget: number;
  backgroundSpent: number;
  attributeSpent: number;
}

export function sdsDerived(sheet: SdsSheet, backgroundPoints = 4): SdsDerived {
  const fisico = sheet.attributes.fisico;
  const rolls = sheet.hpRolls.slice(0, fisico);
  const initiativeMod = sheet.weapons.some((weapon) => weapon.mods.includes('iniciativa')) ? 1 : 0;
  return {
    hpMax: SDS_BASE_HP + rolls.reduce((sum, value) => sum + value, 0),
    missingHpRolls: Math.max(0, fisico - rolls.length),
    actions: SDS_BASE_ACTIONS + sheet.attributes.agilidade,
    initiative:
      SDS_BASE_INITIATIVE +
      sheet.attributes.coragem +
      (has(sheet, 'paranoid') ? 1 : 0) +
      initiativeMod,
    defense: SDS_BASE_DEFENSE + sheet.defenseItem + (sheet.drunk ? 1 : 0),
    backgroundBudget: backgroundPoints + sheet.attributes.intelecto,
    backgroundSpent: SDS_BACKGROUNDS.reduce((sum, key) => sum + sheet.backgrounds[key], 0),
    attributeSpent: SDS_ATTRIBUTES.reduce((sum, key) => sum + sheet.attributes[key], 0),
  };
}

/**
 * De onde vêm os números derivados, para mostrar na criação e na ficha (ex.: "Iniciativa 3 = 1
 * base + Coragem 1 + Paranoid 1"). Soma sempre igual a `sdsDerived`.
 */
export function sdsDerivedBreakdown(
  sheet: SdsSheet,
): Record<'hpMax' | 'actions' | 'initiative' | 'defense', { label: string; value: number }[]> {
  const rolls = sheet.hpRolls.slice(0, sheet.attributes.fisico);
  const keep = (parts: { label: string; value: number }[]) =>
    parts.filter((part, index) => index === 0 || part.value !== 0);
  return {
    hpMax: keep([
      { label: 'base', value: SDS_BASE_HP },
      ...rolls.map((value, index) => ({ label: `Físico ${index + 1} (1d6+2)`, value })),
    ]),
    actions: keep([
      { label: 'base', value: SDS_BASE_ACTIONS },
      { label: 'Agilidade', value: sheet.attributes.agilidade },
    ]),
    initiative: keep([
      { label: 'base', value: SDS_BASE_INITIATIVE },
      { label: 'Coragem', value: sheet.attributes.coragem },
      { label: 'Paranoid', value: has(sheet, 'paranoid') ? 1 : 0 },
      {
        label: 'arma com +1 em Iniciativa',
        value: sheet.weapons.some((weapon) => weapon.mods.includes('iniciativa')) ? 1 : 0,
      },
    ]),
    defense: keep([
      { label: 'base', value: SDS_BASE_DEFENSE },
      { label: 'item de defesa', value: sheet.defenseItem },
      { label: 'bêbada', value: sheet.drunk ? 1 : 0 },
    ]),
  };
}

/** Texto curto da composição: "1 base + Coragem 1 + Paranoid 1". */
export function formatBreakdown(parts: readonly { label: string; value: number }[]): string {
  return parts
    .map((part) => (part.label === 'base' ? `${part.value} base` : `${part.label} ${part.value}`))
    .join(' + ');
}

/** Rolagem de PV de um ponto de Físico: 1d6+2. */
export function hpRollFromD6(value: number): number {
  return value + 2;
}

/** Vida de um ponto de Vigor da montaria: 1d6+6 (texto do livro). */
export function mountLifeRollFromD6(value: number): number {
  return value + 6;
}

// ---------------------------------------------------------------------------------- criação

export interface SdsCreationRules {
  backgroundPoints: number;
}

export function creationIssues(
  sheet: SdsSheet,
  rules: SdsCreationRules = { backgroundPoints: 4 },
): string[] {
  const issues: string[] = [];
  const derived = sdsDerived(sheet, rules.backgroundPoints);
  if (derived.attributeSpent !== SDS_CREATION_ATTRIBUTE_POINTS)
    issues.push(
      `Distribua exatamente ${SDS_CREATION_ATTRIBUTE_POINTS} pontos entre os atributos (agora: ${derived.attributeSpent}).`,
    );
  if (SDS_ATTRIBUTES.some((key) => sheet.attributes[key] > SDS_MAX_SCORE))
    issues.push(`Nenhum atributo passa de ${SDS_MAX_SCORE}.`);
  if (derived.missingHpRolls > 0)
    issues.push(`Role 1d6+2 de PV para cada ponto de Físico (faltam ${derived.missingHpRolls}).`);
  if (derived.backgroundSpent !== derived.backgroundBudget)
    issues.push(
      `Distribua ${derived.backgroundBudget} pontos de Antecedentes (${rules.backgroundPoints} + Intelecto; agora: ${derived.backgroundSpent}).`,
    );
  if (SDS_BACKGROUNDS.some((key) => sheet.backgrounds[key] > SDS_MAX_BACKGROUND_AT_LEVEL_1))
    issues.push(
      `No 1º nível, cada Antecedente tem no máximo ${SDS_MAX_BACKGROUND_AT_LEVEL_1} pontos.`,
    );
  issues.push(...abilityIssues(sheet, SDS_CREATION_ABILITIES));
  if (!sheet.torment.text.trim()) issues.push('Sorteie (ou escolha) um Tormento.');
  if (sheet.moneyCents < 0) issues.push('As compras passam dos $150 iniciais.');
  if (sheet.mount.has) {
    if (sheet.mount.potencia + sheet.mount.vigor !== SDS_MOUNT_POINTS)
      issues.push(`Distribua ${SDS_MOUNT_POINTS} pontos entre Potência e Vigor da montaria.`);
    if (sheet.mount.lifeRolls.length < sheet.mount.vigor)
      issues.push('Role 1d6+6 de vida da montaria para cada ponto de Vigor.');
  }
  return issues;
}

/** Habilidades: quantidade exata, sem repetir (exceto Another One com outra manobra). */
export function abilityIssues(sheet: SdsSheet, expected: number): string[] {
  const issues: string[] = [];
  if (sheet.abilities.length !== expected)
    issues.push(`Escolha ${expected} habilidades (agora: ${sheet.abilities.length}).`);
  const seen = new Set<string>();
  for (const entry of sheet.abilities) {
    const ability = sdsAbilityByKey.get(entry.key);
    if (!ability) {
      issues.push(`Habilidade desconhecida: ${entry.key}.`);
      continue;
    }
    if (ability.repeatable && !SDS_MANEUVERS.some((item) => item.key === entry.maneuver))
      issues.push(`Escolha a manobra de ${ability.name}.`);
    const id = ability.repeatable ? `${entry.key}:${entry.maneuver}` : entry.key;
    if (seen.has(id)) issues.push(`${ability.name} foi escolhida duas vezes.`);
    seen.add(id);
  }
  return issues;
}

export function tormentText(column: number, row: number): string {
  const entry = SDS_TORMENTS[clamp(column, 1, 6) - 1]!;
  return `${entry.column} ${entry.rows[clamp(row, 1, 6) - 1]}`;
}

// ----------------------------------------------------------------------------------- testes

export interface SdsTestResult {
  roll: number;
  bonus: number;
  total: number;
  target: number;
  success: boolean;
  forced: boolean;
  /** Rolar 1 é sempre falha (ataques e PDJs). */
  naturalOne: boolean;
}

/**
 * Teste de Antecedente/Atributo: 1d6 + pontos contra o alvo (7 por padrão; a Juíza ajusta).
 * Forçar a Rolagem baixa o alvo em 1 (uma vez por teste; a Juíza cria a consequência ruim).
 */
export function resolveTest(input: {
  roll: number;
  bonus: number;
  target?: number;
  forced?: boolean;
  /** Ataques e PDJs: 1 no dado sempre falha. */
  oneAlwaysFails?: boolean;
}): SdsTestResult {
  const forced = Boolean(input.forced);
  const target = (input.target ?? SDS_DEFAULT_TARGET) - (forced ? 1 : 0);
  const total = input.roll + input.bonus;
  const naturalOne = Boolean(input.oneAlwaysFails) && input.roll === 1;
  return {
    roll: input.roll,
    bonus: input.bonus,
    total,
    target,
    success: !naturalOne && total >= target,
    forced,
    naturalOne,
  };
}

/** Teste de Atributo: não pode Forçar a Rolagem nem mudar a dificuldade. */
export function resolveAttributeTest(roll: number, attribute: number, bonus = 0): SdsTestResult {
  return resolveTest({ roll, bonus: attribute + bonus, target: SDS_DEFAULT_TARGET });
}

/** Teste Contra: maior total vence; `0` = empate. */
export function resolveContest(a: number, b: number): -1 | 0 | 1 {
  return a === b ? 0 : a > b ? 1 : -1;
}

// ---------------------------------------------------------------------------------- combate

export type SdsCover = 0 | 1 | 2;

export interface SdsAttackInput {
  roll: number;
  attackBonus: number;
  targetDefense: number;
  /** +1 parcial, +2 completa (na Defesa do alvo). */
  cover?: SdsCover;
  /** Alvo pego de surpresa: −2 na Defesa no primeiro ataque. */
  surprised?: boolean;
  /** Mirar (2 ações adicionais): +1, máximo +1. */
  aimed?: boolean;
}

export interface SdsAttackResult extends SdsTestResult {
  defense: number;
  hit: boolean;
  /** 6 no dado: role de novo; outro 6 = acerto crítico. */
  criticalCandidate: boolean;
  /** 1 no dado: role de novo; outro 1 = falha crítica. */
  fumbleCandidate: boolean;
}

export function resolveAttack(input: SdsAttackInput): SdsAttackResult {
  const defense = input.targetDefense + (input.cover ?? 0) - (input.surprised ? 2 : 0);
  const bonus = input.attackBonus + (input.aimed ? 1 : 0);
  const test = resolveTest({ roll: input.roll, bonus, target: defense, oneAlwaysFails: true });
  return {
    ...test,
    defense,
    hit: test.success,
    criticalCandidate: input.roll === 6,
    fumbleCandidate: input.roll === 1,
  };
}

/** Confirmação do crítico: segundo dado igual ao primeiro (6+6 ou 1+1). */
export function confirmCritical(first: number, second: number): 'critical' | 'fumble' | null {
  if (first === 6 && second === 6) return 'critical';
  if (first === 1 && second === 1) return 'fumble';
  return null;
}

/** Tudo ou Nada: uma rolagem para todos os ataques; se acertar, +1 de dano em cada tiro. */
export function allOrNothing(attack: SdsAttackResult, shots: number) {
  return { hits: attack.hit ? shots : 0, damageBonusPerShot: attack.hit ? 1 : 0 };
}

/** Bônus de ataque com uma arma (Combate + habilidades + modificação + situação). */
export function attackBonus(
  sheet: SdsSheet,
  weapon: SdsWeaponEntry | null,
  options: { close?: boolean; letsDance?: boolean } = {},
): number {
  return attackBonusBreakdown(sheet, weapon, options).reduce((sum, part) => sum + part.value, 0);
}

/** De onde vem o bônus de ataque, parte a parte, para mostrar a conta ao lado do botão. */
export function attackBonusBreakdown(
  sheet: SdsSheet,
  weapon: SdsWeaponEntry | null,
  options: { close?: boolean; letsDance?: boolean } = {},
): { label: string; value: number }[] {
  const base = weapon ? sdsWeaponByKey.get(weapon.key) : undefined;
  const ability = base?.ability;
  const trained = Boolean(ability && ability !== 'war-pigs' && has(sheet, ability));
  return [
    { label: 'Combate', value: sheet.backgrounds.combate },
    { label: (ability && sdsAbilityByKey.get(ability)?.name) ?? '', value: trained ? 1 : 0 },
    { label: 'arma melhorada', value: weapon?.mods.includes('acerto') ? 1 : 0 },
    { label: 'alvo perto', value: (options.close && base?.closeAttack) || 0 },
    { label: "Let's Dance", value: options.letsDance ? -1 : 0 },
    { label: 'bêbada', value: sheet.drunk ? -1 : 0 },
    {
      label: 'peso do item de defesa',
      value: sheet.defenseItem === 1 || sheet.defenseItem === 3 ? -1 : 0,
    },
  ].filter((part, index) => index === 0 || part.value !== 0);
}

/** "Combate +2, Light My Fire +1, bêbada −1". */
export function formatBonusParts(parts: readonly { label: string; value: number }[]): string {
  return parts
    .map((part) => `${part.label} ${part.value < 0 ? '−' : '+'}${Math.abs(part.value)}`)
    .join(', ');
}

/** Dano com uma arma, com os bônus das habilidades e da modificação de +1d6. */
export function weaponDamage(
  sheet: SdsSheet,
  weapon: SdsWeaponEntry | null,
  options: { far?: boolean } = {},
): string {
  if (!weapon) {
    // Desarmado: 1d3; Immigrant Song: 1d6 + Físico.
    return has(sheet, 'immigrant-song') ? addToDamage('1d6', 0, sheet.attributes.fisico) : '1d3';
  }
  const base = sdsWeaponByKey.get(weapon.key);
  let expression = options.far && base?.farDamage ? base.farDamage : weapon.damage;
  let extraDice = weapon.mods.includes('dano') ? 1 : 0;
  let extraBonus = 0;
  if (base?.ability && has(sheet, base.ability)) {
    if (base.ability === 'light-my-fire') extraBonus += sheet.attributes.agilidade;
    if (base.ability === 'dont-stop-believing') extraBonus += sheet.attributes.intelecto;
    if (base.ability === 'smoke-on-the-water') extraBonus += sheet.attributes.fisico;
    if (base.ability === 'war-pigs') extraBonus += sheet.attributes.intelecto;
  }
  if (!parseDamage(expression)) expression = weapon.damage;
  extraDice = Math.max(0, extraDice);
  return addToDamage(expression, extraDice, extraBonus);
}

/** Custo de recarga em ações (a modificação tira 1 ação; mínimo 1). `turn` = um turno inteiro. */
export function reloadCost(weapon: SdsWeaponEntry): number | 'turn' | null {
  const base = sdsWeaponByKey.get(weapon.key);
  if (!base || base.reload === null) return weapon.ammo ? 2 : null;
  if (base.reload === 'turn') return 'turn';
  return Math.max(1, base.reload - (weapon.mods.includes('recarga') ? 1 : 0));
}

/** Dispara `shots` balas; recusa se não houver munição carregada. */
export function fire(weapon: SdsWeaponEntry, shots = 1): SdsWeaponEntry {
  if (weapon.broken) throw new Error(`${weapon.name} está quebrada.`);
  if (weapon.ammo === null) return weapon;
  if (weapon.loaded < shots) throw new Error(`${weapon.name} não tem balas suficientes.`);
  return { ...weapon, loaded: weapon.loaded - shots };
}

/** Recarregar 1 ou todas as balas leva o mesmo tempo: enche o tambor. */
export function reload(weapon: SdsWeaponEntry): SdsWeaponEntry {
  return weapon.ammo === null ? weapon : { ...weapon, loaded: weapon.ammo };
}

/** Após o combate, cada arma modificada rola 1d6: quebra se cair numa face de risco. */
export function weaponBreaks(weapon: SdsWeaponEntry, roll: number): boolean {
  return weapon.mods.some((key) =>
    (
      SDS_WEAPON_MODS.find((mod) => mod.key === key)?.breaksOn as readonly number[] | undefined
    )?.includes(roll),
  );
}

export function defenseItemBreaks(bonus: number, roll: number): boolean {
  const item = SDS_DEFENSE_MODS.find((entry) => entry.bonus === bonus);
  return Boolean(item && (item.breaksOn as readonly number[]).includes(roll));
}

/** À beira da morte: 1 ou 6 no último dado volta com 1 PV. */
export function deathRoll(value: number): { survives: boolean; hp: number } {
  const survives = value === 1 || value === 6;
  return { survives, hp: survives ? 1 : 0 };
}

/** Aplica dano; a 0 PV fica à beira da morte (Fortunate Son pode levantar com 3 PV, 1×/combate). */
export function applyDamage(sheet: SdsSheet, amount: number): SdsSheet {
  const hp = Math.max(0, sheet.hp - Math.max(0, amount));
  return { ...sheet, hp, dying: hp === 0 };
}

export const FORTUNATE_SON_USE = 'fortunate-son:combat';

export function fortunateSon(sheet: SdsSheet): SdsSheet | null {
  if (!has(sheet, 'fortunate-son') || sheet.hp > 0 || (sheet.uses[FORTUNATE_SON_USE] ?? 0) > 0)
    return null;
  return {
    ...sheet,
    hp: 3,
    dying: false,
    uses: { ...sheet.uses, [FORTUNATE_SON_USE]: 1 },
  };
}

/** Fim do combate: zera os usos "por combate". */
export function endCombat(sheet: SdsSheet): SdsSheet {
  const uses = Object.fromEntries(
    Object.entries(sheet.uses).filter(([key]) => !key.endsWith(':combat')),
  );
  return { ...sheet, uses };
}

/** Descanso de 6 h ou mais: mato 1d3+1, cama 1d6+2 (Under Pressure soma Físico). */
export function restHealing(sheet: SdsSheet, place: 'mato' | 'cama', d6: number, treatment = 0) {
  const base = place === 'mato' ? d3FromD6(d6) + 1 : d6 + 2;
  const underPressure = has(sheet, 'under-pressure') ? sheet.attributes.fisico : 0;
  return base + underPressure + Math.max(0, treatment);
}

// ---------------------------------------------------------------------- compras e bolsa

/** Carrinho da criação: itens da loja e armas por quantidade, e o preço pago pela montaria. */
export interface SdsCart {
  items: Readonly<Record<string, number>>;
  weapons: Readonly<Record<string, number>>;
  /** Preço da montaria em dólares (0 sem montaria). */
  horse: number;
}

/** Total do carrinho em centavos (itens sem preço fixo não contam: combinados com a Juíza). */
export function sdsCartCents(cart: SdsCart): number {
  let total = 0;
  for (const [name, quantity] of Object.entries(cart.items)) {
    const item = SDS_SHOP.find((entry) => entry.name === name);
    total += Math.round((item?.price ?? 0) * 100) * Math.max(0, quantity);
  }
  for (const [key, quantity] of Object.entries(cart.weapons)) {
    const weapon = SDS_WEAPONS.find((entry) => entry.key === key);
    total += (weapon?.price ?? 0) * 100 * Math.max(0, quantity);
  }
  return total + Math.max(0, cart.horse) * 100;
}

/**
 * Aceita a mudança do carrinho só se o total couber no dinheiro (por padrão os $150 iniciais).
 * Diminuir sempre é aceito, para quem já passou do limite poder voltar.
 */
export function sdsCartChangeAllowed(
  before: SdsCart,
  after: SdsCart,
  budgetCents = SDS_START_MONEY_CENTS,
): boolean {
  const total = sdsCartCents(after);
  return total <= budgetCents || total <= sdsCartCents(before);
}

/** Compra na loja durante o jogo: recusa se o dinheiro não dá. */
export function sdsCanAfford(sheet: SdsSheet, priceCents: number): boolean {
  return priceCents <= sheet.moneyCents;
}

/** Anota um item na bolsa (somando à quantidade, se já existir). */
export function addEquipment(sheet: SdsSheet, name: string): SdsSheet {
  const existing = sheet.equipment.findIndex((entry) => entry.name === name);
  if (existing >= 0)
    return {
      ...sheet,
      equipment: sheet.equipment.map((entry, index) =>
        index === existing ? { ...entry, quantity: entry.quantity + 1 } : entry,
      ),
    };
  return { ...sheet, equipment: [...sheet.equipment, { name, quantity: 1, notes: '' }] };
}

/** Itens da loja com preço fixo (os de faixa de preço ficam para combinar com a Juíza). */
export function sdsShopItems() {
  return SDS_SHOP.filter((entry) => entry.price !== null);
}

/**
 * Compra um item da loja: tira o preço da bolsa e anota o item. Recusa (com o motivo) quando o
 * item não tem preço fixo ou quando o dinheiro não basta.
 */
export function buyShopItem(sheet: SdsSheet, name: string): SdsSheet {
  const item = SDS_SHOP.find((entry) => entry.name === name);
  if (!item || item.price === null)
    throw new Error('Este item não tem preço fixo: combine com a Juíza.');
  const cents = Math.round(item.price * 100);
  if (!sdsCanAfford(sheet, cents)) throw new Error('Dinheiro insuficiente para este item.');
  return addEquipment({ ...sheet, moneyCents: sheet.moneyCents - cents }, item.name);
}

/** Montar a montaria: Potência e Vigor somam no máximo os pontos do livro. */
export function setMountPoints(
  sheet: SdsSheet,
  key: 'potencia' | 'vigor',
  value: number,
): SdsSheet {
  const other = key === 'potencia' ? sheet.mount.vigor : sheet.mount.potencia;
  const next = Math.max(0, Math.min(3, Math.trunc(value)));
  if (next + other > SDS_MOUNT_POINTS)
    throw new Error(`Potência e Vigor somam no máximo ${SDS_MOUNT_POINTS} pontos.`);
  return {
    ...sheet,
    mount: {
      ...sheet.mount,
      [key]: next,
      lifeRolls: key === 'vigor' ? sheet.mount.lifeRolls.slice(0, next) : sheet.mount.lifeRolls,
    },
  };
}

/** Rola a vida da montaria (1d6+6 por ponto de Vigor) e enche a vida atual. */
export function rollMountLife(sheet: SdsSheet, random: Random = defaultRandom): SdsSheet {
  const lifeRolls = Array.from({ length: sheet.mount.vigor }, () => mountLifeRollFromD6(random(6)));
  const life = lifeRolls.reduce((sum, value) => sum + value, 0);
  return { ...sheet, mount: { ...sheet.mount, lifeRolls, life } };
}

export interface SdsPossession {
  kind: 'arma' | 'item';
  name: string;
  quantity: number;
  /** Dano, munição e estado (armas) ou anotação (itens). */
  detail: string;
}

/**
 * Tudo o que a personagem carrega, para a bolsa: as armas (a mesma lista do Combate) e os itens.
 * Nada é copiado: a bolsa só lê `weapons` e `equipment` da ficha.
 */
export function sdsPossessions(sheet: SdsSheet): SdsPossession[] {
  const weapons: SdsPossession[] = sheet.weapons.map((weapon) => ({
    kind: 'arma',
    name: weapon.name,
    quantity: 1,
    detail: [
      `dano ${weapon.damage}`,
      weapon.ammo !== null ? `tambor ${weapon.loaded}/${weapon.ammo}` : '',
      weapon.broken ? 'quebrada' : '',
    ]
      .filter(Boolean)
      .join(' · '),
  }));
  const items: SdsPossession[] = sheet.equipment.map((entry) => ({
    kind: 'item',
    name: entry.name,
    quantity: entry.quantity,
    detail: entry.notes,
  }));
  return [...weapons, ...items];
}

// ------------------------------------------------------------------------- Cartas de Sina

/**
 * Carta de Sina para reduzir dano: gasta a carta e devolve até `d6` PV à própria personagem (sem
 * passar do máximo). Usada logo depois de levar o dano.
 */
export function fateReduceDamage(sheet: SdsSheet, index: number, d6: number, hpMax: number) {
  const spent = spendFate(sheet, index);
  const hp = Math.min(hpMax, sheet.hp + Math.max(0, d6));
  return { sheet: { ...spent, hp, dying: hp <= 0 }, restored: hp - sheet.hp };
}

// ----------------------------------------------------------------------------- habilidades

export function gimmeShelterDice(level: number): number {
  if (level >= 6) return 4;
  if (level >= 4) return 3;
  if (level >= 2) return 2;
  return 1;
}

export function barracudaBonus(level: number): number {
  return Math.min(5, Math.max(1, level));
}

export function sweetEmotionAt(level: number) {
  const reached = SDS_SWEET_EMOTION.filter((row) => row.level <= Math.max(1, level));
  return { bonuses: reached.map((row) => row.bonus), uses: reached.at(-1)?.uses ?? 1 };
}

/** Usos por sessão de cada habilidade limitada (nível conta para várias). */
export function sessionUses(key: string, level: number): number | null {
  switch (key) {
    case 'heartbreaker':
    case 'more-than-a-feeling':
      return 1;
    case 'carry-on-my-wayward-son':
    case 'crazy-train':
      return level;
    case 'sweet-emotion':
      return sweetEmotionAt(level).uses;
    default:
      return null;
  }
}

// --------------------------------------------------------------------------- Cartas de Sina

export const SDS_SUIT_ORDER: readonly SdsSuit[] = ['copas', 'espadas', 'paus', 'ouros'];

export function createDeck(): SdsCard[] {
  return SDS_SUIT_ORDER.flatMap((suit) =>
    Array.from({ length: 13 }, (_, index) => ({ rank: index + 2, suit })),
  );
}

export function shuffle<T>(items: readonly T[], random: Random = defaultRandom): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = random(index + 1) - 1;
    [copy[index], copy[other]] = [copy[other]!, copy[index]!];
  }
  return copy;
}

export function cardLabel(card: SdsCard): string {
  const rank =
    card.rank === 14
      ? 'A'
      : card.rank === 13
        ? 'K'
        : card.rank === 12
          ? 'Q'
          : card.rank === 11
            ? 'J'
            : String(card.rank);
  const symbol = { copas: '♥', espadas: '♠', paus: '♣', ouros: '♦' }[card.suit];
  return `${rank}${symbol}`;
}

/** Índice da carta nas tabelas da Fronteira (A = 0 … K = 12). */
export function cardTableIndex(card: SdsCard): number {
  return card.rank === 14 ? 0 : card.rank - 1;
}

export function canDrawFate(sheet: SdsSheet): boolean {
  return (
    sheet.fate.drawnThisSession < SDS_FATE_PER_SESSION &&
    sheet.fate.cards.length < SDS_FATE_PER_SESSION
  );
}

/** A Juíza permite puxar uma Carta de Sina (Tormento em cena). Máximo 2 por sessão. */
export function drawFate(sheet: SdsSheet, card: SdsCard): SdsSheet {
  if (!canDrawFate(sheet)) throw new Error('Limite de 2 Cartas de Sina por sessão.');
  return {
    ...sheet,
    fate: { cards: [...sheet.fate.cards, card], drawnThisSession: sheet.fate.drawnThisSession + 1 },
  };
}

/** Usa uma carta: refazer um teste OU reduzir 1d6 de dano (também por um companheiro). */
export function spendFate(sheet: SdsSheet, index: number): SdsSheet {
  if (!sheet.fate.cards[index]) throw new Error('Carta inexistente.');
  return {
    ...sheet,
    fate: { ...sheet.fate, cards: sheet.fate.cards.filter((_, position) => position !== index) },
  };
}

/** Fim da sessão: as cartas voltam ao baralho e os usos por sessão/combate recomeçam. */
export function endSession(sheet: SdsSheet): SdsSheet {
  return { ...sheet, fate: { cards: [], drawnThisSession: 0 }, uses: {} };
}

// ------------------------------------------------------------------------- XP e progressão

/** 1 XP por SIM às perguntas do fim da sessão (a mesa pode acrescentar perguntas). */
export function xpFromAnswers(answers: readonly boolean[]): number {
  return answers.filter(Boolean).length;
}

/** XP total para chegar ao próximo nível (regra da casa: nível × XP por nível). */
export function xpForNextLevel(level: number, xpPerLevel: number): number {
  return level * xpPerLevel;
}

export function sdsLevelRequirement(sheet: SdsSheet, xpPerLevel: number): string {
  if (sheet.level >= SDS_MAX_LEVEL) return 'Nível máximo';
  const missing = xpForNextLevel(sheet.level, xpPerLevel) - sheet.xp;
  return missing > 0 ? `Faltam ${missing} XP` : '';
}

export function canLevelUp(sheet: SdsSheet, xpPerLevel: number): boolean {
  return !sdsLevelRequirement(sheet, xpPerLevel);
}

export function sdsAvailableManeuvers(sheet: SdsSheet) {
  return SDS_MANEUVERS.filter(
    (item) =>
      !sheet.abilities.some(
        (entry) => entry.key === 'another-one-bites-the-dust' && entry.maneuver === item.key,
      ),
  );
}

export function sdsAvailableAbilities(sheet: SdsSheet) {
  return SDS_ABILITIES.filter((ability) =>
    ability.repeatable
      ? sdsAvailableManeuvers(sheet).length > 0
      : !sheet.abilities.some((entry) => entry.key === ability.key),
  );
}

/** Regra da casa: cada nível dá +1 habilidade à escolha e +1 ponto de atributo. */
export function levelUp(sheet: SdsSheet, xpPerLevel: number): SdsSheet {
  const requirement = sdsLevelRequirement(sheet, xpPerLevel);
  if (requirement) throw new Error(requirement);
  return {
    ...sheet,
    level: sheet.level + 1,
    pendingAttributePoints: sheet.pendingAttributePoints + 1,
    pendingAbilityPicks: sheet.pendingAbilityPicks + 1,
  };
}

/**
 * Gasta um ponto de atributo do nível. Físico pede a rolagem de 1d6+2 (`hpRoll`), somada ao máximo
 * e ao atual.
 */
export function spendAttributePoint(
  sheet: SdsSheet,
  attribute: (typeof SDS_ATTRIBUTES)[number],
  hpRoll?: number,
): SdsSheet {
  if (sheet.pendingAttributePoints < 1) throw new Error('Nenhum ponto de atributo pendente.');
  if (sheet.attributes[attribute] >= SDS_MAX_SCORE) throw new Error('Atributo já está no máximo.');
  const next: SdsSheet = {
    ...sheet,
    pendingAttributePoints: sheet.pendingAttributePoints - 1,
    attributes: { ...sheet.attributes, [attribute]: sheet.attributes[attribute] + 1 },
  };
  if (attribute !== 'fisico') return next;
  if (!hpRoll) throw new Error('Role 1d6+2 de PV para o novo ponto de Físico.');
  return { ...next, hpRolls: [...sheet.hpRolls, hpRoll], hp: sheet.hp + hpRoll };
}

export function addAbility(sheet: SdsSheet, key: string, maneuver = ''): SdsSheet {
  if (sheet.pendingAbilityPicks < 1) throw new Error('Nenhuma habilidade pendente.');
  const next = {
    ...sheet,
    pendingAbilityPicks: sheet.pendingAbilityPicks - 1,
    abilities: [
      ...sheet.abilities,
      { key, maneuver: sdsAbilityByKey.get(key)?.repeatable ? maneuver : '', notes: '' },
    ],
  };
  const problems = abilityIssues(next, next.abilities.length);
  if (problems.length) throw new Error(problems[0]);
  return next;
}

// ------------------------------------------------------------------- reputação e recompensa

export function reputationLabel(value: number): string {
  return value < 0 ? 'Má reputação' : value > 0 ? 'Boa reputação' : 'Sem reputação';
}

export function bountyFor(crimes: readonly { bounty: number }[]): number {
  return crimes.reduce((sum, crime) => sum + crime.bounty, 0);
}

// ---------------------------------------------------------------------------------- montaria

export interface SdsMountDerived {
  potencia: number;
  vigor: number;
  lifeMax: number;
  defense: number;
  damage: number;
}

/** Fidelidade 2 dá +1 em Potência; 4 dá +1 em Vigor (texto do livro). */
export function mountDerived(mount: SdsSheet['mount']): SdsMountDerived {
  const potencia = mount.potencia + (mount.loyalty >= 2 ? 1 : 0);
  const vigor = mount.vigor + (mount.loyalty >= 4 ? 1 : 0);
  return {
    potencia,
    vigor,
    lifeMax: mount.lifeRolls.slice(0, mount.vigor).reduce((sum, value) => sum + value, 0),
    defense: SDS_BASE_DEFENSE + vigor,
    damage: 6 + potencia,
  };
}

/** Correr, alcançar, apostar corrida: 1d6 + Potência + Montaria, alvo 7. */
export function mountSpeedBonus(sheet: SdsSheet): number {
  return (
    mountDerived(sheet.mount).potencia +
    sheet.backgrounds.montaria +
    (has(sheet, 'a-horse-with-no-name') ? 1 : 0)
  );
}

// -------------------------------------------------------------------------------------- PDJ

export interface SdsNpcStats {
  hpFormula: string;
  defense: number;
  attackBonus: number;
  actions: number;
}

/** PDJ comum: NPd6+6 PV, Defesa 5, 1d6+NP, NP ações. Importante: NPd6+15 e NP+1 ações. */
export function npcStats(np: number, important = false): SdsNpcStats {
  const level = clamp(np, 1, 6);
  return {
    hpFormula: `${level}d6+${important ? 15 : 6}`,
    defense: SDS_BASE_DEFENSE,
    attackBonus: level,
    actions: important ? level + 1 : level,
  };
}

// --------------------------------------------------------------------------------- duelo

export const SDS_POKER_HANDS = [
  'High Card',
  'One Pair',
  'Two Pair',
  'Three of a Kind',
  'Straight',
  'Flush',
  'Full House',
  'Four of a Kind',
  'Straight Flush',
  'Royal Flush',
] as const;

export const sdsPokerHandLabels: Record<(typeof SDS_POKER_HANDS)[number], string> = {
  'High Card': 'Carta alta',
  'One Pair': 'Um par',
  'Two Pair': 'Dois pares',
  'Three of a Kind': 'Trinca',
  Straight: 'Sequência',
  Flush: 'Flush (mesmo naipe)',
  'Full House': 'Full house',
  'Four of a Kind': 'Quadra',
  'Straight Flush': 'Sequência de mesmo naipe',
  'Royal Flush': 'Royal flush',
};

export interface SdsPokerHand {
  /** 0 = carta alta … 9 = royal flush. */
  category: number;
  name: (typeof SDS_POKER_HANDS)[number];
  /** Valores para desempate, do mais importante ao menos. */
  tiebreak: number[];
  cards: SdsCard[];
}

function straightHigh(ranks: number[]): number | null {
  const unique = [...new Set(ranks)].sort((a, b) => b - a);
  if (unique.includes(14)) unique.push(1); // Ás também vale 1 (A-2-3-4-5)
  for (let index = 0; index + 4 < unique.length; index += 1) {
    if (unique[index]! - unique[index + 4]! === 4) return unique[index]!;
  }
  return null;
}

function evaluateFive(cards: SdsCard[]): SdsPokerHand {
  const ranks = cards.map((card) => card.rank).sort((a, b) => b - a);
  const flush = cards.every((card) => card.suit === cards[0]!.suit);
  const high = straightHigh(ranks);
  const counts = new Map<number, number>();
  for (const rank of ranks) counts.set(rank, (counts.get(rank) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const byGroup = groups.map(([rank]) => rank);
  const shape = groups.map(([, count]) => count).join('');
  let category: number;
  let tiebreak: number[];
  if (flush && high !== null) {
    category = high === 14 ? 9 : 8;
    tiebreak = [high];
  } else if (shape === '41') {
    category = 7;
    tiebreak = byGroup;
  } else if (shape === '32') {
    category = 6;
    tiebreak = byGroup;
  } else if (flush) {
    category = 5;
    tiebreak = ranks;
  } else if (high !== null) {
    category = 4;
    tiebreak = [high];
  } else if (shape === '311') {
    category = 3;
    tiebreak = byGroup;
  } else if (shape === '221') {
    category = 2;
    tiebreak = byGroup;
  } else if (shape === '2111') {
    category = 1;
    tiebreak = byGroup;
  } else {
    category = 0;
    tiebreak = ranks;
  }
  return { category, name: SDS_POKER_HANDS[category]!, tiebreak, cards };
}

export function compareHands(a: SdsPokerHand, b: SdsPokerHand): -1 | 0 | 1 {
  if (a.category !== b.category) return a.category > b.category ? 1 : -1;
  for (let index = 0; index < Math.max(a.tiebreak.length, b.tiebreak.length); index += 1) {
    const left = a.tiebreak[index] ?? 0;
    const right = b.tiebreak[index] ?? 0;
    if (left !== right) return left > right ? 1 : -1;
  }
  return 0;
}

/** Melhor mão de 5 entre 5 a 7 cartas (2 da duelista + 5 da mesa). */
export function bestHand(cards: readonly SdsCard[]): SdsPokerHand {
  if (cards.length < 5) throw new Error('São precisas pelo menos 5 cartas.');
  let best: SdsPokerHand | null = null;
  const pick = (start: number, chosen: SdsCard[]) => {
    if (chosen.length === 5) {
      const hand = evaluateFive(chosen);
      if (!best || compareHands(hand, best) > 0) best = hand;
      return;
    }
    for (let index = start; index < cards.length; index += 1)
      pick(index + 1, [...chosen, cards[index]!]);
  };
  pick(0, []);
  return best!;
}

/** Resultado do duelo: 1 = primeira duelista vence, −1 = segunda, 0 = empate. */
export function duelWinner(
  first: readonly SdsCard[],
  second: readonly SdsCard[],
  board: readonly SdsCard[],
): { result: -1 | 0 | 1; first: SdsPokerHand; second: SdsPokerHand } {
  const a = bestHand([...first, ...board]);
  const b = bestHand([...second, ...board]);
  return { result: compareHands(a, b), first: a, second: b };
}

export interface SdsDuel {
  deck: SdsCard[];
  mine: SdsCard[];
  theirs: SdsCard[];
  board: SdsCard[];
  /** Cartas da mesa já abertas (começa com 3, o flop). */
  shown: number;
  revealed: boolean;
  /** Entrou com as 2 Cartas de Sina: pode trocá-las por cartas do baralho. */
  usedFate: boolean;
}

/** Embaralha e dá as cartas: 2 para cada duelista (ou as 2 Cartas de Sina) e 5 na mesa. */
export function startDuel(held: readonly SdsCard[], random: Random = defaultRandom): SdsDuel {
  const fate = held.length === 2 ? [...held] : [];
  const deck = shuffle(
    createDeck().filter(
      (card) => !fate.some((other) => other.rank === card.rank && other.suit === card.suit),
    ),
    random,
  );
  const mine = fate.length ? fate : deck.splice(0, 2);
  const theirs = deck.splice(0, 2);
  const board = deck.splice(0, 5);
  return { deck, mine, theirs, board, shown: 3, revealed: false, usedFate: fate.length > 0 };
}

/** Troca uma das Cartas de Sina pela próxima do baralho (só antes de revelar). */
export function swapDuelCard(duel: SdsDuel, index: number): SdsDuel {
  if (duel.revealed || !duel.usedFate || !duel.deck.length) return duel;
  const [replacement, ...rest] = duel.deck;
  return {
    ...duel,
    deck: rest,
    mine: duel.mine.map((card, position) => (position === index ? replacement! : card)),
  };
}

/** Abre a próxima carta da mesa; com as 5 abertas, revela as mãos. */
export function advanceDuel(duel: SdsDuel): SdsDuel {
  if (duel.revealed) return duel;
  return duel.shown < 5 ? { ...duel, shown: duel.shown + 1 } : { ...duel, revealed: true };
}

/** Fugir do duelo: tiro no revólver (honra ferida) e −1 permanente contra o oponente. */
export function fleeDuel(sheet: SdsSheet, opponent: string): SdsSheet {
  const name = opponent.trim() || 'Oponente do duelo';
  return sheet.dishonor.includes(name) ? sheet : { ...sheet, dishonor: [...sheet.dishonor, name] };
}

/** Recompensa do procurado a partir dos dados rolados (d6). */
export function wantedBounty(
  entry: { fixed: number } | { dice: '1d6' | '1d3' | '2d6'; times: number },
  d6Values: readonly number[],
): number {
  if ('fixed' in entry) return entry.fixed;
  const dice =
    entry.dice === '2d6'
      ? (d6Values[0] ?? 1) + (d6Values[1] ?? 1)
      : entry.dice === '1d3'
        ? d3FromD6(d6Values[0] ?? 1)
        : (d6Values[0] ?? 1);
  return dice * entry.times;
}

/**
 * Ficha final da criação: junta as compras ao rascunho (dinheiro que sobrou, equipamento, armas e
 * a montaria com a vida rolada). O site e o app usam esta mesma função.
 */
export function sdsApplyCart(sheet: SdsSheet, cart: SdsCart, backgroundPoints: number): SdsSheet {
  const derived = sdsDerived(sheet, backgroundPoints);
  const weapons = Object.entries(cart.weapons).flatMap(([key, quantity]) => {
    const weapon = SDS_WEAPONS.find((entry) => entry.key === key);
    if (!weapon) return [];
    return Array.from({ length: Math.max(0, quantity) }, (_, index) => ({
      id: `${key}-${index + 1}`,
      key,
      name: weapon.name,
      damage: weapon.damage,
      ammo: weapon.ammo,
      loaded: weapon.ammo ?? 0,
      mods: [],
      broken: false,
      notes: weapon.notes ?? '',
    }));
  });
  return {
    ...sheet,
    hp: derived.hpMax,
    moneyCents: SDS_START_MONEY_CENTS - sdsCartCents(cart),
    equipment: Object.entries(cart.items)
      .filter(([, quantity]) => quantity > 0)
      .map(([itemName, quantity]) => ({ name: itemName, quantity, notes: '' })),
    weapons,
    mount: sheet.mount.has
      ? {
          ...sheet.mount,
          life: sheet.mount.lifeRolls.reduce((sum, value) => sum + value, 0),
          loyalty: sheet.mount.name.trim() ? Math.max(1, sheet.mount.loyalty) : 0,
        }
      : { ...sheet.mount, potencia: 0, vigor: 0, lifeRolls: [], life: 0, loyalty: 0 },
  };
}
