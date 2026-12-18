/**
 * Peças do Cyberpunk RED exigidas pelo contrato `RpgSystem`: regras da campanha, condições,
 * ficha de inimigo, trilhas iniciais, licença e links oficiais.
 */
import { z } from 'zod';
import type {
  ConditionDefinition,
  ConditionDurationPreset,
  ContentLicense,
  OfficialLink,
  ResourceTemplate,
} from '../types';
import { CP_METHODS, cpMethodLabels } from './data';
import { computeCyberpunkDerived, roleSummary } from './rules';
import type { CyberpunkSheet } from './sheet';

export const CYBERPUNK_RESOURCE_KEYS = { health: 'pv', luck: 'sorte' } as const;

export function cyberpunkDefaultResources(sheet: CyberpunkSheet): ResourceTemplate[] {
  const { maxHp, stats } = computeCyberpunkDerived(sheet);
  return [
    {
      key: CYBERPUNK_RESOURCE_KEYS.health,
      label: 'Pontos de Vida',
      current: maxHp,
      max: maxHp,
      recovery: 'manual',
      display: 'health',
      sortOrder: 0,
    },
    {
      key: CYBERPUNK_RESOURCE_KEYS.luck,
      label: 'Sorte',
      current: stats.luck,
      max: stats.luck,
      // Volta inteira no começo de cada sessão (p. 129), por isso não depende de descanso.
      recovery: 'manual',
      display: 'checkboxes',
      sortOrder: 1,
    },
  ];
}

export const cyberpunkCampaignRulesSchema = z.object({
  /** Métodos de criação liberados. */
  methods: z
    .array(z.enum(CP_METHODS))
    .min(1)
    .max(CP_METHODS.length)
    .default([...CP_METHODS]),
  /** Pontos de STAT do Pacote Completo. */
  statPoints: z.number().int().min(20).max(80).default(62),
  /** Livros liberados (ids dos pacotes importados, ex.: `cyberpunk-red`). */
  sourcebooks: z.array(z.string().trim().min(1).max(80)).max(60).default([]),
});
export type CyberpunkCampaignRules = z.output<typeof cyberpunkCampaignRulesSchema>;

export const defaultCyberpunkCampaignRules = (): CyberpunkCampaignRules =>
  cyberpunkCampaignRulesSchema.parse({});
export function parseCyberpunkCampaignRules(data: unknown): CyberpunkCampaignRules {
  const parsed = cyberpunkCampaignRulesSchema.safeParse(data ?? {});
  return parsed.success ? parsed.data : defaultCyberpunkCampaignRules();
}
export function describeCyberpunkCampaignRules(rules: CyberpunkCampaignRules): string[] {
  const methods = CP_METHODS.filter((method) => rules.methods.includes(method));
  return [
    `Criação: ${methods.map((method) => cpMethodLabels[method].name).join(', ')}.`,
    ...(rules.methods.includes('completo')
      ? [`Pacote Completo com ${rules.statPoints} pontos de STAT.`]
      : []),
  ];
}

export const cyberpunkConditions: readonly ConditionDefinition[] = [
  {
    key: 'seriamente-ferido',
    label: 'Seriamente ferido',
    summary: '−2 em todas as Ações, com menos da metade dos Pontos de Vida.',
  },
  {
    key: 'mortalmente-ferido',
    label: 'Mortalmente ferido',
    summary: '−4 nas Ações, −6 no MOVE e Teste de Morte no início de cada turno.',
  },
  {
    key: 'em-chamas',
    label: 'Em chamas',
    summary: 'Sofre dano direto no fim do turno até gastar uma Ação para apagar o fogo.',
  },
  {
    key: 'agarrado',
    label: 'Agarrado',
    summary: 'Não usa a Ação de Movimento e tem −2 em todos os testes enquanto durar o agarrão.',
  },
  {
    key: 'caido',
    label: 'Caído',
    summary: 'No chão: precisa gastar uma Ação para se levantar antes de se mover.',
  },
  {
    key: 'suprimido',
    label: 'Sob supressão',
    summary: 'Falhou contra o fogo supressivo: usa o próximo movimento para buscar cobertura.',
  },
  {
    key: 'intimidado',
    label: 'Intimidado',
    summary: 'Perdeu o Enfrentamento: −2 contra quem venceu até derrotá-lo uma vez.',
  },
  {
    key: 'conectado',
    label: 'Conectado à NET',
    summary: 'Dentro de uma arquitetura: usa Ações NET e continua vulnerável no mundo físico.',
  },
  {
    key: 'inconsciente',
    label: 'Inconsciente',
    summary: 'Estabilizado a partir de um ferimento mortal ou apagado: não age.',
  },
  {
    key: 'cyberpsicose',
    label: 'Cyberpsicose',
    summary: 'Humanidade abaixo de zero: o mestre assume ou conduz as ações do personagem.',
  },
];

