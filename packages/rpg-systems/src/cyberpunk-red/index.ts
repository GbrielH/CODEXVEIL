/**
 * Cyberpunk RED: STATs, perícias, papéis, Humanidade, cyberware, combate e netrunning da ficha.
 * Os textos e as tabelas do livro vêm do pacote importado do exemplar do usuário
 * (`books/pack.ts`). Decisões e regras da casa em `docs/CYBERPUNK_RED.md`.
 */
import type { RpgSystem } from '../types';
import { computeCyberpunkDerived, cyberpunkInitiative, type CpDerived } from './rules';
import {
  CYBERPUNK_SHEET_VERSION,
  createDefaultCyberpunkSheet,
  cyberpunkSheetSchema,
  parseCyberpunkSheet,
  type CyberpunkSheet,
} from './sheet';
import {
  createDefaultCyberpunkStatBlock,
  cyberpunkCampaignRulesSchema,
  cyberpunkConditionDurations,
  cyberpunkConditions,
  cyberpunkDefaultResources,
  cyberpunkLicense,
  cyberpunkOfficialLinks,
  cyberpunkStatBlockSchema,
  defaultCyberpunkCampaignRules,
  describeCyberpunkCampaignRules,
  formatCyberpunkConditionRounds,
  parseCyberpunkCampaignRules,
  parseCyberpunkStatBlock,
  summarizeCyberpunk,
  type CyberpunkCampaignRules,
  type CyberpunkStatBlock,
} from './system';

export * from './books/pack';
export * from './chrome-looks';
export * from './combat-state';
export * from './creation';
export * from './rebase';
export * from './data';
export * from './effects';
export * from './help';
export * from './humanity';
export * from './market';
export * from './market-aliases';
export * from './money';
export * from './net-systems';
export * from './play';
export * from './rules';
export * from './quick-guide';
export * from './sheet';
export * from './system';
export * from './vehicle-art';
export * from './weapon-photos';
export * from './weapon-art';
export * from './creation-glossary';
export * from './vehicle-plate';
export * from './vehicles';
export * from './vessel';

export const cyberpunkRedSystem: RpgSystem<
  CyberpunkSheet,
  CpDerived,
  CyberpunkStatBlock,
  CyberpunkCampaignRules
> = {
  id: 'cyberpunk-red',
  name: 'Cyberpunk RED',
  shortName: 'CP RED',
  rulesReference: 'Cyberpunk RED: livro básico',
  sheetSchemaVersion: CYBERPUNK_SHEET_VERSION,
  license: cyberpunkLicense,
  conditions: cyberpunkConditions,
  officialLinks: cyberpunkOfficialLinks,
  conditionDurations: cyberpunkConditionDurations,
  formatConditionRounds: formatCyberpunkConditionRounds,
  sheetSchema: cyberpunkSheetSchema,
  statBlockSchema: cyberpunkStatBlockSchema,
  campaignRulesSchema: cyberpunkCampaignRulesSchema,
  defaultCampaignRules: defaultCyberpunkCampaignRules,
  parseCampaignRules: parseCyberpunkCampaignRules,
  describeCampaignRules: describeCyberpunkCampaignRules,
  createDefaultSheet: createDefaultCyberpunkSheet,
  parseSheet: parseCyberpunkSheet,
  computeDerived: computeCyberpunkDerived,
  summarize: summarizeCyberpunk,
  defaultResources: cyberpunkDefaultResources,
  createDefaultStatBlock: createDefaultCyberpunkStatBlock,
  parseStatBlock: parseCyberpunkStatBlock,
  // Sem classe de armadura: a defesa é a DV do alcance ou a Evasão, e a SP reduz o dano.
  combatDefaults: (block) => ({
    hitPoints: block.hp,
    armorClass: null,
    initiativeBonus: block.ref,
  }),
  initiativeBonus: (sheet) => cyberpunkInitiative(sheet),
};
