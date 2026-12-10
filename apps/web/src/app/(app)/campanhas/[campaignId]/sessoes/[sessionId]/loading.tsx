import { DragonLoader } from '@/components/brand/dragon-loader';

/**
 * Carregador do roteiro da sessão. O carregador da campanha não aparece ao ir da lista para a
 * sessão (o segmento `sessoes` continua o mesmo), e o roteiro faz várias consultas (blocos,
 * imagens, destaques da call): sem este carregador, a lista ficava na tela com a URL já trocada
 * até a sessão chegar, e parecia que o link não tinha aberto.
 */
export default function SessionLoading() {
  return <DragonLoader label="Abrindo a sessão…" size="lg" className="min-h-[50dvh]" />;
}
