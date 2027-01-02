/**
 * Ficha de personagem do Cyberpunk RED, gravada como JSON em `characters.sheet`.
 *
 * Os Pontos de Vida e a Sorte são trilhas (`defaultResources`), para aparecerem no combate e na
 * sessão. A Humanidade fica aqui porque muda a EMP, e a EMP muda os testes.
 */
import { z } from 'zod';
import { cpWeaponSchema } from './books/pack';
import {
  CP_CYBERWARE_GROUPS,
  CP_GEAR_TYPES,
  CP_MEDTECH_OPTIONS,
  CP_METHODS,
  CP_ROLES,
  CP_SKILL_KEYS,
  CP_SOLO_OPTIONS,
  CP_STATS,
  CP_TECH_OPTIONS,
  type CpStat,
} from './data';
import { CP_PLATE, CP_VEHICLE_EMBLEMS, plateOf } from './vehicle-plate';

export const CYBERPUNK_SHEET_VERSION = 1;

const text = (max: number) => z.string().trim().max(max).default('');
const count = (max: number, start = 0) => z.number().int().min(0).max(max).default(start);
const points = <T extends string>(keys: readonly T[], max: number) =>
  z
    .object(
      Object.fromEntries(keys.map((key) => [key, count(max)])) as Record<
        T,
        z.ZodDefault<z.ZodNumber>
      >,
    )
    .prefault({} as never);

export const CP_QUALITIES = ['ruim', 'padrao', 'excelente'] as const;
export type CpQuality = (typeof CP_QUALITIES)[number];
export const cpQualityLabels: Record<CpQuality, string> = {
  ruim: 'Má qualidade',
  padrao: 'Padrão',
  excelente: 'Excelente',
};

const weapon = cpWeaponSchema.extend({
  name: z.string().trim().min(1).max(160),
  key: text(80),
  quality: z.enum(CP_QUALITIES).default('padrao'),
  loaded: count(999),
  /** `id` do cyberbraço em que a arma está embutida ('' = na mão ou no coldre). */
  host: text(40),
  notes: text(1000),
});

const armorPiece = z
  .object({
    name: z.string().trim().min(1).max(160),
    sp: count(40),
    maxSp: count(40),
    penalty: count(10),
  })
  .nullable()
  .default(null);

const cyberware = z.object({
  /** Identifica a peça dentro da ficha (para ligar as opções à base em que estão). */
  id: z.string().trim().min(1).max(40),
  key: text(80),
  name: z.string().trim().min(1).max(160),
  group: z.enum(CP_CYBERWARE_GROUPS).default('fashionware'),
  /** Classe médica (p. 227): substituto sem espaços, sem perda de Humanidade e sem opções. */
  grade: z.enum(['comum', 'medica']).default('comum'),
  humanityLost: count(200),
  /** A projeção pública informa apenas se houve custo. */
  costsHumanity: z.boolean().nullish(),
  /**
   * Só na gravação do jogador: o dado da perda ("2d6", "1d6/2"). O banco rola, guarda o número
   * onde só o mestre lê e apaga este campo (`docs/DATABASE.md`).
   */
  humanityDice: z
    .string()
    .regex(/^\d{1,2}d\d{1,2}(\/2)?$/)
    .optional(),
  gives: count(20),
  uses: count(20),
  base: text(80),
  paired: z.boolean().default(false),
  flesh: z.boolean().default(false),
  /** `id` da peça em que está instalada ('' = direto no corpo). */
  host: text(40),
  /** Perícia do Chip de Habilidade. */
  skill: text(40),
  /** Blindagem implantada. */
  sp: count(40),
  maxSp: count(40),
  /** Efeito ligado agora (Sandevistan). */
  active: z.boolean().default(false),
  /** Lado do corpo de membros e olhos ('' = não se aplica ou não anotado). */
  side: z.enum(['', 'esquerdo', 'direito']).default(''),
  weapon: cpWeaponSchema.optional(),
  text: text(2000),
});
export type CpCyberware = z.output<typeof cyberware>;

