import type { SystemId } from '@codexveil/rpg-systems';

interface SystemGuide {
  /** Para quem o sistema serve, em uma frase. */
  forWhom: string;
  /** O que o mestre precisa ter para os jogadores criarem personagens. */
  needs: string;
  /** Dá para começar hoje, sem importar livro. */
  ready: boolean;
  /** O que muda no bloco de regras do formulário. */
  rules: string;
}

export const SYSTEM_GUIDE: Record<SystemId, SystemGuide> = {
  dnd5e: {
    forWhom:
      'Bom para começar: fantasia com heróis, masmorras e magia, com criação de personagem passo a passo.',
    needs: 'Pronto para jogar com as regras gratuitas; os seus livros são opcionais.',
    ready: true,
    rules:
      'nível inicial, como sortear ou distribuir os atributos, tendências malignas e os livros',
  },
  tormenta20: {
    forWhom:
      'Para quem quer fantasia brasileira, com muitas opções de raça, classe e poder para montar o herói.',
    needs: 'Precisa do seu livro importado em Meus livros para criar personagens.',
    ready: false,
    rules: 'nível inicial, como definir os atributos e os livros liberados',
  },
  assimilacao: {
    forWhom:
      'Para mesas que gostam de terror e sobrevivência, com poucos recursos e corpos que se transformam.',
    needs: 'Dá para começar sem livro; com ele importado, as listas aparecem prontas.',
    ready: true,
    rules: 'Determinação e Experiência iniciais, limite de itens raros e os livros liberados',
  },
  'triangle-agency': {
    forWhom:
      'Para grupos que preferem história e humor estranho a combate: agentes de uma empresa que caça Anomalias.',
    needs: 'Dá para começar sem livro; com ele importado, a mesa consulta o texto completo aqui.',
    ready: true,
    rules: 'Tempo por missão, como o grupo decide conflitos, Pontos de Veto e o livro liberado',
  },
  ordem2: {
    forWhom:
      'Para quem gosta de investigação e terror com agentes contra o paranormal; é uma versão de teste.',
    needs: 'Dá para começar sem livro; os seus livros são opcionais.',
    ready: true,
    rules: 'época da história, dificuldade padrão dos testes e os livros liberados',
  },
  'cyberpunk-red': {
    forWhom:
      'Para mesas que querem ação urbana, implantes e tiroteios, com regras mais detalhadas.',
    needs: 'Precisa do seu livro importado e liberado na campanha para criar personagens.',
    ready: false,
    rules: 'métodos de criação, pontos de atributo e o livro liberado',
  },
  'som-das-seis': {
    forWhom:
      'Bom para começar: faroeste com regras curtas, resolvido com cartas de baralho e duelos.',
    needs: 'Pronto para jogar: as regras já vêm completas no Codexveil.',
    ready: true,
    rules: 'tom da história, pontos de Antecedentes, experiência por nível e temas proibidos',
  },
};
