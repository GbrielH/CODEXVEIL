/** Ações do Tomo: o esquema e a leitura ficam em `@codexveil/validation` (site e app usam). */
export {
  tomoActionSchema,
  extractTomoActions,
  describeTomoAction,
  tomoActionsPrompt,
  type TomoAction,
} from '@codexveil/validation';

/** Ações que só funcionam com uma campanha aberta (as que o executor recusa sem ela). */
const CAMPAIGN_ACTIONS = new Set<string>([
  'criar_anotacao',
  'criar_criatura',
  'criar_encontro',
  'bloco_no_roteiro',
  'editar_bloco_roteiro',
  'criar_mapa',
  'criar_item',
  'criar_sessao',
  'nota_na_sessao',
  'criar_quadro',
]);

export function tomoActionNeedsCampaign(action: { acao: string }): boolean {
  return CAMPAIGN_ACTIONS.has(action.acao);
}