/** Aparência que o dono escolheu. Só visual: nunca muda números, combate nem movimento. */
const vehicleLook = z.object({
  /** Cor da lataria em `#rrggbb`; vazio é a cor de fábrica. */
  color: z
    .string()
    .regex(/^(#[0-9a-f]{6})?$/i)
    .catch('')
    .default(''),
  emblem: z
    .enum(['', ...CP_VEHICLE_EMBLEMS])
    .catch('')
    .default(''),
  /** Descaracterizado: sem marca nem emblema, para não chamar atenção. */
  plain: z.boolean().catch(false).default(false),
});
export type CpVehicleLook = z.output<typeof vehicleLook>;

const vehicleShape = z.object({
  /** Identifica o veículo na ficha: é por ele que se transfere e se troca a foto. */
  id: z.string().trim().min(1).max(60),
  key: text(80),
  /** Nome do modelo: fixo depois de criado. */
  name: z.string().trim().min(1).max(160),
  /** Como o dono chama o veículo; não substitui o nome do modelo. */
  nickname: text(60),
  cost: count(10_000_000),
  notes: text(2000),
  /** Foto no bucket `campaign-media`; o caminho segue o mesmo quando o veículo muda de dono. */
  image: z
    .string()
    .regex(/^(characters\/[0-9a-f-]{36}\/veiculo-[\w.-]{1,120})?$/)
    .catch('')
    .default(''),
  /** Placa do veículo. Só muda pelo serviço de troca (`changePlate`). */
  plate: z.string().regex(CP_PLATE).or(z.literal('')).catch('').default(''),
  /** Placas que ele já teve, da mais antiga à mais nova. */
  plates: z
    .array(z.object({ plate: z.string().max(20), at: z.string().max(40), cost: count(10_000_000) }))
    .max(50)
    .catch([])
    .default([]),
  look: vehicleLook.prefault({}).catch({ color: '', emblem: '', plain: false }),
});
/** Veículo de antes das placas: a leitura dá sempre a mesma, e a próxima gravação a guarda. */
const vehicle = vehicleShape.transform((item) =>
  item.plate ? item : { ...item, plate: plateOf(item) },
);
export type CpVehicle = z.output<typeof vehicle>;
export const CP_MAX_VEHICLES = 40;

const sheetShape = z.object({
  schemaVersion: z.literal(CYBERPUNK_SHEET_VERSION).default(CYBERPUNK_SHEET_VERSION),
  identity: z
    .object({
      method: z.enum(CP_METHODS).default('completo'),
      age: text(40),
      origin: text(200),
      appearance: text(8000),
      personality: text(8000),
      backstory: text(20000),
    })
    .prefault({}),
  /** O primeiro é o papel principal; os outros vêm da multiclasse. */
  roles: z
    .array(z.object({ role: z.enum(CP_ROLES), rank: z.number().int().min(1).max(10).default(4) }))
    .min(1)
    .max(10)
    .default([{ role: 'solo', rank: 4 }]),
  abilities: z
    .object({
      solo: points(CP_SOLO_OPTIONS, 10),
      tech: points(CP_TECH_OPTIONS, 10),
      medtech: points(CP_MEDTECH_OPTIONS, 10),
      /** Equipe do Exec, Reforços, contatos do Fixer, veículos da família do Nômade etc. */
      notes: text(8000),
    })
    .prefault({}),
  stats: z
    .object(
      Object.fromEntries(
        CP_STATS.map((key) => [key, z.number().int().min(0).max(14).default(5)]),
      ) as Record<CpStat, z.ZodDefault<z.ZodNumber>>,
    )
    .prefault({} as never),
  skills: z
    .array(
      z.object({
        skill: z.enum(CP_SKILL_KEYS),
        level: count(10),
        specialty: text(80),
      }),
    )
    .max(120)
    .default([]),
  /** Humanidade atual e perda permanente do máximo fora do cyberware instalado. */
  humanity: z
    .object({
      current: z.number().int().min(-200).max(200).default(50),
      permanentLoss: count(100),
      /**
       * Máxima definida à mão pelo mestre: vale no lugar do cálculo do livro. `null` ou ausente =
       * cálculo. Só o mestre lê (fica em `character_secrets`, como os outros números).
       */
      maxOverride: z.number().int().min(0).max(200).nullish(),
      /** Ajustes manuais do mestre (o mais novo primeiro). Só a vista do mestre mostra. */
      log: z
        .array(
          z.object({
            at: z.string().max(40),
            text: z.string().trim().max(300),
          }),
        )
        .max(40)
        .default([]),
      /**
       * Ficha sem os números (a que o jogador recebe): `current` vem arredondado para a dezena, que é
       * a EMP que ele já vê, e a faixa da frase vem pronta. O valor exato só o mestre lê.
       */
      masked: z.boolean().optional(),
      band: z.number().int().min(0).max(5).optional(),
      /** A terapia ainda tem o que devolver (para o jogador não pagar à toa). */
      healable: z.boolean().optional(),
      /** Conta as mudanças escondidas, para a versão da ficha andar junto. */
      rev: z.number().int().min(0).optional(),
      /** Ficha completa, lida pelo mestre: a gravação substitui os números guardados. */
      full: z.boolean().optional(),
      /** Pedido de terapia do jogador: o banco rola e soma. */
      therapy: z.enum(['padrao', 'extrema']).optional(),
    })
    .prefault({}),
  cyberware: z.array(cyberware).max(80).default([]),
  armor: z
    .object({
      body: armorPiece,
      head: armorPiece,
      shield: z
        .object({ name: z.string().trim().min(1).max(160), hp: count(200), maxHp: count(200) })
        .nullable()
        .default(null),
    })
    .prefault({}),
  weapons: z.array(weapon).max(40).default([]),
  injuries: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        location: z.enum(['body', 'head']).default('body'),
        text: text(2000),
        treatment: text(400),
        /** Reparo rápido: o efeito some até o fim do dia. */
        quickFixed: z.boolean().default(false),
      }),
    )
    .max(40)
    .default([]),
  /** Penalidade acumulada do Teste de Morte. */
  deathPenalty: count(20),
  stabilized: z.boolean().default(false),
  netrunning: z
    .object({
      deckName: text(120),
      /** Chave do deck no catálogo do livro ('' = deck antigo, só com o nome). */
      deckKey: text(80),
      deckSlots: count(20),
      programs: z
        .array(
          z.object({
            key: text(80),
            name: z.string().trim().min(1).max(160),
            class: text(80),
            slots: z.number().int().min(0).max(9).default(1),
            atk: count(40),
            def: count(40),
            rez: count(200),
            maxRez: count(200),
            active: z.boolean().default(false),
            text: text(2000),
          }),
        )
        .max(40)
        .default([]),
    })
    .prefault({}),
  inventory: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        key: text(80),
        type: z.enum(CP_GEAR_TYPES).default('gear'),
        quantity: z.number().int().min(0).max(100000).default(1),
        cost: count(10_000_000),
        notes: text(1000),
      }),
    )
    .max(200)
    .default([]),
  money: z.number().int().min(-10_000_000).max(1_000_000_000).default(0),
  /**
   * Só na gravação: do que é a mudança no dinheiro. O banco passa para o histórico
   * (`character_money_log`) e apaga o campo. Quem escreve é `logMoneyChange`.
   */
  moneyNote: z
    .object({ text: z.string().trim().max(200), amount: z.number().int() })
    .optional()
    .catch(undefined),
  // Ausência significa que o saldo não veio na leitura.
  improvementPoints: z.number().int().min(0).max(1_000_000).optional(),
  reputation: count(10),
  lifestyle: text(200),
  housing: text(200),
  lifepath: z
    .array(z.object({ title: z.string().trim().min(1).max(200), text: text(1000) }))
    .max(80)
    .default([]),
  notes: text(20000),
  vehicles: z.array(vehicle).max(CP_MAX_VEHICLES).default([]),
  /**
   * Corpo projetado (Receptáculo) em uso: escrito pelo mestre ao transferir o corpo. O registro com a
   * ficha de antes, que permite desfazer, fica em `body_transfers`.
   */
  vessel: z
    .object({
      name: z.string().trim().min(1).max(160),
      at: z.string().max(40).default(''),
      /** Quanto o corpo projetado soma ao limite de Humanidade, além da EMP do jogador. */
      humanityBonus: count(100),
    })
    .nullable()
    .default(null),
});

