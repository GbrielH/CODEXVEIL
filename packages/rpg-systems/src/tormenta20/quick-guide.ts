import type { QuickGuide } from '../quick-guide';

export const T20_QUICK_GUIDE: QuickGuide = {
  source: 'Tormenta20 — Edição Jogo do Ano',
  examples: 'flanquear, sangramento, engenhocas',
  cards: [
    {
      key: 'testes',
      section: 'testes',
      title: 'Como fazer um teste',
      summary: 'O que rolar, quanto precisa tirar e como ajudar um colega.',
      tags: 'dados rolar d20 perícia atributo dificuldade CD sucesso falha crítica vantagem desvantagem ajudar treinamento',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '1d20 + perícia', label: 'quando há uma perícia para a tarefa' },
            { value: '1d20 + atributo', label: 'quando nenhuma perícia se aplica' },
            { value: '20 natural', label: 'sucesso automático' },
            { value: '1 natural', label: 'falha automática' },
          ],
        },
        {
          type: 'passos',
          items: [
            'Diga o que quer fazer. O mestre indica o que usar e a dificuldade (CD), o número a alcançar.',
            'Role um dado de 20 faces (1d20) e some o valor da perícia ou do atributo na ficha.',
            'Igualou ou passou da CD? Conseguiu. Abaixo dela, falhou. O 1 e o 20 naturais são os números no dado antes de somar qualquer coisa.',
          ],
        },
        {
          type: 'tabela',
          title: 'Exemplos de dificuldade',
          head: ['Tarefa', 'Perícia', 'CD'],
          rows: [
            ['Nadar em água calma', 'Atletismo', '10'],
            ['Estancar um sangramento', 'Cura', '15'],
            ['Escapar de uma rede', 'Acrobacia', '20'],
            ['Acalmar um animal nervoso', 'Adestramento', '25'],
            ['Escapar de algemas', 'Acrobacia', '30'],
          ],
        },
        {
          type: 'lista',
          title: 'De onde vem o valor da perícia',
          items: [
            'Some metade do nível, arredondada para baixo, e o atributo da perícia.',
            'Se tiver treinamento, some +2 do 1º ao 6º nível, +4 do 7º ao 14º ou +6 a partir do 15º.',
            'Aplique os outros bônus e penalidades. Se usou o total da ficha, não some tudo de novo.',
            'Algumas perícias, como Ladinagem, exigem treinamento até para tentar.',
          ],
        },
        {
          type: 'lista',
          title: 'Quando a situação muda',
          items: [
            'Uma facilidade pode dar +2 ou mais. Um obstáculo pode tirar 2 ou mais.',
            'Alguns poderes permitem rolar dois dados e ficar com o melhor. Só faça isso quando o efeito permitir.',
            'Se puder repetir uma rolagem, decida antes de saber se passou. Fique com o segundo resultado, mesmo que seja pior.',
            'Em uma disputa, vence o maior total. No empate, vence o maior bônus. Se ainda empatar, rolem de novo.',
          ],
        },
        {
          type: 'tabela',
          title: 'Ajudar um colega',
          head: ['Seu resultado', 'Bônus para quem faz a tarefa'],
          rows: [
            ['Abaixo de 10', 'Nenhum'],
            ['10 a 19', '+1'],
            ['20 a 29', '+2'],
            ['30 a 39', '+3'],
          ],
          note: 'Cada ajudante usa uma perícia que faça sentido. O bônus aumenta em +1 a cada 10 pontos acima de 10. Nem toda tarefa aceita ajuda.',
        },
        {
          type: 'lista',
          title: 'Quando dá para dispensar o dado',
          items: [
            'Se o bônus sozinho alcança a CD, você pode aceitar o sucesso mínimo.',
            'Sem pressão, pode usar 10 no lugar do dado.',
            'Sem pressão nem consequência por falhar, pode usar 20 gastando vinte vezes o tempo normal.',
          ],
        },
      ],
    },
    {
      key: 'turno',
      section: 'combate',
      title: 'O que fazer no seu turno',
      summary: 'Como entrar na ordem de iniciativa e escolher suas ações.',
      tags: 'iniciativa rodada combate ação padrão movimento completa livre reação surpresa preparar levantar sacar',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '1d20 + Iniciativa', label: 'ordem de quem age' },
            { value: '6 segundos', label: 'duração aproximada de uma rodada' },
            { value: '1,5 m', label: 'um quadrado no mapa' },
          ],
        },
        {
          type: 'passos',
          title: 'No começo do combate',
          items: [
            'Role Iniciativa. O maior total age primeiro. No empate, compare o valor da perícia. Se continuar empatado, role de novo entre os empatados.',
            'Se não percebeu os inimigos, começa surpreendido. Fica desprevenido e perde as ações da primeira rodada.',
            'Quando todos tiverem sua vez, começa outra rodada na mesma ordem.',
          ],
        },
        {
          type: 'tabela',
          title: 'Escolha uma combinação por turno',
          head: ['Ações', 'Exemplo'],
          rows: [
            ['1 padrão e 1 de movimento', 'Andar e atacar, em qualquer ordem'],
            ['2 de movimento', 'Levantar e sacar uma espada'],
            ['1 completa', 'Correr ou fazer uma investida'],
          ],
          note: 'Você pode trocar a ação padrão por movimento. Duas ações de movimento não viram duas ações padrão.',
        },
        {
          type: 'tabela',
          title: 'Ações comuns',
          head: ['Tipo', 'O que dá para fazer'],
          rows: [
            ['Padrão', 'Atacar, beber uma poção ou lançar a maioria das magias'],
            ['Movimento', 'Andar até seu deslocamento, levantar ou mirar'],
            ['Movimento', 'Sacar ou guardar um item, abrir uma porta'],
            ['Completa', 'Correr, fazer uma investida ou lançar uma magia demorada'],
            ['Livre', 'Falar brevemente, largar algo ou se jogar no chão'],
            ['Reação', 'Usar Reflexos para escapar de uma explosão'],
          ],
        },
        {
          type: 'lista',
          title: 'Além das ações principais',
          items: [
            'Ações livres acontecem no seu turno. Reações respondem a um acontecimento e podem ocorrer fora da sua vez.',
            'Em geral, você pode fazer quantas ações livres e reações a situação permitir.',
            'Para preparar uma ação, gaste uma padrão e diga o que fará e quando. Se acontecer antes do seu próximo turno, faça o combinado como reação.',
            'Se usar a ação preparada, sua Iniciativa passa a ser logo antes da de quem provocou a reação.',
          ],
        },
      ],
    },
    {
      key: 'ataque',
      section: 'combate',
      title: 'Atacar, causar dano e tirar um crítico',
      summary: 'Como acertar, quais dados de dano rolar e quando multiplicá-los.',
      tags: 'agredir arma espada tiro arco disparo arremesso luta pontaria margem ameaça multiplicador manobra agarrar derrubar desarmar empurrar',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '1d20 + Luta', label: 'ataque corpo a corpo' },
            { value: '1d20 + Pontaria', label: 'ataque à distância' },
            { value: 'Igual ou maior', label: 'que a Defesa do alvo para acertar' },
          ],
        },
        {
          type: 'passos',
          title: 'Fazer um ataque',
          items: [
            'Gaste uma ação padrão para agredir. Escolha um alvo ao alcance da arma.',
            'Role o ataque e aplique os ajustes da arma, dos poderes e da situação. Um 20 no dado acerta sempre e um 1 erra sempre.',
            'Acertou? Confira se foi crítico e role o dano. Aplique a redução de dano do alvo, se houver. O restante sai dos pontos de vida dele.',
          ],
        },
        {
          type: 'tabela',
          title: 'Dano antes dos outros bônus',
          head: ['Ataque', 'O que somar'],
          rows: [
            ['Corpo a corpo', 'Dados da arma + Força'],
            ['Arremesso', 'Dados da arma + Força'],
            ['Disparo', 'Dados da arma'],
          ],
        },
        {
          type: 'tabela',
          title: 'Como ler o crítico da arma',
          head: ['Na arma', 'Resultado no dado', 'Dados de dano'],
          rows: [
            ['Sem indicação', '20', 'Dobro'],
            ['19', '19 ou 20', 'Dobro'],
            ['×3', '20', 'Triplo'],
            ['19/×3', '19 ou 20', 'Triplo'],
          ],
          note: 'A margem de ameaça é o menor número que pode dar crítico. O ataque ainda precisa acertar. Multiplique os dados da arma, incluindo aumentos de passo, sem multiplicar bônus fixos nem dados extras.',
        },
        {
          type: 'texto',
          text: 'Com espada longa e Força 3, o dano é 1d8 + 3. Se acertar com 19 ou 20 no dado, role 2d8 + 3. Contra alguém imune a críticos, use o dano normal.',
        },
        {
          type: 'tabela',
          title: 'Trocar um ataque corpo a corpo por uma manobra',
          head: ['Manobra', 'Se vencer'],
          rows: [
            ['Agarrar', 'Prende o alvo com ataque desarmado ou arma natural'],
            ['Derrubar', 'Deixa o alvo caído'],
            ['Desarmar', 'Faz o alvo soltar um item'],
            ['Empurrar', 'Afasta 1,5 m, mais 1,5 m por 5 de diferença'],
          ],
          note: 'Faça um ataque corpo a corpo contra o ataque corpo a corpo do alvo. Ele usa Luta mesmo se estiver com uma arma à distância. No empate, vence o maior bônus. Se forem iguais, rolem de novo.',
        },
        {
          type: 'dica',
          text: 'O Codexveil usa a arma equipada e as perícias da ficha para calcular o ataque e o dano. Também identifica a margem de ameaça e o multiplicador do crítico.',
        },
      ],
    },
    {
      key: 'defesa',
      section: 'combate',
      title: 'Como calcular sua Defesa',
      summary: 'Some a proteção dos equipamentos, o atributo permitido e os outros ajustes.',
      tags: 'armadura leve pesada escudo destreza proteção acertar brunea couro bônus penalidade',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '10', label: 'valor inicial' },
            { value: '+ Destreza', label: 'sem armadura ou com armadura leve' },
            { value: 'Nenhum atributo', label: 'com armadura pesada' },
          ],
        },
        {
          type: 'passos',
          items: [
            'Comece com 10.',
            'Some a Destreza, a menos que um poder permita trocá-la. Com armadura pesada, pule este passo (só Blindagem e Armadura Brilhante mudam isso).',
            'Some o bônus da armadura e o do escudo em uso.',
            'Aplique os bônus de poderes, magias e outros efeitos que possam se acumular. Desconte as penalidades.',
            'O ataque inimigo precisa igualar ou superar esse total para acertar você.',
          ],
        },
        {
          type: 'tabela',
          title: 'Exemplo com Destreza 3 e escudo leve',
          head: ['Parcela', 'Couro', 'Brunea pesada'],
          rows: [
            ['Base', '10', '10'],
            ['Destreza', '+3', 'Não soma'],
            ['Armadura', '+2', '+5'],
            ['Escudo leve', '+1', '+1'],
            ['Total', '16', '16'],
          ],
        },
        {
          type: 'lista',
          title: 'O que pode somar',
          items: [
            'Armadura e escudo somam entre si e com mais um item à sua escolha.',
            'Poderes diferentes podem somar. O mesmo poder não dá o mesmo bônus duas vezes.',
            'Em geral, duas magias que aumentam a mesma característica não somam seus bônus.',
            'A penalidade de armadura afeta as perícias indicadas. Não desconte esse número da Defesa.',
            'Se atacar com o escudo, perde o bônus dele até seu próximo turno.',
          ],
        },
        {
          type: 'dica',
          text: 'O Codexveil calcula a Defesa e separa as parcelas da conta, incluindo o atributo usado, armadura, escudo, poderes reconhecidos e ajustes da ficha.',
        },
      ],
    },
    {
      key: 'situacoes',
      section: 'combate',
      title: 'Cobertura, flanquear e outras situações',
      summary: 'O que muda quando o alvo está protegido, distante ou cercado.',
      tags: 'camuflagem esconder parede obstáculo distância alcance mirar investida terreno difícil diagonal flanco tiro aliado',
      blocks: [
        {
          type: 'tabela',
          title: 'Proteção do alvo',
          head: ['Situação', 'Efeito'],
          rows: [
            ['Cobertura leve', '+5 na Defesa'],
            ['Cobertura total', 'Não pode ser atacado'],
            ['Camuflagem leve', '20% de chance de errar'],
            ['Camuflagem total', '50% de chance de errar'],
          ],
          note: 'Cobertura é algo que bloqueia o ataque. Camuflagem dificulta enxergar. Para camuflagem, role 1d10 junto com o ataque. Erra com 1 ou 2 na leve e com 1 a 5 na total, mesmo que tenha acertado no dado de ataque.',
        },
        {
          type: 'lista',
          title: 'Flanquear',
          items: [
            'Você e um aliado lutam corpo a corpo contra o mesmo inimigo, em lados opostos dele.',
            'Os dois ganham +2 nos ataques corpo a corpo contra esse inimigo.',
            'Ataques à distância não flanqueiam. Para flanquear desarmado, você precisa de Briga ou Estilo Desarmado.',
          ],
        },
        {
          type: 'tabela',
          title: 'Atirar e mirar',
          head: ['Situação', 'Ajuste no ataque'],
          rows: [
            ['Dentro do alcance da arma', 'Sem penalidade por distância'],
            ['Além do alcance, até o dobro', '–5'],
            ['Além do dobro', 'Fora de alcance'],
            ['Alvo em combate corpo a corpo', '–5'],
            ['Mirar com uma ação de movimento', 'Anula o –5 do corpo a corpo'],
          ],
          note: 'Mirar vale contra o alvo escolhido neste turno. Ele precisa estar visível e ao alcance. Conta como combate corpo a corpo estar ao alcance natural de um inimigo, inclusive você.',
        },
        {
          type: 'lista',
          title: 'Andar e fazer uma investida',
          items: [
            'No mapa, um quadrado custa 1,5 m. Andar na diagonal custa 3 m por quadrado. Terreno difícil também dobra o custo do movimento.',
            'Na investida, gaste uma ação completa. Avance em linha reta pelo menos 3 m e até o dobro do seu deslocamento.',
            'Termine com um ataque corpo a corpo com +2. Você sofre –2 na Defesa até seu próximo turno. Não dá para investir em terreno difícil.',
          ],
        },
      ],
    },
    {
      key: 'condicoes',
      section: 'combate',
      title: 'Condições comuns',
      summary: 'O que você perde, o que ainda pode fazer e quando o efeito acaba.',
      tags: 'caído agarrado desprevenido vulnerável atordoado indefeso inconsciente medo abalado apavorado lento imóvel enredado ofuscado chamas',
      blocks: [
        {
          type: 'texto',
          text: 'Em geral, condições duram até o fim da cena. Se duas causam a mesma penalidade, use a pior. Desprevenido e vulnerável juntos dão –5 na Defesa. Os ajustes de estar caído são uma exceção e se somam aos das outras condições.',
        },
        {
          type: 'tabela',
          title: 'Proteção e ações',
          head: ['Condição', 'O que faz'],
          rows: [
            ['Vulnerável', '–2 na Defesa'],
            ['Desprevenido', '–5 na Defesa e em Reflexos'],
            ['Atordoado', 'Desprevenido e sem ações. Ainda pode reagir'],
            ['Surpreendido', 'Desprevenido e sem ações'],
            ['Indefeso', '–10 na Defesa, falha em Reflexos e pode sofrer golpe de misericórdia'],
            ['Inconsciente', 'Indefeso, sem ações nem reações'],
            ['Ofuscado', '–2 em ataques e Percepção'],
          ],
        },
        {
          type: 'tabela',
          title: 'Movimento',
          head: ['Condição', 'O que faz'],
          rows: [
            ['Caído', 'Anda 1,5 m e sofre –5 nos ataques corpo a corpo'],
            ['Caído, ao ser atacado', '–5 na Defesa corpo a corpo e +5 à distância'],
            ['Imóvel', 'Deslocamento zero'],
            ['Lento', 'Metade do deslocamento, sem correr nem investir'],
            ['Enredado', 'Lento, vulnerável e –2 em ataques'],
            ['Agarrado', 'Desprevenido, imóvel, –2 em ataques e só usa armas leves para atacar'],
          ],
          note: 'Para levantar, gaste uma ação de movimento. Para escapar de um agarrão, gaste uma ação padrão e vença uma disputa de manobra contra quem agarrou você.',
        },
        {
          type: 'tabela',
          title: 'Outros efeitos frequentes',
          head: ['Condição', 'O que faz'],
          rows: [
            ['Abalado', '–2 em perícias. Se acontecer de novo, fica apavorado'],
            [
              'Apavorado',
              '–5 em perícias e não pode se aproximar da fonte do medo por vontade própria',
            ],
            ['Fraco', '–2 em Força, Destreza, Constituição e perícias desses atributos'],
            ['Em chamas', 'Sofre 1d6 de dano de fogo no início de cada turno'],
          ],
          note: 'Uma ação padrão para apagar o fogo com as mãos ou uma imersão em água encerra as chamas.',
        },
      ],
    },
    {
      key: 'ferimentos',
      section: 'combate',
      title: 'Ferimentos, sangramento e morte',
      summary: 'O que fazer ao cair com zero de vida e como salvar um aliado.',
      tags: 'PV vida morrer morrendo estabilizar cura primeiros socorros inconsciente desmaiar dano não letal constituição',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '1 ou mais', label: 'pontos de vida (PV) para agir normalmente' },
            { value: '0 PV ou menos', label: 'cai inconsciente e sangrando por dano letal' },
            { value: '15', label: 'dificuldade (CD) para estabilizar' },
            { value: '1d6 PV', label: 'perda a cada falha contra o sangramento' },
          ],
        },
        {
          type: 'passos',
          title: 'Se você está sangrando',
          items: [
            'No início do seu turno, role 1d20 + Constituição contra CD 15.',
            'Passou? O sangramento para. Você continua inconsciente enquanto tiver 0 PV ou menos.',
            'Falhou? Perca 1d6 PV. Repita no início de cada turno até estabilizar ou morrer.',
            'Se perder mais PV depois de estabilizar, volte a fazer a rolagem. Ao recuperar vida até ficar com pelo menos 1 PV, você acorda.',
          ],
        },
        {
          type: 'lista',
          title: 'Para salvar um aliado',
          items: [
            'Fique ao lado dele e gaste uma ação padrão em primeiros socorros. Role 1d20 + Cura contra CD 15. Sem maleta de medicamentos, aplique –5.',
            'Se passar, ele para de sangrar. Qualquer efeito que cure pelo menos 1 PV também estabiliza, mesmo que ele continue com vida negativa.',
          ],
        },
        {
          type: 'tabela',
          title: 'Quando o personagem morre',
          head: ['PV máximos', 'Metade negativa', 'Morre ao chegar a'],
          rows: [
            ['12', '–6', '–10 PV'],
            ['20', '–10', '–10 PV'],
            ['30', '–15', '–15 PV'],
            ['50', '–25', '–25 PV'],
          ],
          note: 'Compare –10 com o negativo da metade dos PV máximos. Vale o número mais baixo, mais distante de zero. Atingir ou ultrapassar esse limite para baixo causa morte.',
        },
        {
          type: 'texto',
          text: 'Dano não letal pode derrubar você, mas não conta para sangrar ou morrer. A cura recupera primeiro esse dano. Para causar dano não letal com uma arma normalmente letal, aplique –5 no ataque. A troca inversa também custa –5.',
        },
      ],
    },
    {
      key: 'recuperacao',
      section: 'recursos',
      title: 'Vida, mana e descanso',
      summary: 'Quanto gastar em habilidades e quanto recuperar depois de dormir.',
      tags: 'PV PM pontos recuperar dormir noite repouso cura habilidade limite temporários energia',
      blocks: [
        {
          type: 'lista',
          items: [
            'Pontos de vida (PV) medem quanto dano você aguenta. O dano reduz essa reserva.',
            'Pontos de mana (PM) pagam habilidades, poderes e magias. Você gasta os pontos mesmo se a tentativa falhar.',
            'Não dá para gastar mais PM do que você tem. Ficar sem mana não causa outra penalidade por si só.',
          ],
        },
        {
          type: 'tabela',
          title: 'Limite de PM por uso com custo variável',
          head: ['De onde vem a habilidade', 'Limite normal'],
          rows: [
            ['Classe', 'Seu nível nessa classe'],
            ['Raça, origem ou poder geral', 'Seu nível de personagem'],
          ],
          note: 'Você sempre pode usar a habilidade pelo custo mínimo se tiver mana para pagar. Reduções de custo não se somam e normalmente não baixam o custo de uma habilidade para menos de 1 PM.',
        },
        {
          type: 'tabela',
          title: 'Depois de pelo menos oito horas de sono',
          head: ['Descanso', 'Recupera de PV e de PM', 'No nível 7'],
          rows: [
            ['Ruim', 'Metade do nível, para baixo', '3 de cada'],
            ['Normal', 'Seu nível', '7 de cada'],
            ['Confortável', 'Dobro do nível', '14 de cada'],
            ['Luxuoso', 'Triplo do nível', '21 de cada'],
          ],
          note: 'Dormir ao relento sem acampamento é descanso ruim. Uma estalagem comum oferece descanso normal.',
        },
        {
          type: 'lista',
          title: 'Máximos e pontos temporários',
          items: [
            'Descanso, cura e recuperação não podem passar do seu máximo.',
            'PV e PM temporários podem passar do máximo. Gaste os temporários primeiro.',
            'Se o efeito não disser outra coisa, os pontos temporários desaparecem no fim do dia.',
          ],
        },
      ],
    },
    {
      key: 'engenhocas',
      section: 'especial',
      title: 'Engenhocas do Inventor',
      summary: 'Quantas manter, como fabricar, ativar e consertar uma invenção.',
      tags: 'engenhoqueiro ofício inteligência manutenção eficiente fabricar ativar enguiçar conserto invenção custo aprimoramento',
      blocks: [
        {
          type: 'texto',
          text: 'Uma engenhoca imita uma magia arcana ou divina. Para fabricar, tenha o poder Engenhoqueiro, que exige Inteligência 3 e treinamento em Ofício (engenhoqueiro). O custo da magia em pontos de mana (PM) entra nas contas abaixo.',
        },
        {
          type: 'numeros',
          items: [
            { value: 'Inteligência', label: 'máximo de engenhocas que pode manter' },
            { value: '+3 engenhocas', label: 'com Manutenção Eficiente' },
            { value: '1 semana', label: 'para fabricar uma engenhoca' },
            { value: '1 hora', label: 'para consertar uma que enguiçou' },
          ],
        },
        {
          type: 'tabela',
          title: 'Qual magia você pode imitar',
          head: ['Nível de Inventor', 'Círculo máximo', 'Custo base da magia'],
          rows: [
            ['Até o 5º', '1º', '1 PM'],
            ['6º ao 9º', '2º', '3 PM'],
            ['10º ao 13º', '3º', '6 PM'],
            ['14º ao 17º', '4º', '10 PM'],
            ['18º em diante', '5º', '15 PM'],
          ],
        },
        {
          type: 'passos',
          title: 'Fabricar',
          items: [
            'Escolha a magia e se a engenhoca será empunhada ou vestida. Ela precisa estar nessa posição para funcionar.',
            'Gaste 100 tibares (T$) por PM do custo base da magia.',
            'Faça um teste de Ofício (engenhoqueiro). A dificuldade (CD) é 20 + o custo base em PM. Sem os instrumentos do ofício, aplique –5.',
            'Para uma magia de 2º círculo, são T$ 300 e CD 23. Cada engenhoca ocupa 1 espaço. Com Manutenção Eficiente, ocupa meio espaço.',
          ],
        },
        {
          type: 'passos',
          title: 'Ativar',
          items: [
            'Só quem fabricou pode ativar. Gaste uma ação padrão ou o tempo de execução da magia, se for maior.',
            'Role 1d20 + Ofício (engenhoqueiro). Aplique a penalidade de armadura. A CD é 15 + o custo da magia em PM.',
            'Some +5 à CD por ativação anterior dessa mesma engenhoca no dia.',
            'Passou? A engenhoca produz o efeito usando Inteligência como atributo-chave. Falhou? Ela enguiça e só volta a funcionar após uma hora de conserto.',
          ],
        },
        {
          type: 'tabela',
          title: 'Exemplo com uma magia de 3 PM, sem aprimorar',
          head: ['Ativação no dia', 'Conta', 'CD'],
          rows: [
            ['Primeira', '15 + 3', '18'],
            ['Segunda', '15 + 3 + 5', '23'],
            ['Terceira', '15 + 3 + 10', '28'],
          ],
        },
        {
          type: 'lista',
          title: 'Quando gastar mana',
          items: [
            'A ativação básica não cobra os PM da magia. Você paga os aprimoramentos que escolher, até um total igual à sua Inteligência. Cada PM de aprimoramento aumenta a CD de ativação em 1.',
            'Pague também os custos especiais da magia a cada ativação. Para um efeito sustentado, pague 1 PM no início de cada turno. Só pode manter um efeito sustentado de engenhoca por vez.',
            'A engenhoca funciona em áreas de antimagia. Se algo impedir você de lançar magias, também impede a ativação.',
            'Para imitar uma magia arcana de armadura, não precisa rolar Misticismo. Use Ofício (engenhoqueiro) também quando a magia imitada pedir Misticismo.',
          ],
        },
        {
          type: 'dica',
          text: 'O Codexveil calcula o limite de engenhocas pela Inteligência e por Manutenção Eficiente. A dificuldade de ativação exibida considera o custo cadastrado e os usos de hoje.',
        },
      ],
    },
    {
      key: 'conjurar-monstro',
      section: 'especial',
      title: 'Conjurar Monstro',
      summary: 'Os números do monstro, quando ele age e como dar cada ordem.',
      tags: 'engenhoca inventor criatura convocação construto invocar comandar mover atacar lançar magia sustentada',
      blocks: [
        {
          type: 'texto',
          text: 'Magia arcana de 1º círculo, também disponível como engenhoca. A execução exige uma ação completa. Escolha um espaço livre a até 9 m e a aparência do monstro. Você só pode ter um desses monstros por vez.',
        },
        {
          type: 'numeros',
          title: 'Monstro Pequeno, sem aprimoramentos',
          items: [
            { value: '20', label: 'pontos de vida' },
            { value: '9 m', label: 'deslocamento' },
            { value: '2d4 + 2', label: 'dano do ataque' },
            { value: '1 PM', label: 'ponto de mana para sustentar a cada turno' },
          ],
        },
        {
          type: 'tabela',
          title: 'Outras características',
          head: ['Característica', 'Valor'],
          rows: [
            ['Força', '2'],
            ['Destreza', '3'],
            ['Outros atributos', 'Nulos'],
            ['Defesa', 'Igual à sua'],
            ['Reflexos', 'Igual ao seu valor de Reflexos'],
            ['Imunidades', 'Efeitos que exigem Fortitude ou Vontade'],
            ['Tipo de dano', 'Escolha corte, impacto ou perfuração'],
          ],
        },
        {
          type: 'passos',
          title: 'A partir da próxima rodada',
          items: [
            'No início do seu turno, pague 1 ponto de mana (PM) para sustentar o efeito.',
            'O monstro age no início de cada turno seu e tem uma ação de movimento por rodada. Sem ordem, ele não age.',
            'Gaste uma ação padrão sua para dar uma das ordens abaixo.',
          ],
        },
        {
          type: 'tabela',
          title: 'Ordens disponíveis',
          head: ['Ordem', 'O que acontece'],
          rows: [
            ['Mover', 'Anda o dobro do deslocamento, 18 m nessa rodada'],
            ['Atacar', 'Causa 2d4 + 2 de dano a uma criatura ao lado, sem rolar ataque'],
            ['Lançar Magia', 'Uma magia sua sai da posição do monstro'],
          ],
          note: 'Na ordem Lançar Magia, escolha uma magia de execução padrão ou mais rápida e pague os PM dela normalmente. O monstro desaparece se for destruído ou se o efeito acabar.',
        },
        {
          type: 'tabela',
          title: 'Alguns aprimoramentos',
          head: ['Custo extra', 'O que muda'],
          rows: [
            ['+1 PM', 'Aumenta o deslocamento em 3 m'],
            ['+1 PM', 'Troca o dano por ácido, fogo, frio ou eletricidade'],
            ['+2 PM', 'Fica Médio, com 45 pontos de vida, 12 m e dano de 2d6 + 6'],
            ['+4 PM', 'Libera a ordem Arma de Sopro'],
          ],
          note: 'Arma de Sopro custa uma ação padrão e mais 1 PM por ordem. Causa o dobro do dano do ataque em um cone de 6 m a partir do monstro. Quem passar em Reflexos sofre metade.',
        },
        {
          type: 'dica',
          text: 'O Codexveil usa sua Defesa e seus Reflexos atuais para mostrar os valores do monstro da engenhoca.',
        },
      ],
    },
    {
      key: 'magias',
      section: 'especial',
      title: 'Lançar e aprimorar magias',
      summary: 'Quanto custa cada círculo, como resistir e o que muda com armadura.',
      tags: 'conjurar magia arcana divina mana PM círculo aprimoramento resistência CD misticismo concentração sustentada truque',
      blocks: [
        {
          type: 'tabela',
          title: 'Custo básico em pontos de mana (PM)',
          head: ['Círculo', 'Custo'],
          rows: [
            ['1º', '1 PM'],
            ['2º', '3 PM'],
            ['3º', '6 PM'],
            ['4º', '10 PM'],
            ['5º', '15 PM'],
          ],
        },
        {
          type: 'passos',
          title: 'Para lançar',
          items: [
            'Escolha uma magia que conhece e confira a ação necessária, o alcance e quem ela pode afetar. Normalmente, você precisa falar e ter uma mão livre.',
            'Escolha os aprimoramentos e some seus custos ao custo básico.',
            'Confira o limite de PM. Para uma magia de classe, use seu nível nessa classe. Se veio de outra fonte, use seu nível de personagem. O custo mínimo continua permitido.',
            'Gaste a ação e os PM. Se a magia permitir resistência, cada alvo afetado faz a rolagem indicada.',
          ],
        },
        {
          type: 'lista',
          title: 'Aprimoramentos',
          items: [
            'Se o aprimoramento diz que aumenta um valor, pode pagar várias vezes para aumentar mais, dentro do limite.',
            'Se muda uma característica, não combine duas mudanças dessa mesma característica.',
            'Um truque é uma versão mais simples que custa 0 PM. Não pode receber outros aprimoramentos.',
            'Se exigir um círculo, você precisa ter acesso a ele pela classe que ensinou a magia.',
            'Com o poder Magia Ilimitada, some o atributo-chave ao limite de PM da magia.',
          ],
        },
        {
          type: 'texto',
          text: 'Exemplo com Bola de Fogo. O custo básico de 3 PM causa 6d6 de dano. Cada +2 PM aumenta o dano em 2d6. Com limite de 7 PM, você pode pagar 3 + 2 + 2 e causar 10d6.',
        },
        {
          type: 'numeros',
          title: 'Resistir à magia',
          items: [
            { value: '10 + metade do nível', label: 'base da dificuldade (CD), para baixo' },
            { value: '+ atributo-chave', label: 'da magia de quem lançou' },
          ],
        },
        {
          type: 'texto',
          text: 'Use o nível total do personagem para a CD. No nível 8, com atributo-chave 5, a CD é 10 + 4 + 5 = 19. O alvo rola 1d20 + Fortitude, Reflexos ou Vontade, conforme a magia, e precisa alcançar a CD.',
        },
        {
          type: 'tabela',
          title: 'Se o alvo passar na resistência',
          head: ['Na magia', 'Resultado'],
          rows: [
            ['Anula', 'Evita o efeito'],
            ['Reduz à metade', 'Sofre metade do efeito, para baixo'],
            ['Parcial', 'Sofre o efeito menor descrito na magia'],
          ],
        },
        {
          type: 'lista',
          title: 'Armadura e concentração',
          items: [
            'Para lançar magia arcana de armadura, role Misticismo contra CD 20 + o custo em PM da magia. Aplique a penalidade de armadura.',
            'Essa exigência não vale para magias divinas nem para magias de raça, poderes ou itens mágicos. Bardos também podem lançar suas magias de classe com armadura leve sem essa rolagem.',
            'Ferido durante a execução? Role Vontade contra CD igual ao dano. Em condição ruim, como a galope, a CD é 15 + custo em PM. Em condição terrível, como agarrado, é 20 + custo em PM.',
            'Se falhar em Misticismo ou na concentração, a magia se perde e os PM são gastos.',
          ],
        },
        {
          type: 'texto',
          text: 'Para sustentar uma magia, gaste 1 PM com uma ação livre no início de cada turno seu. Se não pagar, ela termina. Normalmente, só dá para manter uma magia sustentada por vez.',
        },
        {
          type: 'dica',
          text: 'O Codexveil calcula a dificuldade para resistir às suas magias com o nível do personagem e o atributo-chave selecionado na ficha.',
        },
      ],
    },
    {
      key: 'poderes-protecao',
      section: 'especial',
      title: 'Couraceiro, Esquiva e Encouraçado',
      summary: 'Quando trocar a Destreza e quais poderes aumentam sua proteção.',
      tags: 'inventor inteligência armadura leve pesada escudos reflexos inexpugnável fanático proficiência',
      blocks: [
        {
          type: 'tabela',
          title: 'O que cada poder concede',
          head: ['Poder', 'Benefício'],
          rows: [
            ['Couraceiro', 'Pode usar Inteligência no lugar de Destreza com armadura leve'],
            ['Esquiva', '+2 na Defesa e em Reflexos'],
            ['Encouraçado', '+2 na Defesa com armadura pesada'],
          ],
        },
        {
          type: 'lista',
          title: 'Couraceiro',
          items: [
            'É um poder de Inventor que exige treinamento em Ofício (armeiro). Também ensina a usar armaduras pesadas e escudos.',
            'Com armadura leve, escolha entre Destreza e Inteligência. Use apenas uma delas.',
            'Sem armadura, Couraceiro não permite a troca. Com armadura pesada, nenhum atributo entra na Defesa, a menos que você tenha Blindagem (Inventor, nível 8), que soma a Inteligência, ou Armadura Brilhante (Nobre, nível 8), que soma o Carisma.',
          ],
        },
        {
          type: 'lista',
          title: 'Esquiva e Encouraçado',
          items: [
            'Esquiva exige Destreza 1. O bônus continua valendo com armadura pesada.',
            'Encouraçado exige proficiência com armaduras pesadas. Além dos +2 iniciais, ganha mais +2 na Defesa por outro poder que tenha Encouraçado como pré-requisito.',
            'Inexpugnável exige nível 6 e dá +2 nos testes de resistência com armadura pesada. Fanático exige nível 12 e evita a redução de deslocamento da armadura pesada.',
          ],
        },
        {
          type: 'tabela',
          title: 'Bônus de Encouraçado com armadura pesada',
          head: ['Poderes que você tem', 'Bônus total'],
          rows: [
            ['Só Encouraçado', '+2'],
            ['Também Inexpugnável ou Fanático', '+4'],
            ['Os três', '+6'],
          ],
          note: 'Esquiva soma mais +2 se você também tiver esse poder.',
        },
        {
          type: 'tabela',
          title: 'Exemplo com Destreza 2 e Inteligência 5',
          head: ['Equipamento e poderes', 'Conta da Defesa', 'Total'],
          rows: [
            ['Couro e Couraceiro', '10 + 5 + 2', '17'],
            ['Couro, Couraceiro e Esquiva', '10 + 5 + 2 + 2', '19'],
            ['Brunea e Encouraçado', '10 + 5 + 2', '17'],
            ['Brunea, Encouraçado e Esquiva', '10 + 5 + 2 + 2', '19'],
          ],
          note: 'Nos dois últimos exemplos, o +5 vem da brunea. A Inteligência ficou fora da conta.',
        },
        {
          type: 'dica',
          text: 'O Codexveil escolhe o atributo mais vantajoso permitido por Couraceiro e calcula os bônus de Esquiva e Encouraçado, incluindo Inexpugnável e Fanático.',
        },
      ],
    },
  ],
};
