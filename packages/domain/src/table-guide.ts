export interface TableGuideStep {
  title: string;
  text: string;
  /** Aba da campanha onde isso fica (`''` = Visão geral). */
  tab?: { path: string; label: string };
}

/** Como usar o Codexveil na mesa (site e app). Só como usar a tela: nada da história, das criaturas nem das notas do mestre entra aqui. */
export const TABLE_GUIDE_STEPS: readonly TableGuideStep[] = [
  {
    title: 'Antes de jogar',
    text: 'Vincule um personagem à campanha. Sem ele dá para assistir, mas não para agir no seu turno.',
    tab: { path: '/personagem', label: 'Meu personagem' },
  },
  {
    title: 'Durante a sessão',
    text: 'A aba Jogo junta tudo: o mapa, a sua ficha, a ordem dos turnos e o mural de rolagens. Quando o nome destacado na ordem for o seu, é a sua vez.',
    tab: { path: '/jogo', label: 'Jogo' },
  },
  {
    title: 'Mover no mapa',
    text: 'Arraste a sua peça até o quadrado que quiser. A parte escura é o que o seu grupo ainda não descobriu.',
    tab: { path: '/mapa', label: 'Mapa' },
  },
  {
    title: 'Rolar dados',
    text: 'Escolha o dado e aperte Rolar. O resultado aparece para todos; marque “Só para o mestre” se quiser esconder dos outros jogadores. As rolagens abrem quando o mestre inicia a sessão.',
    tab: { path: '/dados', label: 'Dados' },
  },
  {
    title: 'Rever o que foi mostrado',
    text: 'Imagens, textos e pistas que o mestre mostrou ficam guardados na aba Sessão. Toque numa imagem para ampliar.',
    tab: { path: '/sessao', label: 'Sessão' },
  },
  {
    title: 'Guardar suas notas',
    text: 'Anote nomes, pistas e planos. Antes de salvar, confira quem pode ler a anotação.',
    tab: { path: '/anotacoes', label: 'Anotações' },
  },
];
