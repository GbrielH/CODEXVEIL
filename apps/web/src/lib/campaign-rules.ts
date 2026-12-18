/**
 * Leitura das regras de criação de personagens enviadas pelos formulários de campanha.
 * Cada sistema de RPG tem seus campos; o conteúdo é validado pelo módulo do sistema.
 */
import { findSystem } from '@codexveil/rpg-systems';
import type { FieldErrors } from '@codexveil/validation';

/** Campos do formulário (prefixo `rules.`) convertidos no formato do sistema. */
function rawRules(systemId: string, formData: FormData): Record<string, unknown> {
  switch (systemId) {
    case 'dnd5e':
      return {
        startingLevel: Number(formData.get('rules.startingLevel') ?? 1),
        abilityScoreMethods: formData.getAll('rules.abilityScoreMethods').map(String),
        allowEvilAlignments: formData.get('rules.allowEvilAlignments') === 'on',
        sourcebooks:
          formData.get('rules.sourcebookMode') === 'expanded'
            ? formData.getAll('rules.sourcebooks').map(String)
            : [],
      };
    case 'tormenta20':
      return {
        startingLevel: Number(formData.get('rules.startingLevel') ?? 1),
        attributeMethods: formData.getAll('rules.attributeMethods').map(String),
        sourcebooks: formData.getAll('rules.sourcebooks').map(String),
      };
    case 'assimilacao':
      return {
        startingDetermination: Number(formData.get('rules.startingDetermination') ?? 9),
        startingExperience: Number(formData.get('rules.startingExperience') ?? 7),
        scarcityCap: Number(formData.get('rules.scarcityCap') ?? 2),
        sourcebooks: formData.getAll('rules.sourcebooks').map(String),
      };
    case 'ordem2':
      return {
        setting: formData.get('rules.setting') === 'medieval' ? 'medieval' : 'moderno',
        defaultDc: Number(formData.get('rules.defaultDc') ?? 7),
        sourcebooks: formData.getAll('rules.sourcebooks').map(String),
      };
    case 'cyberpunk-red':
      return {
        methods: formData.getAll('rules.methods').map(String),
        statPoints: Number(formData.get('rules.statPoints') ?? 62),
        sourcebooks: formData.getAll('rules.sourcebooks').map(String),
      };
    case 'triangle-agency': {
      const conflictResolution = formData.get('rules.conflictResolution');
      return {
        timePerMission: Number(formData.get('rules.timePerMission') ?? 1),
        conflictResolution: typeof conflictResolution === 'string' ? conflictResolution : 'dice',
        vetoPoints: formData.get('rules.vetoPoints') === 'on',
        sourcebooks: formData.getAll('rules.sourcebooks').map(String),
      };
    }
    case 'som-das-seis': {
      const tone = formData.get('rules.tone');
      const text = (key: string) => {
        const value = formData.get(key);
        return typeof value === 'string' ? value : '';
      };
      return {
        backgroundPoints: formData.get('rules.backgroundPoints') === '5' ? 5 : 4,
        xpPerLevel: Number(formData.get('rules.xpPerLevel') ?? 10),
        extraXpQuestions: text('rules.extraXpQuestions')
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
        tone: typeof tone === 'string' ? tone : 'combinar',
        lines: text('rules.lines'),
      };
    }
    default:
      return {};
  }
}

export type RulesResult =
  { ok: true; rules: Record<string, unknown> } | { ok: false; fieldErrors: FieldErrors };

export function readCampaignRules(systemId: string, formData: FormData): RulesResult {
  const system = findSystem(systemId);
  if (!system) return { ok: true, rules: {} };
  const parsed = system.campaignRulesSchema.safeParse(rawRules(systemId, formData));
  if (parsed.success) return { ok: true, rules: parsed.data as Record<string, unknown> };
  const fieldErrors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const key = `rules.${issue.path.map(String).join('.')}`;
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false, fieldErrors };
}
