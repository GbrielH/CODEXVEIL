import { z } from 'zod';
import type {
  ConditionDefinition,
  ConditionDurationPreset,
  ContentLicense,
  OfficialLink,
  ResourceTemplate,
} from '../types';
import { SDS_XP_QUESTIONS } from './data';
import { sdsDerived } from './rules';
import type { SdsSheet } from './sheet';

export const SDS_CREDIT =
  'O Som das Seis — um RPG de aventuras no Velho Oeste, de Ramon Mineiro (autoria, texto, design e regras). Regras sob Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional (CC BY-SA 4.0). O Codexveil adapta as regras com crédito ao autor; nenhuma arte do livro é usada.';

export const sdsLicense: ContentLicense = {
  work: 'O Som das Seis — um RPG de aventuras no Velho Oeste (Ramon Mineiro)',
  licenseName: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br',
  sourceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br',
  attribution: SDS_CREDIT,
};

export const sdsOfficialLinks: readonly OfficialLink[] = [
  {
    label: 'Licença CC BY-SA 4.0',
    description:
      'As regras de O Som das Seis, de Ramon Mineiro, podem ser usadas e adaptadas com crédito ao autor e compartilhadas pela mesma licença.',
    url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br',
    access: 'free',
  },
];

/**
 * Aviso de consentimento do livro: o período tem temas sensíveis (escravidão, massacre dos povos
 * nativos, poucas mulheres, diversidade pouco documentada).
 */
export const SDS_CONSENT_NOTICE = [
  'O Velho Oeste foi um período violento: a escravidão tinha acabado, mas a vida das pessoas pretas seguia duríssima; os povos nativos foram massacrados; havia poucas mulheres e a diversidade LGBTQIA+ é pouco documentada.',
  'Trazer esses temas para a mesa exige o consentimento de TODAS as pessoas. Decidam juntos o estilo (mais pesado, como Django Livre, ou mais galhofa, como um faroeste espaguete) e a leveza.',
  'Se alguém não estiver confortável, parem o jogo na hora e acolham, sem pedir motivos. RPG é para todo mundo — e não seja babaca.',
] as const;

export const SDS_TONES = ['combinar', 'espaguete', 'pesado'] as const;
export const sdsToneLabels: Record<(typeof SDS_TONES)[number], string> = {
  combinar: 'A combinar na primeira sessão',
  espaguete: 'Leve e galhofa (faroeste espaguete)',
  pesado: 'Pesado e realista (estilo Django Livre)',
};

export const sdsCampaignRulesSchema = z.object({
  /** Pontos de Antecedentes na criação, além do Intelecto (texto: 4; resumo da p. 47: 5). */
  backgroundPoints: z.union([z.literal(4), z.literal(5)]).default(4),
  /** Regra da casa: XP por nível (o livro não tem tabela). */
  xpPerLevel: z.number().int().min(1).max(100).default(10),
  /** Perguntas extras de XP combinadas pela mesa. */
  extraXpQuestions: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  tone: z.enum(SDS_TONES).default('combinar'),
  /** Temas fora da mesa (linhas) combinados por todos. */
  lines: z.string().trim().max(2000).default(''),
});
export type SdsCampaignRules = z.output<typeof sdsCampaignRulesSchema>;

export const defaultSdsCampaignRules = (): SdsCampaignRules => sdsCampaignRulesSchema.parse({});

export function parseSdsCampaignRules(data: unknown): SdsCampaignRules {
  const parsed = sdsCampaignRulesSchema.safeParse(data ?? {});
  return parsed.success ? parsed.data : defaultSdsCampaignRules();
}

export function describeSdsCampaignRules(rules: SdsCampaignRules): string[] {
  return [
    `${rules.backgroundPoints} pontos de Antecedentes na criação (+1 por Intelecto)`,
    `${rules.xpPerLevel} XP por nível (regra da casa)`,
    `Tom: ${sdsToneLabels[rules.tone]}`,
    ...(rules.extraXpQuestions.length
      ? [`${SDS_XP_QUESTIONS.length + rules.extraXpQuestions.length} perguntas de XP`]
      : []),
  ];
}

