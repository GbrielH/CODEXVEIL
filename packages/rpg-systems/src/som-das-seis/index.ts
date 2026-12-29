import type { RpgSystem } from '../types';
import { sdsDerived, type SdsDerived } from './rules';
import {
  SDS_SHEET_VERSION,
  createDefaultSdsSheet,
  parseSdsSheet,
  sdsSheetSchema,
  type SdsSheet,
} from './sheet';
import {
  createDefaultSdsStatBlock,
  defaultSdsCampaignRules,
  describeSdsCampaignRules,
  formatSdsConditionRounds,
  parseSdsCampaignRules,
  parseSdsStatBlock,
  sdsCampaignRulesSchema,
  sdsConditionDurations,
  sdsConditions,
  sdsDefaultResources,
  sdsLicense,
  sdsOfficialLinks,
  sdsStatBlockSchema,
  summarizeSds,
  type SdsCampaignRules,
  type SdsStatBlock,
} from './system';

export * from './camp';
export * from './data';
export * from './help';
export * from './rules';
export * from './sheet';
export * from './system';

export const somDasSeisSystem: RpgSystem<SdsSheet, SdsDerived, SdsStatBlock, SdsCampaignRules> = {
  id: 'som-das-seis',
  name: 'O Som das Seis',
  shortName: 'Som das Seis',
  rulesReference: 'Livro de Ramon Mineiro, CC BY-SA 4.0',
  sheetSchemaVersion: SDS_SHEET_VERSION,
  license: sdsLicense,
  conditions: sdsConditions,
  officialLinks: sdsOfficialLinks,
  conditionDurations: sdsConditionDurations,
  formatConditionRounds: formatSdsConditionRounds,
  sheetSchema: sdsSheetSchema,
  statBlockSchema: sdsStatBlockSchema,
  campaignRulesSchema: sdsCampaignRulesSchema,
  defaultCampaignRules: defaultSdsCampaignRules,
  parseCampaignRules: parseSdsCampaignRules,
  describeCampaignRules: describeSdsCampaignRules,
  createDefaultSheet: createDefaultSdsSheet,
  parseSheet: parseSdsSheet,
  computeDerived: (sheet) => sdsDerived(sheet),
  summarize: summarizeSds,
  defaultResources: sdsDefaultResources,
  createDefaultStatBlock: createDefaultSdsStatBlock,
  parseStatBlock: parseSdsStatBlock,
  combatDefaults: (block) => ({
    hitPoints: block.hp,
    armorClass: block.defense,
    initiativeBonus: block.np,
  }),
  initiativeBonus: (sheet) => sdsDerived(sheet).initiative,
};