/** Valida as duas listas antes de gravar uma mudança de equipamento. */
export const cyberpunkGearSchema = sheetShape.pick({ weapons: true, inventory: true });

/** Antes de 21/12/2026 o veículo comprado caía no inventário; aqui ele passa para `vehicles`. */
function liftVehicles(sheet: z.output<typeof sheetShape>): z.output<typeof sheetShape> {
  if (!sheet.inventory.some((item) => item.type === 'vehicle')) return sheet;
  const vehicles = [...sheet.vehicles];
  const taken = new Set(vehicles.map((item) => item.id));
  const inventory = sheet.inventory.flatMap((item) => {
    if (item.type !== 'vehicle') return [item];
    let left = item.quantity;
    for (; left > 0 && vehicles.length < CP_MAX_VEHICLES; left -= 1) {
      // Id previsível: a ficha lida duas vezes sem gravar dá o mesmo veículo.
      let number = 1;
      const base = `inv-${item.key || 'veiculo'}`.slice(0, 50);
      while (taken.has(`${base}-${number}`)) number += 1;
      const id = `${base}-${number}`;
      taken.add(id);
      const { key, name, cost, notes } = item;
      vehicles.push(vehicle.parse({ id, key, name, cost, notes }));
    }
    return left > 0 ? [{ ...item, quantity: left }] : [];
  });
  return { ...sheet, inventory, vehicles };
}

export const cyberpunkSheetSchema = sheetShape.transform((input): z.output<typeof sheetShape> => {
  const sheet = liftVehicles(input);
  if (!sheet.humanity.masked) return sheet;
  return {
    ...sheet,
    vessel: null,
    cyberware: sheet.cyberware.map(({ humanityDice: _dice, ...piece }) => ({
      ...piece,
      // Sinal usado pelos selos e pelo teto. O valor real permanece no banco.
      humanityLost: (piece.costsHumanity ?? piece.humanityLost > 0) ? 1 : 0,
    })),
  };
});
export type CyberpunkSheet = z.output<typeof cyberpunkSheetSchema>;
export type CpWeapon = CyberpunkSheet['weapons'][number];

export function createDefaultCyberpunkSheet(): CyberpunkSheet {
  return cyberpunkSheetSchema.parse({});
}
export function parseCyberpunkSheet(data: unknown): CyberpunkSheet {
  return cyberpunkSheetSchema.parse(data ?? {});
}
