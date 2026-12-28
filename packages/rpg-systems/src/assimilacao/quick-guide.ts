import type { QuickGuide } from '../quick-guide';

export const ASSIMILACAO_QUICK_GUIDE: QuickGuide = {
  source: 'Assimilação RPG — Guia dos Infectados (New Order, 2025)',
  examples: 'escudo, medicina, cabo de guerra',
  cards: [
    {
      key: 'testes',
      section: 'testes',
      title: 'Como fazer um teste',
      summary: 'Quais dados rolar, qual manter e quantos Sucessos você precisa.',
      tags: 'rolagem jogar perícia aptidão dificuldade sucesso falha crítico vantagem desvantagem',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '1d6 por ponto', label: 'de Instinto' },
            { value: '1d10 por ponto', label: 'de Conhecimento ou Prática' },
            { value: '1 dado', label: 'mantido normalmente' },
            { value: 'Até 4 dados', label: 'mantidos pela regra geral' },
          ],
        },
        {
          type: 'passos',
          items: [
            'Diga o que quer fazer. Fora de um Conflito, role quando houver risco de falhar ou quando a qualidade do resultado importar.',
            'Escolha um Instinto e um Conhecimento ou Prática. O Assimilador, que conduz o jogo, confirma a combinação.',
            'Separe os dados. Um d6 tem seis faces e um d10 tem dez. Uma Aptidão com valor zero não acrescenta dados.',
            'Declare os recursos que vai usar para manter mais dados. Role tudo junto.',
            'Escolha o dado que mais ajuda você. Conte todos os símbolos da face escolhida, inclusive as Pressões.',
          ],
        },
        {
          type: 'tabela',
          title: 'Que Aptidões combinar?',
          head: ['O que você quer fazer', 'Uma combinação possível'],
          rows: [
            ['Consertar um carro', 'Sagacidade + Engenharia'],
            ['Acertar um tiro', 'Percepção + Armas'],
            ['Saltar um obstáculo', 'Potência + Atletismo'],
            ['Resistir a uma doença', 'Resolução + Sobrevivência'],
          ],
        },
        {
          type: 'tabela',
          title: 'Dificuldade de uma Ação Simples',
          head: ['Sucessos', 'Exemplo'],
          rows: [
            ['1', 'A maioria das tarefas ou resistir a uma doença fraca'],
            ['2', 'Resistir a uma doença mediana'],
            ['3', 'Uma tarefa muito difícil ou resistir a uma doença severa'],
          ],
          note: 'O Assimilador define a meta. Em Conflito, o grupo acumula Sucessos em Objetivos.',
        },
        {
          type: 'texto',
          text: 'Alcançou a meta? A ação deu certo. Sucessos extras podem melhorar o resultado. Se faltarem Sucessos, a tentativa falha ou fica incompleta quando a tarefa permite continuar depois.',
        },
        {
          type: 'texto',
          text: 'Não há crítico, falha crítica ou vantagem e desvantagem como regras gerais. Você pode manter mais dados, ganhar Sucessos ou sofrer penalidades. Uma ação bem-sucedida ainda pode trazer complicações.',
        },
        {
          type: 'texto',
          text: 'Exemplo com Percepção 2 e Armas 1. Role dois dados de seis faces e um de dez. Se mantiver uma face com dois Sucessos e uma Pressão, os três símbolos entram no resultado.',
        },
      ],
    },
    {
      key: 'dados-extras',
      section: 'testes',
      title: 'Manter mais dados e agir por Instinto',
      summary: 'Como usar sua história, fazer um esforço ou deixar o parasita agir.',
      tags: 'origem ocupação evento marcante empenho rolagem assimilada dado adicional d12 bônus',
      blocks: [
        {
          type: 'texto',
          text: 'Decida antes de rolar. Cada opção abaixo permite manter um dado a mais. Você escolhe quais dados ficam depois de ver os resultados.',
        },
        {
          type: 'tabela',
          title: 'Como manter um dado extra',
          head: ['Opção', 'Custo ou limite'],
          rows: [
            ['Evento Marcante', 'Uma vez por sessão, se o passado ajudar na ação'],
            ['Ocupação', 'Uma vez por sessão, se sua atividade ajudar'],
            ['Empenho', '1 ponto de Determinação, uma vez por rodada'],
            ['Agir por Instinto', '1 ponto de Assimilação'],
          ],
        },
        {
          type: 'texto',
          text: 'Explique como sua Origem ajuda. Um caçador pode usar a Ocupação para seguir rastros. Você pode descartar o dado extra da Origem se ele atrapalhar. O dado extra do Empenho precisa ficar.',
        },
        {
          type: 'passos',
          title: 'Rolagem Assimilada',
          items: [
            'Gaste 1 ponto de Assimilação. Se estiver sem nenhum, pode pagar 2 de Determinação.',
            'Troque o Conhecimento ou a Prática por outro Instinto. Você pode repetir o primeiro.',
            'Some os valores dos dois Instintos. Role essa quantidade de dados de doze faces, os d12.',
            'Mantenha um dado a mais. Conte todos os símbolos dos dados mantidos.',
          ],
        },
        {
          type: 'texto',
          text: 'Com Potência 3 e Reação 2, role cinco dados de doze faces e mantenha dois, antes de outros efeitos. Há mais chances de conseguir vários Sucessos junto com Pressões.',
        },
        {
          type: 'lista',
          title: 'O risco de agir por Instinto',
          items: [
            'Você não pode receber ações de apoio nessa rodada.',
            'Em Ação Simples, não pode usar Adaptação para cancelar Pressão.',
          ],
        },
      ],
    },
    {
      key: 'turno',
      section: 'combate',
      title: 'Seu turno no Conflito',
      summary: 'Quem começa, como o grupo age e o que fazer depois de rolar.',
      tags: 'iniciativa rodada ação movimento livre reação ordem objetivo fugir ajudar apoiar aliado',
      blocks: [
        {
          type: 'texto',
          text: 'Não se rola iniciativa. Se um Infectado começou o Conflito, o grupo age primeiro. Se o perigo veio de fora, o Assimilador começa. Depois, os dois lados se alternam.',
        },
        {
          type: 'passos',
          title: 'Quando chega a vez dos Infectados',
          items: [
            'Todos dizem o que querem fazer antes de qualquer rolagem. Combinem a ordem se uma ação depender de outra.',
            'Proponha suas Aptidões e confirme quais usar. Toda ação em Conflito exige rolagem.',
            'Anuncie os recursos, as Características e as Assimilações que vai usar. Depois, role.',
            'Escolha os dados que vai manter. Invista todos os Sucessos em Objetivos ou efeitos imediatos.',
            'Diga como usa suas Adaptações. O Assimilador resolve as consequências das Pressões mantidas.',
          ],
        },
        {
          type: 'tabela',
          title: 'Ações comuns',
          head: ['Quero…', 'Como fazer'],
          rows: [
            ['Atacar', 'Investir Sucessos para neutralizar a Ameaça'],
            ['Fugir', 'Investir Sucessos na Fuga, se for um Objetivo'],
            ['Correr ou escalar', 'Propor Atletismo com o Instinto adequado'],
            ['Passar sem ser visto', 'Propor Furtividade'],
            ['Ajudar alguém próximo', 'Dar 1 Sucesso por Adaptação gasta'],
            ['Apoiar um aliado', 'Cancelar 1 Pressão dele por Adaptação gasta'],
          ],
        },
        {
          type: 'texto',
          text: 'Não há uma divisão geral em ação padrão, movimento, ação livre e reação. Descreva o que pretende fazer na rodada. Reação é o Instinto usado quando você precisa agir sem tempo para pensar.',
        },
        {
          type: 'lista',
          title: 'Mudou de ideia depois de rolar?',
          items: [
            'Gaste 1 Adaptação para mudar a ação declarada. Use o restante do resultado na nova ação.',
            'Por 1 Adaptação, transfira 1 Sucesso já investido de um Objetivo para outro se fizer sentido na história.',
          ],
        },
        {
          type: 'texto',
          text: 'O Conflito termina quando um Objetivo Principal é concluído ou os Infectados ficam sem condições de agir. Só existe limite de rodadas se a cena estabelecer um.',
        },
      ],
    },
    {
      key: 'ataque',
      section: 'combate',
      title: 'Atacar e causar dano',
      summary: 'Como enfrentar uma Ameaça, usar uma arma e contar o dano.',
      tags: 'ataque tiro pontaria arma faca machado revólver munição neutralizar crítico luta',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '1 Sucesso', label: 'vale 1 ponto de avanço na Neutralização' },
            { value: '1d10', label: 'dado de dez faces usado normalmente para dano' },
            { value: '1 de dano', label: 'por símbolo na rolagem de dano' },
          ],
        },
        {
          type: 'passos',
          title: 'Atacar em Conflito',
          items: [
            'Descreva o ataque. Para usar uma arma, combine a Prática Armas com o Instinto que melhor representa a ação.',
            'Para mirar, pode ser Percepção. Para um golpe de força, Potência. Se precisar lutar em meio à fumaça, pode ser Resolução.',
            'Role, escolha os dados e aplique os efeitos da arma e das suas Características.',
            'Invista os Sucessos em Neutralizar a Ameaça. O grupo soma o que cada pessoa conseguiu.',
          ],
        },
        {
          type: 'texto',
          text: 'Se faltavam 3 Sucessos e você investiu 2, falta só 1. Neutralizar pode significar afugentar, imobilizar ou sair do alcance do inimigo. Se esse Objetivo for secundário, a cena continua.',
        },
        {
          type: 'tabela',
          title: 'Exemplos de armas',
          head: ['Arma', 'Efeito'],
          rows: [
            ['Faca de Combate', 'Troca Potência por Reação no ataque armado'],
            ['Machado de Guerra', 'Uma vez por dia, troca Adaptações por Sucessos'],
            ['Revólver', 'Tem o efeito do machado e exige munição'],
          ],
          note: 'O Revólver também permite trocar um dado de seis faces por um de dez uma vez por dia.',
        },
        {
          type: 'texto',
          text: 'Não existe acerto crítico geral. Com a Característica Mira fatal, em um ataque de pontaria, você pode gastar 2 pontos de Determinação para dobrar os Sucessos investidos em Neutralização.',
        },
        {
          type: 'passos',
          title: 'Quando um efeito pedir dano',
          items: [
            'Normalmente, os Infectados só investem Sucessos na Neutralização. Role dano quando um efeito pedir.',
            'Use os dados indicados pelo efeito. O dado habitual é o de dez faces.',
            'Some todos os símbolos obtidos. Sucesso, Adaptação e Pressão valem 1 de dano cada. Uma face vazia vale zero.',
            'Se o dano for fixo, use o valor informado sem rolar.',
          ],
        },
        {
          type: 'texto',
          text: 'Exemplo de dano com um dado de dez faces. O número 9 traz um Sucesso, uma Adaptação e uma Pressão. São 3 pontos de dano.',
        },
      ],
    },
    {
      key: 'defesa',
      section: 'combate',
      title: 'Defesa, escudo e cobertura',
      summary: 'Como reduzir o dano que você vai sofrer e proteger um aliado.',
      tags: 'defender proteger proteção esquiva armadura bloquear flanquear flanco contra-ataque',
      blocks: [
        {
          type: 'texto',
          text: 'Seu Infectado não soma atributos para formar uma Defesa fixa. A Defesa numérica é uma característica do Refúgio. Para se proteger em combate, use os efeitos que sua ficha e seus equipamentos permitem.',
        },
        {
          type: 'passos',
          title: 'Como usar um escudo Protetivo',
          items: [
            'Descubra quanto dano você vai sofrer.',
            'Se ainda não usou a proteção nesta cena, evite a perda de 1 ponto de Saúde.',
            'Para um uso adicional, você pode baixar a Qualidade do escudo em um nível e evitar mais 1 ponto.',
            'Desconte da Saúde somente o dano que sobrou.',
          ],
        },
        {
          type: 'texto',
          text: 'Exemplo com um Escudo Anti-tumulto de Qualidade 3. Você sofreria 4 de dano. A proteção da cena reduz para 3. Se baixar a Qualidade para 2, sofre só 2 de dano.',
        },
        {
          type: 'tabela',
          title: 'Se você tiver estas Características',
          head: ['Característica', 'O que permite'],
          rows: [
            ['Resiliente', 'Uma vez por Conflito, reduza 1 de dano por ponto de Assimilação gasto'],
            ['Sacrifício heroico', 'Uma vez por sessão, receba todo o dano de um aliado próximo'],
            [
              'Contra-ataque',
              'Após ser atacado, ganhe 1 Sucesso na próxima tentativa de neutralizar o agressor',
            ],
            [
              'Atirador astuto',
              'Em cobertura que permita se esconder, troque 1 Adaptação por 1 Sucesso ao mirar',
            ],
          ],
        },
        {
          type: 'texto',
          text: 'Com Esquiva precisa, invista Sucessos da sua ação para dificultar os ataques contra você. Cada Sucesso impõe uma penalidade até que ela seja paga ou o Conflito termine.',
        },
        {
          type: 'texto',
          text: 'Cobertura e flanqueamento não dão um bônus geral fixo. Descreva sua posição e confira se alguma Característica ou regra daquela cena muda o resultado.',
        },
        {
          type: 'texto',
          text: 'No Refúgio, compare a Defesa com o Perigo da região ou a Beligerância de quem ataca. Se a Defesa for igual ou maior, o Refúgio está protegido. Defesa 3 segura Perigo 3, mas não Perigo 4.',
        },
      ],
    },
    {
      key: 'condicoes',
      section: 'combate',
      title: 'Condições e penalidades',
      summary: 'O que muda quando você é surpreendido, adoece ou perde a consciência.',
      tags: 'suscetível inconsciente surpresa desprevenido doença enfermidade resistência penalidade',
      blocks: [
        {
          type: 'tabela',
          title: 'Condições da ficha',
          head: ['Condição', 'O que acontece'],
          rows: [
            ['Suscetível', 'Sem Determinação para gastar. Outra perda derruba um nível'],
            ['Agindo por Instinto', 'Não pode receber ações de apoio nesta rodada'],
            ['Inconsciente', 'Na Saúde 1, sem pagar Determinação, você perde a consciência'],
            ['Surpreendido', 'Use Reação para responder ao perigo sem preparação'],
          ],
        },
        {
          type: 'texto',
          text: 'Uma penalidade pode retirar Sucessos do seu resultado. Você pode gastar Adaptação para contorná-la ou usar Perseverança. Ferimentos graves têm custos próprios.',
        },
        {
          type: 'passos',
          title: 'Quando você entra em contato com uma doença',
          items: [
            'Role Resolução com uma Aptidão adequada, como Sobrevivência ou Medicina se estiver em tratamento.',
            'Alcance a quantidade de Sucessos da intensidade da doença para resistir.',
            'Se adoecer, mantenha menos dados nas ações que usam o Instinto afetado.',
            'Repita a resistência uma vez por dia, sem a penalidade da doença. Ao conseguir, você se livra dela.',
          ],
        },
        {
          type: 'tabela',
          title: 'Intensidade da doença',
          head: ['Intensidade', 'Para resistir', 'Enquanto doente'],
          rows: [
            ['Fraca', '1 Sucesso', 'Mantenha 1 dado a menos'],
            ['Mediana', '2 Sucessos', 'Mantenha 1 dado a menos'],
            ['Severa', '3 Sucessos', 'Mantenha 2 dados a menos'],
          ],
        },
        {
          type: 'texto',
          text: 'Exemplo com Fraqueza Muscular mediana. A doença afeta Potência. Se uma ação com Potência permitir manter três dados, você mantém dois.',
        },
      ],
    },
    {
      key: 'saude',
      section: 'combate',
      title: 'Ferimentos, Saúde e morte',
      summary: 'Como marcar o dano e saber se você ainda consegue agir.',
      tags: 'ferimento vida pontos barra morrer coma incapacitado sangramento fatal estabilizar',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '6 níveis', label: 'de Saúde quando você está inteiro' },
            { value: '1 + Potência + Resolução', label: 'pontos de Saúde em cada nível' },
            { value: '0 pontos', label: 'morte ao esgotar a última barra' },
          ],
        },
        {
          type: 'passos',
          title: 'Recebeu dano?',
          items: [
            'Marque os pontos perdidos na barra atual, da direita para a esquerda.',
            'Ao preencher a barra, desça um nível. Continue marcando o dano que sobrou na barra seguinte.',
            'Aplique as penalidades do nível em que ficou.',
          ],
        },
        {
          type: 'texto',
          text: 'Com Potência 3 e Resolução 2, cada barra tem 6 pontos. Você começa com 36. Se sofrer 8 de dano, esgota a primeira barra e perde 2 pontos da segunda. Fica no nível 5 com 28 pontos no total.',
        },
        {
          type: 'tabela',
          title: 'O que muda em cada nível',
          head: ['Saúde', 'Estado', 'Efeito nas ações'],
          rows: [
            ['6', 'Saudável', 'Sem penalidade'],
            ['5', 'Escoriação', 'Sem penalidade'],
            ['4', 'Laceração', 'Perca 1 Sucesso'],
            ['3', 'Ferimentos', 'Perca 1 Sucesso'],
            ['2', 'Debilitação', 'Perca 2 Sucessos e pague 1 Determinação para agir'],
            ['1', 'Incapacitação', 'Perca 2 Sucessos e pague para ficar consciente'],
          ],
        },
        {
          type: 'lista',
          title: 'Como superar a penalidade',
          items: [
            'Nos níveis 4 e 3, gaste 1 Adaptação na rolagem ou 1 ponto de Determinação para ignorar a penalidade.',
            'No nível 2, o ponto de Determinação permite agir. Para ignorar a penalidade, gaste 1 Adaptação.',
            'No nível 1, gaste 1 ponto de Determinação por rodada para ficar consciente e falar. Para uma ação que exija rolagem ter sucesso, também precisa investir 2 Adaptações.',
          ],
        },
        {
          type: 'texto',
          text: 'No nível 1, peça ajuda médica. Um tratamento que leve seu nível de recuperação de 1 para 2 estabiliza você. Para voltar a recuperar Saúde, precisa chegar pelo menos a 3 para esse cálculo.',
        },
        {
          type: 'texto',
          text: 'Se acabarem os pontos da última barra, você morre. Não há uma sequência geral de rolagens contra a morte. A Característica Vaso ruim pode anular a primeira ativação que mataria você e volta a funcionar após uma Clareza de Propósito.',
        },
      ],
    },
    {
      key: 'recuperacao',
      section: 'recursos',
      title: 'Descanso, cura e Medicina',
      summary: 'Quanto tempo leva para recuperar Saúde e como tratar alguém.',
      tags: 'repouso dormir descanso completo regenerar recuperação médico primeiros socorros tratamento',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: 'Potência + 1', label: 'pontos de Saúde por Recuperação' },
            { value: '8 horas', label: 'de repouso completo em boas condições' },
            { value: 'Resolução + 1', label: 'pontos de Determinação por repouso completo' },
          ],
        },
        {
          type: 'tabela',
          title: 'Quando recuperar Saúde',
          head: ['Nível de Saúde', 'Tempo necessário'],
          rows: [
            ['6 ou 5', 'Um repouso completo'],
            ['4 ou 3', 'Uma semana'],
            ['2 ou 1', 'Sem recuperação natural'],
          ],
          note: 'Para se recuperar naturalmente, você precisa de comida, água e segurança durante o período.',
        },
        {
          type: 'passos',
          title: 'Tratar um aliado com Medicina',
          items: [
            'Escolha o Instinto adequado e role com Medicina.',
            'Parta do nível de Saúde do paciente. Para calcular o tempo de recuperação, suba um nível por Sucesso mantido e desça um por Pressão mantida.',
            'Use o nível ajustado na tabela. O tratamento muda o tempo de recuperação, sem devolver barras de Saúde imediatamente.',
            'Mantenha o efeito até o paciente se curar ou sofrer novo dano. Um novo ferimento cancela o tratamento.',
          ],
        },
        {
          type: 'texto',
          text: 'Um paciente no nível 1 recebe tratamento com 3 Sucessos e 1 Pressão. Para o tempo de recuperação, fica em 1 + 3 − 1 = 3. Agora pode recuperar Saúde a cada semana em boas condições.',
        },
        {
          type: 'lista',
          title: 'O que pode melhorar a cura',
          items: [
            'Um item Restaurador dá 1 ponto de Saúde extra na próxima Recuperação. Vários usos no mesmo repouso não se somam.',
            'Com a Característica Recuperação rápida, cada Recuperação devolve mais 2 pontos de Saúde.',
          ],
        },
      ],
    },
    {
      key: 'pontos',
      section: 'recursos',
      title: 'Gastar e recuperar pontos',
      summary: 'Quanto custa usar Determinação e Assimilação e quando elas voltam.',
      tags: 'determinação assimilação reserva descanso perseverança esforço experiência melhorar aptidão',
      blocks: [
        {
          type: 'texto',
          text: 'Cada reserva comporta tantos pontos quanto seu nível atual. Se tiver Determinação 7 e Assimilação 3, pode guardar até 7 pontos da primeira e 3 da segunda.',
        },
        {
          type: 'tabela',
          title: 'Usos de Determinação',
          head: ['Uso', 'Custo', 'Efeito'],
          rows: [
            ['Empenho', '1 ponto', 'Mantenha mais 1 dado, uma vez por rodada'],
            ['Perseverança', '1 ponto', 'Ignore uma penalidade por rodada'],
            ['Ferimento grave', '1 ponto', 'Aja na Saúde 2 ou fique consciente na Saúde 1'],
            ['Sem Assimilação', '2 pontos', 'Pague o custo de 1 ponto de Assimilação'],
          ],
        },
        {
          type: 'texto',
          text: 'Declare o Empenho antes de rolar. Na Saúde 2 ou 1, pagar para agir ou manter a consciência deixa a penalidade dos ferimentos em vigor.',
        },
        {
          type: 'tabela',
          title: 'Quando os pontos voltam',
          head: ['Reserva', 'Recuperação'],
          rows: [
            ['Determinação', '1 + Resolução após repouso completo em boas condições'],
            ['Assimilação', 'Todos os pontos ao fim de cada cena, com ou sem Conflito'],
          ],
        },
        {
          type: 'lista',
          title: 'Outras situações',
          items: [
            'Conforto, diversão, conquistas e Propósitos realizados também podem devolver Determinação.',
            'Use Assimilação para agir por Instinto ou ativar habilidades que peçam esses pontos.',
            'Gastar o último ponto de Assimilação não faz você perder um nível. Sem Determinação, você fica Suscetível.',
          ],
        },
        {
          type: 'texto',
          text: 'Experiência é outra reserva. Na criação, você recebe 7 pontos para comprar Características ou melhorar Conhecimentos e Práticas. Subir uma Aptidão aprendida custa o dobro do novo nível. De 2 para 3 custa 6 pontos.',
        },
      ],
    },
    {
      key: 'equipamentos',
      section: 'recursos',
      title: 'Inventário e Qualidade dos equipamentos',
      summary: 'Quanto você carrega, quando um item quebra e como consertá-lo.',
      tags: 'mochila espaço peso carga artefato desgaste quebrado reparar melhoria manufaturas',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '3 espaços', label: 'no corpo, com acesso rápido' },
            { value: '6 espaços', label: 'na mochila inicial' },
            { value: '1 espaço', label: 'por item comum' },
          ],
        },
        {
          type: 'texto',
          text: 'Tire o item da mochila antes de usar. Pequenos objetos como chaves e documentos quase não ocupam espaço. Um item Discreto não ocupa espaço. Cada efeito Espaçoso acrescenta 2 espaços.',
        },
        {
          type: 'tabela',
          title: 'Qualidade e desgaste',
          head: ['Nível', 'Qualidade', 'Benefício ao usar'],
          rows: [
            ['0', 'Quebrado', 'Não pode usar'],
            ['1', 'Defeituoso', 'Sem bônus'],
            ['2', 'Comprometido', 'Sem bônus'],
            ['3', 'Padrão', 'Sem bônus'],
            ['4', 'Reforçado', '1 Sucesso extra uma vez por sessão'],
            ['5', 'Superior', '1 Sucesso extra até duas vezes por sessão'],
            ['6', 'Obra-Prima', '1 Sucesso extra até três vezes por sessão'],
          ],
        },
        {
          type: 'texto',
          text: 'Anote as Pressões que forem aplicadas ao item usado. Quando o total atingir a Qualidade atual, ele cai um nível. Um item Padrão cai de 3 para 2 com 3 Pressões. Um item Frágil exige uma a menos e um Durável exige uma a mais.',
        },
        {
          type: 'tabela',
          title: 'Consertar ou melhorar',
          head: ['Objetivo', 'Resultado necessário em Manufaturas'],
          rows: [
            ['Recuperar 1 nível perdido', '2 Sucessos'],
            ['Melhorar 1 nível', '2 Sucessos e 2 Adaptações'],
          ],
          note: 'Você precisa de tempo, ferramentas e componentes. Em geral, pode tentar o reparo uma vez por sessão.',
        },
      ],
    },
    {
      key: 'simbolos',
      section: 'especial',
      title: 'Dados e símbolos',
      summary: 'Converta as faces dos dados comuns e escolha o resultado que vale a pena manter.',
      tags: 'd6 d10 d12 conversão números faces sucesso adaptação pressão ícones consequências',
      blocks: [
        {
          type: 'tabela',
          title: 'O que cada símbolo faz',
          head: ['Símbolo', 'Nome', 'Uso'],
          rows: [
            ['✦', 'Sucesso', 'Cumprir a tarefa ou avançar em um Objetivo'],
            ['⟳', 'Adaptação', 'Contornar problemas, mudar a ação ou ajudar'],
            ['✖', 'Pressão', 'Trazer uma complicação para a ação'],
          ],
        },
        {
          type: 'texto',
          text: 'Use a tabela com um dado de seis faces (d6), dez faces (d10) ou doze faces (d12). Uma face vazia não dá símbolos. O traço indica que o dado não tem aquele número.',
        },
        {
          type: 'tabela',
          title: 'Conversão dos dados comuns',
          head: ['Número', 'd6', 'd10', 'd12'],
          rows: [
            ['1 ou 2', 'Vazia', 'Vazia', 'Vazia'],
            ['3 ou 4', '✖', '✖', '✖'],
            ['5', '⟳ ✖', '⟳ ✖', '⟳ ✖'],
            ['6', '✦', '✦', '✦'],
            ['7', '—', '✦ ✦', '✦ ✦'],
            ['8', '—', '✦ ⟳', '✦ ⟳'],
            ['9', '—', '✦ ⟳ ✖', '✦ ⟳ ✖'],
            ['10', '—', '✦ ✦ ✖', '✦ ✦ ✖'],
            ['11', '—', '—', '✦ ⟳ ⟳ ✖'],
            ['12', '—', '—', '✖ ✖'],
          ],
        },
        {
          type: 'lista',
          title: 'Antes de escolher o dado',
          items: [
            'Em Ação Simples, cada Adaptação pode cancelar uma Pressão sua, exceto quando você age por Instinto.',
            'Em Conflito, uma Adaptação pode cancelar uma Pressão de um aliado ou dar um Sucesso a alguém próximo.',
            'Adaptação sozinha não realiza a tarefa. Uma Característica ou um equipamento pode permitir convertê-la em Sucesso.',
            'Cada Pressão que ficar pode trazer uma consequência, inclusive perda de Determinação ou desgaste de um item usado.',
          ],
        },
        {
          type: 'texto',
          text: 'Saiu 6 em um dado e 10 em outro? Se basta 1 Sucesso, o 6 resolve sem Pressão. Se precisa de 2 Sucessos, o 10 entrega os dois junto com uma Pressão.',
        },
      ],
    },
    {
      key: 'cabo-de-guerra',
      section: 'especial',
      title: 'Cabo de Guerra e Propósitos',
      summary: 'Quando o parasita avança e como recuperar o controle.',
      tags: 'suscetível determinação assimilação nível humanidade consciência clareza pessoal coletivo',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '10 níveis', label: 'divididos entre Determinação e Assimilação' },
            { value: '9 e 1', label: 'divisão inicial recomendada, nessa ordem' },
          ],
        },
        {
          type: 'texto',
          text: 'Determinação mede a força da sua vontade. Assimilação mede a influência do parasita. Quando um lado ganha um nível, o outro perde um. Gastar um ponto da reserva normalmente mantém os níveis como estão.',
        },
        {
          type: 'passos',
          title: 'Quando a Determinação acaba',
          items: [
            'Ao gastar ou perder o último ponto, você fica Suscetível. Não pode gastar mais Determinação.',
            'Se sofrer outra perda com a reserva vazia, reduza um nível de Determinação e aumente um de Assimilação.',
            'A nova reserva de Determinação começa cheia, mas fica bloqueada até a Assimilação terminar. O novo ponto de Assimilação já pode ser usado.',
            'Faça a rolagem de Assimilação e anote os símbolos. Escolha e aplique as mutações no próximo momento tranquilo de repouso.',
          ],
        },
        {
          type: 'texto',
          text: 'Exemplo com Determinação 6 e Assimilação 4. Você perde o último ponto de Determinação e fica Suscetível. Se perder mais um, os níveis passam a 5 e 5. Os 5 pontos de Determinação ficam bloqueados durante a transformação.',
        },
        {
          type: 'lista',
          title: 'Como conseguir Clareza de Propósito',
          items: [
            'Você tem dois Propósitos Pessoais e propõe um Coletivo. Um Coletivo precisa de pelo menos mais uma pessoa para ficar ativo.',
            'Cumprir um Propósito ativo pode trazer Clareza. Um Propósito Inerte, sem adesão, não concede esse benefício.',
            'Concluir um arco importante ou viver uma conquista maravilhosa e inesperada também pode trazer Clareza.',
          ],
        },
        {
          type: 'tabela',
          title: 'Escolha o benefício da Clareza',
          head: ['Escolha', 'Resultado'],
          rows: [
            ['Recuperar a vontade', 'Recupere 1 nível completo de Determinação'],
            ['Enfraquecer uma mutação', 'Retire 1 Pressão de uma Assimilação Inoportuna anterior'],
          ],
        },
        {
          type: 'texto',
          text: 'A Pressão retirada deixa de contar para a perda de consciência. O efeito ruim da mutação só desaparece quando você retirar todas as Pressões dela.',
        },
      ],
    },
    {
      key: 'assimilacoes',
      section: 'especial',
      title: 'Assimilações e mutações',
      summary: 'O que rolar quando o parasita avança e como escolher suas novas habilidades.',
      tags: 'mutação carta baralho evolutiva adaptativa inoportuna singular parasita perder controle',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '1d10', label: 'um dado de dez faces para começar' },
            { value: '+1d12 por nível', label: 'um dado de doze faces por nível de Assimilação' },
            { value: '10 Pressões', label: 'limite para perder o controle de vez' },
          ],
        },
        {
          type: 'passos',
          title: 'Quando ganhar um nível de Assimilação',
          items: [
            'Use o novo nível, incluindo o que acabou de ganhar. Se começar a aventura com Assimilação, faça a rolagem também.',
            'Role um dado de dez faces e um de doze por nível de Assimilação. Conte os símbolos de todos os dados.',
            'Some as Pressões obtidas às que ainda estão nas suas Assimilações Inoportunas anteriores.',
            'Se o total atingir 10, você perde o controle da personagem definitivamente. O Assimilador passa a conduzi-la.',
            'Se ficar abaixo de 10, anote todos os símbolos para escolher as mutações no próximo repouso tranquilo.',
          ],
        },
        {
          type: 'tabela',
          title: 'Quais cartas sortear',
          head: ['Resultado', 'Carta', 'O que oferece'],
          rows: [
            ['Cada Sucesso', 'Evolutiva', 'Melhorias nas capacidades'],
            ['Cada Adaptação', 'Adaptativa', 'Benefícios com efeitos desfavoráveis'],
            ['Cada Pressão', 'Inoportuna', 'Deformações ou perda de capacidades'],
            ['Opção da cena', 'Singular', 'Mudanças ligadas ao ambiente'],
          ],
        },
        {
          type: 'lista',
          title: 'Escolher as mutações',
          items: [
            'Cada símbolo obtido também é um ponto para pagar os custos das mutações disponíveis. Gaste todos os pontos.',
            'Você escolhe como distribuir os pontos. Pode deixar cartas de fora e comprar uma habilidade sem comprar as anteriores.',
            'Confira se o novo nível de Assimilação atende aos requisitos. As mutações adquiridas continuam com você mesmo se o nível baixar.',
            'Se conseguir Clareza de Propósito antes de terminar a cena, anule todas as Pressões dessa rolagem.',
          ],
        },
        {
          type: 'texto',
          text: 'Exemplo com Assimilação 2. Role um dado de dez faces e dois de doze. Se conseguir 2 Sucessos, 1 Adaptação e 1 Pressão, sorteie duas cartas Evolutivas, uma Adaptativa e uma Inoportuna.',
        },
        {
          type: 'texto',
          text: 'Se uma das cartas for Assimilação Sensitiva, você pode gastar os 2 Sucessos em Consciência. Essa mutação permite manter um dado adicional quando usar Percepção. Ainda precisa gastar a Adaptação e a Pressão.',
        },
      ],
    },
  ],
};
