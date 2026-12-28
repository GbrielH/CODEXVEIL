import { useWindowDimensions } from 'react-native';

/** A partir daqui a navegação sai do pé da tela e vira uma lateral com todos os nomes. */
export const SIDE_NAV_WIDTH = 900;
/** Largura da lateral (abas do app e destinos da campanha usam a mesma, para nada pular). */
export const SIDE_NAV_SIZE = 236;

/** Decisões de largura do app: lateral de navegação e conteúdo em duas colunas. */
export function useLayout() {
  const { width } = useWindowDimensions();
  const sideNav = width >= SIDE_NAV_WIDTH;
  return {
    sideNav,
    /** Cabe uma segunda coluna de verdade ao lado do conteúdo principal. */
    twoColumns: width >= 720,
    /** Tablet em pé: cabem os nomes embaixo dos ícones. */
    roomy: width >= 600,
  };
}