export const sdsStatBlockSchema = z.object({
  /** Nível de Poder (1–6). */
  np: z.number().int().min(1).max(6).default(1),
  important: z.boolean().default(false),
  hp: z.number().int().min(1).max(999).default(9),
  defense: z.number().int().min(0).max(20).default(5),
  actions: z.number().int().min(1).max(10).default(1),
  damage: z.string().trim().max(40).default('1d6'),
  abilities: z.string().trim().max(4000).default(''),
  notes: z.string().trim().max(8000).default(''),
});
export type SdsStatBlock = z.output<typeof sdsStatBlockSchema>;

export const createDefaultSdsStatBlock = (): SdsStatBlock => sdsStatBlockSchema.parse({});
export const parseSdsStatBlock = (data: unknown): SdsStatBlock =>
  sdsStatBlockSchema.parse(data ?? {});

export function sdsDefaultResources(sheet: SdsSheet): ResourceTemplate[] {
  const derived = sdsDerived(sheet);
  return [
    {
      key: 'hp',
      label: 'Pontos de Vida',
      current: sheet.hp,
      max: derived.hpMax,
      recovery: 'manual',
      display: 'health',
      sortOrder: 10,
    },
    {
      key: 'fate_cards',
      label: 'Cartas de Sina (sessão)',
      current: sheet.fate.cards.length,
      max: 2,
      recovery: 'manual',
      display: 'checkboxes',
      sortOrder: 20,
    },
  ];
}

export function summarizeSds(sheet: SdsSheet) {
  const torment = sheet.torment.text ? ` · ${sheet.torment.text}` : '';
  const reputation = sheet.reputation.name ? ` · “${sheet.reputation.name}”` : '';
  return { subtitle: `Pistoleira nível ${sheet.level}${torment}${reputation}`, level: sheet.level };
}

export const sdsConditions: readonly ConditionDefinition[] = [
  {
    key: 'beira-da-morte',
    label: 'À beira da morte',
    summary: 'PV 0: role o último dado; 1 ou 6 volta no turno seguinte com 1 PV.',
  },
  {
    key: 'surpresa',
    label: 'Pega de surpresa',
    summary: '−2 na Defesa no primeiro ataque que receber.',
  },
  {
    key: 'caida',
    label: 'Caída',
    summary: 'Gasta ações para levantar (Rasteira: 1 ação; falha crítica: 2 ações).',
  },
  { key: 'abatida', label: 'Abatida', summary: 'Perde o próximo turno para se recompor.' },
  {
    key: 'desarmada',
    label: 'Desarmada',
    summary: 'Não pode mais atirar com aquela arma.',
  },
  {
    key: 'guarda-aberta',
    label: 'Guarda aberta',
    summary: '+1 para os inimigos contra ela até o fim do combate.',
  },
  {
    key: 'bebada',
    label: 'Bêbada',
    summary:
      '+1 na Defesa; −1 nos ataques e nos testes de Antecedente (a Juíza pode dar bônus em Coragem).',
  },
  {
    key: 'envenenada',
    label: 'Envenenada',
    summary: 'Falhou no teste de Físico (alvo 7): precisa de remédio ou tratamento.',
  },
  {
    key: 'cobertura-parcial',
    label: 'Cobertura parcial',
    summary: '+1 na Defesa.',
  },
  {
    key: 'cobertura-completa',
    label: 'Cobertura completa',
    summary: '+2 na Defesa.',
  },
];

export const sdsConditionDurations: readonly ConditionDurationPreset[] = [
  { rounds: 1, label: '1 turno' },
  { rounds: null, label: 'até ser removida' },
];

export const formatSdsConditionRounds = (rounds: number | null): string =>
  rounds === null ? 'até ser removida' : rounds === 1 ? '1 turno' : `${rounds} turnos`;
