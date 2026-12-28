import { ASSIMILACAO_QUICK_GUIDE } from './assimilacao/quick-guide';
import { CP_QUICK_GUIDE } from './cyberpunk-red/quick-guide';
import { DND5E_QUICK_GUIDE } from './dnd5e/quick-guide';
import { ORDEM2_QUICK_GUIDE } from './ordem2/quick-guide';
import type { QuickGuide } from './quick-guide';
import type { SystemId } from './registry';
import { SDS_QUICK_GUIDE } from './som-das-seis/quick-guide';
import { T20_QUICK_GUIDE } from './tormenta20/quick-guide';
import { TRIANGLE_QUICK_GUIDE } from './triangle-agency/quick-guide';

/** O Guia do sistema de cada sistema (site, app e Tomo). */
export const SYSTEM_QUICK_GUIDES: Record<SystemId, QuickGuide> = {
  dnd5e: DND5E_QUICK_GUIDE,
  tormenta20: T20_QUICK_GUIDE,
  assimilacao: ASSIMILACAO_QUICK_GUIDE,
  'triangle-agency': TRIANGLE_QUICK_GUIDE,
  ordem2: ORDEM2_QUICK_GUIDE,
  'cyberpunk-red': CP_QUICK_GUIDE,
  'som-das-seis': SDS_QUICK_GUIDE,
};

export * from './quick-guide';
