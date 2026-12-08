import { DragonLoader } from '@/components/brand/dragon-loader';

/**
 * Carregador das abas da campanha (biblioteca, mapa, jogo…), que fazem várias consultas antes de
 * aparecer: sem ele, a navegação mostrava a página em branco por alguns segundos.
 */
export default function CampaignLoading() {
  return <DragonLoader label="Abrindo a campanha…" size="lg" className="min-h-[50dvh]" />;
}
