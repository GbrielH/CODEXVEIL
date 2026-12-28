import { z } from 'zod';
import {
  SDS_ATTRIBUTES,
  SDS_BACKGROUNDS,
  SDS_WEAPON_MODS,
  type SdsAttribute,
  type SdsBackground,
} from './data';

export const SDS_SHEET_VERSION = 1;

/** Máximo por atributo e por Antecedente (a ficha tem 5 quadradinhos). */
export const SDS_MAX_SCORE = 5;
export const SDS_MAX_LEVEL = 20;

const text = (max: number) => z.string().trim().max(max).default('');
const score = z.number().int().min(0).max(SDS_MAX_SCORE).default(0);

const attributesSchema = z
  .object(
    Object.fromEntries(SDS_ATTRIBUTES.map((key) => [key, score])) as Record<
      SdsAttribute,
      typeof score
    >,
  )
  .prefault({} as never);

const backgroundsSchema = z
  .object(
    Object.fromEntries(SDS_BACKGROUNDS.map((key) => [key, score])) as Record<
      SdsBackground,
      typeof score
    >,
  )
  .prefault({} as never);

export const sdsCardSchema = z.object({
  /** 2–14 (11 = J, 12 = Q, 13 = K, 14 = Ás). */
  rank: z.number().int().min(2).max(14),
  suit: z.enum(['copas', 'espadas', 'paus', 'ouros']),
});
export type SdsCard = z.output<typeof sdsCardSchema>;

export const sdsWeaponEntrySchema = z.object({
  id: z.string().trim().min(1).max(40),
  /** Chave da tabela de armas; vazio = arma personalizada. */
  key: z.string().trim().max(40).default(''),
  name: z.string().trim().min(1).max(120),
  damage: z.string().trim().max(40).default('1d6'),
  ammo: z.number().int().min(0).max(99).nullable().default(null),
  loaded: z.number().int().min(0).max(99).default(0),
  mods: z
    .array(z.enum(SDS_WEAPON_MODS.map((mod) => mod.key) as [string, ...string[]]))
    .max(5)
    .default([]),
  broken: z.boolean().default(false),
  notes: text(1000),
});
export type SdsWeaponEntry = z.output<typeof sdsWeaponEntrySchema>;

export const sdsSheetSchema = z.object({
  schemaVersion: z.literal(SDS_SHEET_VERSION).default(SDS_SHEET_VERSION),
  level: z.number().int().min(1).max(SDS_MAX_LEVEL).default(1),
  xp: z.number().int().min(0).max(9999).default(0),
  /** Pontos de atributo/habilidade ganhos ao subir de nível e ainda não gastos (regra da casa). */
  pendingAttributePoints: z.number().int().min(0).max(20).default(0),
  pendingAbilityPicks: z.number().int().min(0).max(20).default(0),
  attributes: attributesSchema,
  backgrounds: backgroundsSchema,
  /** Rolagens de 1d6+2 de PV, uma por ponto de Físico (guardadas para recalcular o máximo). */
  hpRolls: z
    .array(z.number().int().min(3).max(8))
    .max(SDS_MAX_SCORE + 20)
    .default([]),
  hp: z.number().int().min(-99).max(999).default(6),
  /** Bônus de Defesa por item de defesa improvisado (+1 a +4). */
  defenseItem: z.number().int().min(0).max(4).default(0),
  abilities: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(60),
        /** Manobra escolhida (Another One Bites the Dust). */
        maneuver: z.string().trim().max(40).default(''),
        notes: text(2000),
      }),
    )
    .max(40)
    .default([]),
  torment: z
    .object({
      column: z.number().int().min(1).max(6).nullable().default(null),
      row: z.number().int().min(1).max(6).nullable().default(null),
      /** Texto livre (o sorteado ou um próprio). */
      text: text(300),
      redeemed: z.boolean().default(false),
    })
    .prefault({}),
  reputation: z
    .object({
      /** −1 má, 0 sem/neutra, +1 boa. */
      value: z.number().int().min(-1).max(1).default(0),
      name: text(80),
    })
    .prefault({}),
  bounty: z.number().int().min(0).max(999999).default(0),
  crimes: z.array(z.string().trim().min(1).max(80)).max(200).default([]),
  /** Dinheiro em centavos (o livro tem preços como $0,25). */
  moneyCents: z.number().int().min(-99999999).max(99999999).default(15000),
  equipment: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        quantity: z.number().int().min(1).max(999).default(1),
        notes: text(500),
      }),
    )
    .max(200)
    .default([]),
  weapons: z.array(sdsWeaponEntrySchema).max(30).default([]),
  mount: z
    .object({
      has: z.boolean().default(false),
      name: text(80),
      kind: text(40),
      potencia: score,
      vigor: score,
      /** Rolagens de 1d6+6 por ponto de Vigor. */
      lifeRolls: z.array(z.number().int().min(7).max(12)).max(10).default([]),
      life: z.number().int().min(-99).max(999).default(0),
      loyalty: z.number().int().min(0).max(4).default(0),
      items: text(2000),
      abilities: text(2000),
      /** Foto da montaria no armazenamento privado, na pasta do personagem (mesma regra do retrato). */
      imagePath: z
        .string()
        .regex(/^characters\/[0-9a-f-]{36}\/[A-Za-z0-9_-]{1,80}\.(png|jpe?g|webp)$/)
        .nullable()
        .default(null),
    })
    .prefault({}),
  fate: z
    .object({
      /** Cartas de Sina guardadas (viradas para baixo). */
      cards: z.array(sdsCardSchema).max(2).default([]),
      /** Quantas foram puxadas nesta sessão (máximo 2). */
      drawnThisSession: z.number().int().min(0).max(2).default(0),
    })
    .prefault({}),
  /** Usos por sessão/combate de habilidades (chave → usos gastos). */
  uses: z.record(z.string(), z.number().int().min(0).max(99)).default({}),
  /** Duelos perdidos por fuga: −1 em todos os testes contra esse oponente. */
  dishonor: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
  drunk: z.boolean().default(false),
  dying: z.boolean().default(false),
  appearance: text(4000),
  history: text(12000),
  notes: text(12000),
});

export type SdsSheet = z.output<typeof sdsSheetSchema>;

export function createDefaultSdsSheet(): SdsSheet {
  return sdsSheetSchema.parse({});
}

export function parseSdsSheet(data: unknown): SdsSheet {
  return sdsSheetSchema.parse(data ?? {});
}