export const cyberpunkConditionDurations: readonly ConditionDurationPreset[] = [
  { rounds: 1, label: '1 rodada' },
  { rounds: 20, label: '20 rodadas (1 min)' },
  { rounds: null, label: 'Até ser removida' },
];
export function formatCyberpunkConditionRounds(rounds: number | null): string {
  if (rounds === null) return 'até ser removida';
  if (rounds === 20) return '20 rodadas (1 min)';
  return rounds === 1 ? '1 rodada' : `${rounds} rodadas`;
}

const short = (max: number) => z.string().trim().max(max).default('');
/** Inimigo ou aliado do mestre: só os números que entram no combate. */
export const cyberpunkStatBlockSchema = z.object({
  kind: short(160),
  hp: z.number().int().min(0).max(9999).default(35),
  spBody: z.number().int().min(0).max(40).default(7),
  spHead: z.number().int().min(0).max(40).default(7),
  ref: z.number().int().min(0).max(20).default(5),
  move: z.number().int().min(0).max(40).default(5),
  body: z.number().int().min(0).max(20).default(5),
  /** Base de Evasão (DEX + perícia), para os ataques corpo a corpo. */
  evasion: z.number().int().min(0).max(40).default(8),
  attacks: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        bonus: z.number().int().min(-10).max(40).default(10),
        damage: short(40),
        notes: short(400),
      }),
    )
    .max(20)
    .default([]),
  skills: short(2000),
  gear: short(2000),
  notes: short(8000),
});
export type CyberpunkStatBlock = z.output<typeof cyberpunkStatBlockSchema>;
export const createDefaultCyberpunkStatBlock = (): CyberpunkStatBlock =>
  cyberpunkStatBlockSchema.parse({});
export function parseCyberpunkStatBlock(data: unknown): CyberpunkStatBlock {
  const parsed = cyberpunkStatBlockSchema.safeParse(data ?? {});
  return parsed.success ? parsed.data : createDefaultCyberpunkStatBlock();
}

export const cyberpunkLicense: ContentLicense = {
  work: 'Cyberpunk RED: livro básico (mecânicas)',
  licenseName: 'Uso do exemplar do usuário (sem licença aberta)',
  licenseUrl: 'https://rtalsoriangames.com/homebrew-content-policy/',
  sourceUrl: 'https://rtalsoriangames.com/cyberpunk/',
  attribution:
    'Cyberpunk RED © R. Talsorian Games, Inc. O Codexveil implementa só as mecânicas de jogo e não é um produto oficial; ' +
    'os textos e as tabelas do livro só aparecem a partir do pacote importado do exemplar de cada usuário.',
};
export const cyberpunkOfficialLinks: readonly OfficialLink[] = [
  {
    label: 'Cyberpunk RED (R. Talsorian Games)',
    description: 'Página oficial do jogo, com livros e materiais.',
    url: 'https://rtalsoriangames.com/cyberpunk/',
    access: 'paid',
  },
];

export function summarizeCyberpunk(sheet: CyberpunkSheet) {
  return { subtitle: roleSummary(sheet), level: null };
}
