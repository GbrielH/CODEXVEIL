/**
 * Guia rápido do Cyberpunk RED: doze cartões de consulta para tirar dúvida no meio da sessão, sem
 * abrir o livro. Escritos pelo Codexveil com palavras nossas; os números foram conferidos no livro
 * importado. É do sistema, não da campanha: nenhum segredo de mesa entra aqui. O site, o app e o
 * Tomo leem daqui.
 */

import type { QuickGuide } from '../quick-guide';

const CP_GUIDE_CARDS: QuickGuide['cards'] = [
  {
    key: 'testes',
    section: 'testes',
    title: 'Como funciona um teste',
    summary: 'Qual dado rolar, o que somar e quanto precisa tirar para conseguir.',
    tags: 'dados rolagem jogar perícia atributo dificuldade DV crítico falha empate ajudar bônus penalidade',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: 'ATRIBUTO + perícia', label: 'sua base' },
          { value: '+ 1d10', label: 'um dado de dez faces' },
          { value: 'Acima da DV', label: 'sucesso contra a dificuldade (DV)' },
          { value: 'Empate', label: 'vence quem se defende' },
        ],
      },
      {
        type: 'passos',
        title: 'Da ideia ao resultado',
        items: [
          'Diga o que quer fazer. Escolha com o mestre a perícia que serve para isso.',
          'Some o atributo ligado à perícia e o nível dela. Sem a perícia, use só o atributo.',
          'Antes de rolar, diga quantos pontos de Sorte vai gastar. Cada ponto soma 1 ao total.',
          'Role 1d10 e some à base, junto com os bônus e as penalidades.',
          'Contra uma dificuldade, precisa passar da DV. Se igualar ou ficar abaixo, falhou.',
          'Contra outra pessoa, cada lado faz seu teste. Quem começou a disputa precisa passar do total de quem se defende.',
        ],
      },
      {
        type: 'tabela',
        title: 'Quanto vale cada dificuldade',
        head: ['Dificuldade', 'DV', 'Exemplo'],
        rows: [
          ['Simples', '9', 'Consertar um item barato'],
          ['Comum', '13', 'Fazer uma curva fechada'],
          ['Difícil', '15', 'Estabilizar alguém à beira da morte'],
          ['Profissional', '17', 'Dar um cavalo de pau'],
          ['Heroico', '21', 'Consertar um item caro'],
          ['Incrível', '24', 'Consertar um item muito caro'],
          ['Lendário', '29', 'Consertar um item luxuoso'],
        ],
        note: 'Com atributo 6 e perícia 4, sua base é 10. Contra DV 15, tirar 5 empata e falha. Tirar 6 dá 16 e resolve.',
      },
      {
        type: 'tabela',
        title: 'Quando o primeiro dado cai em 10 ou 1',
        head: ['Resultado natural', 'O que fazer', 'Exemplo com base 10'],
        rows: [
          ['10, sucesso crítico', 'Role mais 1d10 e some', '10 + 10 + 7 = 27'],
          ['1, falha crítica', 'Role mais 1d10 e subtraia', '10 + 1 − 7 = 4'],
        ],
        note: 'Só o primeiro dado dispara o crítico. Mesmo que o segundo dê 10 ou 1, pare por aí. Ainda vale comparar o total com a dificuldade.',
      },
      {
        type: 'tabela',
        title: 'O que ajuda ou atrapalha',
        head: ['Situação', 'Na rolagem'],
        rows: [
          ['Gastar Sorte antes de rolar', '+1 por ponto'],
          ['Levar quatro vezes o tempo normal', '+1 uma vez'],
          ['Acertar uma perícia que ajude na tarefa', '+1 na próxima tentativa'],
          ['Pouca luz', '−1'],
          ['Nunca fez isso antes', '−1'],
          ['Faltam as ferramentas certas', '−2'],
        ],
        note: 'O mestre decide quais condições se aplicam. As penalidades se somam.',
      },
      {
        type: 'lista',
        title: 'Ajudar e tentar de novo',
        items: [
          'Você ou um colega pode fazer um teste de outra perícia que ajude na tarefa. Se o mestre aceitar e der certo, ganha o +1 de ajuda.',
          'A ajuda vale uma vez. Várias ajudas não somam vários pontos.',
          'Falhou? Para repetir, melhore suas chances. Pode ser com mais tempo, uma ferramenta melhor ou a ajuda de alguém.',
        ],
      },
      {
        type: 'dica',
        text: 'O Codexveil mostra a conta da rolagem, com os bônus e as penalidades. Se sair 10 ou 1 natural, ele rola o segundo dado e mostra o resultado.',
      },
    ],
  },
  {
    key: 'turno',
    section: 'combate',
    title: 'Turno, dano e ferimento',
    summary: 'O que cabe no seu turno e o que acontece quando os pontos de vida (PV) caem.',
    tags: 'iniciativa ação movimento MOVE morte ferido estabilizar correr levantar rodada',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: 'Reflexos + 1d10', label: 'iniciativa, do maior para o menor' },
          { value: '3 segundos', label: 'duração aproximada do turno' },
          { value: '1 movimento + 1 Ação', label: 'o que você pode fazer' },
        ],
      },
      {
        type: 'lista',
        title: 'O seu turno',
        items: [
          'Na iniciativa, role Reflexos (REF) + 1d10. Quem empatar rola de novo até desempatar.',
          'Seu Movimento (MOVE) dá a quantidade de quadrados que pode andar. Cada quadrado tem 2 metros.',
          'Dá para andar, agir e continuar andando até gastar o movimento. Com MOVE 5, são 10 metros no total.',
        ],
      },
      {
        type: 'tabela',
        title: 'Ações comuns',
        head: ['O que fazer', 'Quanto custa'],
        rows: [
          ['Atacar ou agarrar', '1 Ação'],
          ['Correr depois de se mover', '1 Ação para mover de novo'],
          ['Recarregar ou guardar uma arma', '1 Ação'],
          ['Sacar uma arma à mão ou largá-la', 'Não gasta Ação'],
          ['Equipar ou soltar um escudo', '1 Ação'],
          ['Usar uma perícia ou um objeto', '1 Ação'],
          ['Estabilizar alguém', '1 Ação'],
          ['Levantar depois de cair', '1 Ação'],
          ['Entrar num veículo', '1 Ação'],
          ['Esperar um gatilho para agir', 'Reserve a sua Ação'],
        ],
        note: 'Caído, você não pode usar o movimento até se levantar. Para sacar uma arma, precisa de uma mão livre.',
      },
      {
        type: 'texto',
        text: 'Para agir mais tarde na rodada, diga o que vai fazer, contra quem e em que momento ou situação. Quando chegar a hora, faça o combinado ou desista. A Ação não passa para a rodada seguinte.',
      },
      {
        type: 'lista',
        title: 'Todo teste de perícia',
        items: [
          'Atributo (STAT) + perícia + 1d10. Precisa passar da dificuldade (DV). Empate falha.',
          'Tirou 10 no dado? Role outro dado de dez faces e some. Tirou 1? Role outro e subtraia. Só uma vez.',
          'Sorte (LUCK) entra antes de rolar. Cada ponto gasto soma 1. Os pontos voltam na sessão seguinte.',
        ],
      },
      {
        type: 'tabela',
        title: 'Estados de ferimento',
        head: ['Estado', 'Quando', 'O que muda', 'DV para estabilizar'],
        rows: [
          ['Levemente ferido', 'Perdeu algum PV', 'Nada', '10'],
          ['Gravemente ferido', 'Menos da metade dos PV', '−2 em todas as Ações', '13'],
          [
            'Mortalmente ferido',
            'Menos de 1 PV',
            '−4 em todas as Ações, −6 no MOVE (mínimo 1) e Teste de Morte no começo de cada turno',
            '15',
          ],
        ],
        note: 'Vale só o estado mais grave em que você se encontra. O Codexveil aplica as penalidades nas rolagens e no limite de movimento do mapa, e mostra a conta.',
      },
      {
        type: 'lista',
        title: 'Teste de Morte',
        items: [
          'Role 1d10 e some as penalidades de morte. Precisa dar MENOS que o seu CORPO. Dez natural sempre falha. Falhou uma vez, morreu.',
          'Cada teste que você passa soma +1 na rolagem do próximo.',
          'Levar dano de ataque estando mortalmente ferido causa uma lesão crítica e soma +1 no Teste de Morte.',
        ],
      },
      {
        type: 'lista',
        title: 'Voltar a ficar de pé',
        items: [
          'Estabilizar custa 1 Ação. Role Técnica (TECH) + Primeiros Socorros ou Paramédico + 1d10 contra a DV do estado.',
          'Mortalmente ferido e estabilizado, você volta com 1 PV e fica 1 minuto desacordado.',
          'Depois disso, cada dia inteiro de descanso devolve PV iguais ao seu CORPO.',
        ],
      },
    ],
  },
  {
    key: 'distancia',
    section: 'combate',
    title: 'Combate à distância',
    summary: 'Como atirar, o que muda com a distância e os modos de tiro.',
    tags: 'tiro arma pistola rifle automático supressivo granada explosivo mira cabeça escopeta DV',
    blocks: [
      {
        type: 'passos',
        title: 'Atirar em 4 passos',
        items: [
          'Veja a distância até o alvo e ache a DV da sua arma na tabela.',
          'Role REF + perícia da arma + 1d10. Precisa PASSAR da DV; empate é do defensor.',
          'Acertou? Role o dano da arma.',
          'Tire do dano o SP da armadura no local atingido (corpo, se você não mirou). O que sobrar sai dos PV, e a armadura perde 1 de SP.',
        ],
      },
      {
        type: 'dica',
        text: 'Na ficha: aba Jogo, bloco Ataques. Escolha a distância e o Codexveil calcula DV, bônus e penalidades sozinho.',
      },
      {
        type: 'tabela',
        title: 'DV do tiro pela distância (em metros)',
        head: ['Arma', '0–6', '7–12', '13–25', '26–50', '51–100', '101–200', '201–400', '401–800'],
        rows: [
          ['Pistola', '13', '15', '20', '25', '30', '30', '–', '–'],
          ['SMG (submetralhadora)', '15', '13', '15', '20', '25', '25', '30', '–'],
          ['Escopeta (balote)', '13', '15', '20', '25', '30', '35', '–', '–'],
          ['Rifle de assalto', '17', '16', '15', '13', '15', '20', '25', '30'],
          ['Rifle de precisão', '30', '25', '25', '20', '15', '16', '17', '20'],
          ['Arco e besta', '15', '13', '15', '17', '20', '22', '–', '–'],
          ['Lança-granadas', '16', '15', '15', '17', '20', '22', '25', '–'],
          ['Lança-mísseis', '17', '16', '15', '15', '20', '20', '25', '30'],
        ],
        note: 'Menor é mais fácil. O traço quer dizer que a arma não alcança.',
      },
      {
        type: 'lista',
        title: 'Desviar de bala',
        items: [
          'Só quem tem REF 8 ou mais pode tentar.',
          'Quem desvia rola DEX + Evasão + 1d10, e esse total vira a DV do tiro no lugar da tabela.',
        ],
      },
      {
        type: 'lista',
        title: 'Modos de tiro',
        items: [
          'Cadência 2 (CDT 2): dois tiros na mesma Ação. Cadência 1: um só.',
          'Tiro mirado: gasta a Ação inteira num único tiro, com −8 no teste. Na cabeça, o dano que passar da armadura vale em dobro. Na mão, 1 de dano que passe já faz o alvo largar o que segura. Na perna, 1 de dano que passe quebra a perna.',
          'Automático (SMG e rifle de assalto): 1 Ação e 10 balas, com a perícia Disparo Automático e a tabela própria. Role 2d6 e multiplique pelo quanto passou da DV, até ×3 na SMG e ×4 no rifle.',
          'Supressivo: 1 Ação e 10 balas. Quem está a pé, à vista, sem cobertura e a até 25 m rola WILL + Concentração + 1d10 contra o seu REF + Disparo Automático + 1d10; quem perde corre para a cobertura no próximo movimento.',
          'Cartucho de chumbo (escopeta): um teste contra DV 13; todos à sua frente a até 6 m levam 3d6. Não dá para mirar.',
          'Explosivo: pega tudo num quadrado de 10 m por 10 m. Errou? O mestre decide onde caiu.',
        ],
      },
      {
        type: 'tabela',
        title: 'DV do tiro automático',
        head: ['Arma', '0–6', '7–12', '13–25', '26–50', '51–100'],
        rows: [
          ['SMG', '20', '17', '20', '25', '30'],
          ['Rifle de assalto', '22', '20', '17', '20', '25'],
        ],
      },
      {
        type: 'lista',
        title: 'Cobertura e recarga',
        items: [
          'Cobertura é tudo ou nada: atrás de algo que segure o tiro, você não é atingido. Ela tem PV próprios e some quando eles acabam.',
          'Exemplos de PV: mesa virada 5, balcão de madeira 20, porta de carro 25, vidro blindado grosso 30, bloco de motor 50.',
          'Recarregar gasta a sua Ação e troca o carregador inteiro. Sacar a arma que está à mão não gasta Ação; guardar gasta.',
        ],
      },
    ],
  },
  {
    key: 'corpo-a-corpo',
    section: 'combate',
    title: 'Corpo a corpo',
    summary: 'Lâminas, socos, artes marciais, agarrar e derrubar.',
    tags: 'faca espada soco briga artes marciais agarrar estrangular derrubar evasão',
    blocks: [
      {
        type: 'passos',
        title: 'Bater em 3 passos',
        items: [
          'O alvo precisa estar a até 2 m (um quadrado).',
          'Você rola DEX + Armas Brancas (ou Briga, ou Artes Marciais) + 1d10. O alvo rola DEX + Evasão + 1d10. Empate é do defensor.',
          'Passou? Role o dano e tire a armadura.',
        ],
      },
      {
        type: 'tabela',
        title: 'Armas brancas',
        head: ['Tipo', 'Exemplos', 'Dano', 'Ataques por Ação', 'Dá para esconder?'],
        rows: [
          ['Leve', 'faca, machadinha', '1d6', '2', 'Sim'],
          ['Média', 'taco, facão, pé de cabra', '2d6', '2', 'Não'],
          ['Pesada', 'espada, cano de ferro', '3d6', '2', 'Não'],
          ['Muito pesada', 'motosserra, marreta', '4d6', '1', 'Não'],
        ],
        note: 'Arma branca ignora metade da armadura do alvo (arredonde o SP que sobra para cima). Com CORPO 8 ou mais, dá para usar com uma mão a arma feita para duas.',
      },
      {
        type: 'tabela',
        title: 'Dano de Briga e Artes Marciais',
        head: ['CORPO', '4 ou menos', '5 a 6', '7 a 10', '11 ou mais'],
        rows: [['Dano', '1d6', '2d6', '3d6', '4d6']],
        note: 'Briga: a armadura inteira protege, e quem tem Cyberbraço (prótese médica não conta) causa pelo menos 2d6. Artes Marciais: ignora metade da armadura.',
      },
      {
        type: 'lista',
        title: 'Agarrar, estrangular e derrubar',
        items: [
          'Agarrar: 1 Ação e uma mão livre. Os dois rolam DEX + Briga + 1d10. Venceu? Segura a pessoa ou toma o que ela tem na mão.',
          'Enquanto durar, os dois têm −2 em todas as Ações, e quem está preso não usa a Ação de Movimento: é arrastado por quem segura.',
          'Estrangular: 1 Ação, dano igual ao seu CORPO direto nos PV, sem armadura. Três rodadas seguidas e o alvo desmaia.',
          'Derrubar: 1 Ação, dano igual ao seu CORPO direto nos PV; o alvo cai e se solta. Quem está no chão gasta uma Ação para levantar antes de se mover.',
          'Para escapar, gaste 1 Ação e vença a disputa de agarrar.',
        ],
      },
      {
        type: 'dica',
        text: 'Contra golpe, qualquer pessoa pode se defender com Evasão. A exigência de REF 8 é só para desviar de bala.',
      },
    ],
  },
  {
    key: 'defesa',
    section: 'combate',
    title: 'Defesa: como não levar tiro nem pancada',
    summary: 'Quando se esquivar, quando procurar cobertura e quanto a armadura segura.',
    tags: 'esquiva desviar bala bloquear proteção escudo cobertura esconder reflexos destreza',
    blocks: [
      {
        type: 'texto',
        text: 'Não existe um número fixo de Defesa. Quem ataca precisa passar de uma dificuldade (DV) ou da sua rolagem. Se acertar, a armadura reduz o dano.',
      },
      {
        type: 'numeros',
        items: [
          { value: 'DEX + Evasão + 1d10', label: 'esquiva com sua Destreza (DEX)' },
          { value: 'REF 8 ou mais', label: 'Reflexos (REF) para tentar desviar de bala' },
          { value: 'Empate', label: 'o ataque erra' },
        ],
      },
      {
        type: 'tabela',
        title: 'O que o atacante precisa superar',
        head: ['Ataque', 'Como você se defende'],
        rows: [
          ['Tiro com REF abaixo de 8', 'DV da arma pela distância'],
          ['Tiro com REF 8 ou mais', 'Escolha a DV da tabela ou sua esquiva'],
          ['Soco, faca ou golpe de artes marciais', 'Role a esquiva, mesmo com REF baixo'],
          ['Tentativa de agarrar', 'Role DEX + Briga + 1d10'],
        ],
        note: 'Se escolher esquivar do tiro, sua rolagem substitui a DV da tabela. Vale o resultado dos dados, mesmo que fique abaixo da DV original.',
      },
      {
        type: 'passos',
        title: 'Exemplo de uma esquiva',
        items: [
          'Alguém dispara uma pistola a 5 metros. Pela distância, o tiro precisa passar de 13.',
          'Você tem REF 8 e escolhe desviar. Sua DEX é 7 e sua Evasão é 5.',
          'Sai 6 no dado. Sua esquiva dá 7 + 5 + 6 = 18.',
          'Com 18, o atacante empata e erra. Com 19, acerta e rola o dano.',
        ],
      },
      {
        type: 'tabela',
        title: 'Se acertar, quanto a armadura segura?',
        head: ['Ataque', 'Proteção (SP) que vale'],
        rows: [
          ['Tiro ou golpe de Briga', 'SP inteiro'],
          ['Arma branca ou Artes Marciais', 'Metade do SP, arredondada para cima'],
          ['Estrangulamento, fogo ou veneno', 'Ignora a armadura'],
        ],
        note: 'Use a proteção do local atingido. Um golpe de faca contra SP 11 enfrenta SP 6. Se causar 9 de dano, passam 3 e a proteção cai de 11 para 10.',
      },
      {
        type: 'lista',
        title: 'Cobertura',
        items: [
          'Fique atrás de algo que pare uma bala e esconda você do atirador. Se ele consegue ver você, não há cobertura parcial.',
          'A cobertura tem pontos de vida (PV) próprios. O inimigo pode mudar de posição para enxergar você ou atacar a barreira.',
          'Quando os PV da barreira acabam, ela cai. O dano que sobrou daquele tiro se perde. O próximo já pode acertar você.',
          'Explosões são a exceção. Se a explosão destruir a cobertura, você sofre o dano inteiro. Se a cobertura aguentar, ela protege você.',
        ],
      },
      {
        type: 'lista',
        title: 'Escudo balístico',
        items: [
          'Tem 10 PV, ocupa uma mão e serve de cobertura móvel. Equipar ou soltar custa 1 Ação.',
          'Se puder ver quem ataca, você pode pôr o escudo na frente. Nesse ataque, abre mão da esquiva.',
          'Um tiro ainda precisa passar da DV pela distância. Se acertar, o escudo recebe todo o dano.',
          'Com 0 PV, o escudo deixa de proteger até ser consertado. Ainda ocupa a mão até você soltá-lo.',
        ],
      },
    ],
  },
  {
    key: 'recursos',
    section: 'recursos',
    title: 'PV, Sorte, armadura e recuperação',
    summary: 'Quanto você aguenta, o que pode gastar e como recuperar os pontos de vida (PV).',
    tags: 'vida saúde cura curar descanso dormir recuperar limite máximo blindagem SP reparo consertar LUCK',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '10 + 5 × média', label: 'PV máximos pela média de Corpo e Vontade' },
          { value: '+1 por ponto', label: 'Sorte gasta antes de rolar' },
          { value: 'CORPO em PV', label: 'cura por dia inteiro de descanso após estabilizar' },
        ],
      },
      {
        type: 'passos',
        title: 'Quantos PV você tem',
        items: [
          'Some Corpo (BODY) e Vontade (WILL) e divida por 2. Arredonde a média para cima.',
          'Multiplique essa média por 5 e some 10. Esse é o máximo de PV.',
          'Com Corpo 6 e Vontade 7, a média de 6,5 vira 7. Você começa com 10 + 5 × 7 = 45 PV.',
        ],
      },
      {
        type: 'tabela',
        title: 'O que gastar e quando volta',
        head: ['Recurso', 'Como diminui', 'Como volta'],
        rows: [
          ['PV', 'Dano sofrido', 'Cura até o máximo'],
          ['Sorte (LUCK)', 'Bônus na rolagem', 'Cheia no início da sessão'],
          ['Proteção (SP) da roupa', 'Dano que atravessa', 'Conserto'],
          ['SP da blindagem implantada', 'Dano que atravessa', '1 por dia de descanso'],
        ],
        note: 'Sua reserva de Sorte é igual ao atributo Sorte. Com 6 pontos, se gastar 2 para somar +2 na rolagem, sobram 4 para a sessão.',
      },
      {
        type: 'lista',
        title: 'Como a armadura se desgasta',
        items: [
          'Cabeça e corpo têm proteção separada. Sem um ataque mirado na cabeça, use a proteção do corpo.',
          'Se houver mais de uma proteção no mesmo lugar, use só o maior SP. Some as peças separadamente apenas para saber o que precisa de conserto.',
          'Com munição comum, se o dano passar do SP, tire a diferença dos PV. Todas as proteções daquele local perdem 1 de SP.',
          'Se a proteção segurar todo o dano, não perde SP. Uma lesão crítica ainda pode causar dano direto.',
          'Com SP 11 e um tiro de 15 no corpo, você perde 4 PV e o SP do corpo cai para 10. O da cabeça continua como estava.',
        ],
      },
      {
        type: 'tabela',
        title: 'Proteção nova e peso da armadura',
        head: ['Armadura', 'SP', 'Penalidade'],
        rows: [
          ['Couro', '4', 'Nenhuma'],
          ['Kevlar', '7', 'Nenhuma'],
          ['Blindagem Leve ou Traje Corporal', '11', 'Nenhuma'],
          ['Blindagem Média', '12', '−2'],
          ['Blindagem Pesada', '13', '−2'],
          ['Flak', '15', '−4'],
          ['Metalgear', '18', '−4'],
        ],
        note: 'A penalidade reduz Reflexos, Destreza e Movimento. Se usar peças diferentes na cabeça e no corpo, aplique só a maior penalidade.',
      },
      {
        type: 'tabela',
        title: 'Primeiro, estabilize o ferimento',
        head: ['Estado', 'Dificuldade (DV)', 'Quando consegue'],
        rows: [
          ['Leve', '10', 'Pode começar a recuperação'],
          ['Grave', '13', 'Pode começar a recuperação'],
          ['Mortal', '15', 'Volta a 1 PV e desmaia por 1 minuto'],
        ],
        note: 'Gaste 1 Ação. Role Técnica + Primeiros Socorros ou Paramédico + 1d10 e passe da DV. Você pode estabilizar outra pessoa ou a si mesmo.',
      },
      {
        type: 'lista',
        title: 'Descanso e cura',
        items: [
          'Depois de estabilizado, descanse um dia inteiro para recuperar PV iguais ao seu Corpo, sem passar do máximo.',
          'Com Corpo 6 e 20 de 45 PV, um dia de descanso leva você a 26 PV. Com Anticorpos Reforçados, a cura dobra e você chega a 32.',
          'Se sofrer dano de novo, precisa se estabilizar outra vez para voltar a se recuperar.',
          'A Malha Subdérmica e a Armadura Subdérmica recuperam 1 de SP por dia de descanso, até o máximo de cada uma.',
          'Recuperar PV não resolve uma lesão crítica. O socorro rápido suspende o efeito pelo resto do dia. O tratamento remove o efeito de vez.',
        ],
      },
      {
        type: 'tabela',
        title: 'Consertar uma peça de armadura',
        head: ['Peça', 'DV', 'Tempo'],
        rows: [
          ['Couro', '9', '1 hora'],
          ['Kevlar', '13', '6 horas'],
          ['Blindagem Leve ou Média', '17', '1 dia'],
          ['Blindagem Pesada ou Flak', '21', '1 semana'],
          ['Traje Corporal', '24', '2 semanas'],
          ['Metalgear', '29', '1 mês'],
        ],
        note: 'O conserto depende da faixa de preço da peça. Use Técnica + Tecnologia Básica + 1d10. Se falhar, você percebe na metade do tempo e precisa recomeçar.',
      },
      {
        type: 'dica',
        text: 'O Codexveil calcula os PV máximos, o estado de ferimento e a proteção de cada local. Ao aplicar um dia de descanso, calcula a cura e recupera a proteção dos implantes.',
      },
    ],
  },
  {
    key: 'trauma-team',
    section: 'recursos',
    title: 'Trauma Team',
    summary: 'A ambulância armada: planos, chamada, chegada e preço do hospital.',
    tags: 'médico ambulância hospital plano prata executivo resgate preço tratamento',
    blocks: [
      {
        type: 'texto',
        text: 'O Trauma Team é um serviço particular de resgate: desce de aeronave no meio do tiroteio, pega o cliente e vai embora. Só atende quem paga o plano.',
      },
      {
        type: 'tabela',
        title: 'Planos',
        head: ['Plano', 'Por mês', 'O que cobre'],
        rows: [
          [
            'Prata',
            '500 eb',
            'Resgate e atendimento de paramédico. Cirurgia é cobrada à parte, pelo preço do hospital.',
          ],
          ['Executivo', '1.000 eb', 'Resgate e tratamento, inclusive cirurgia, sem cobrar a mais.'],
        ],
        note: 'Você pode usar o seu plano para salvar um amigo, mas só uma pessoa por vez.',
      },
      {
        type: 'passos',
        title: 'Como chamar',
        items: [
          'Chamar gasta 1 Ação, e você precisa estar ferido.',
          'Com o cartão registrado num Agente ligado a um biomonitor, a chamada sai sozinha quando os seus PV ficam abaixo do CORPO ou quando uma lesão arranca uma parte do corpo.',
          'Role 1d6: é em quantas rodadas a equipe chega. Ela entra no topo da iniciativa.',
          'Vêm cinco pessoas (médico, assistente, piloto e dois seguranças) num AV-4 armado. O objetivo é colocar o cliente a bordo e sair, não vencer a briga de vocês.',
        ],
      },
      {
        type: 'dica',
        text: 'Chamar por arranhão irrita a equipe, e na próxima vez ela pode demorar a lembrar de você.',
      },
      {
        type: 'tabela',
        title: 'Preço do hospital',
        head: ['Tratamento mais difícil da visita', 'Preço'],
        rows: [
          ['DV 10', '50 eb'],
          ['DV 13', '100 eb'],
          ['DV 15', '500 eb'],
          ['DV 17 ou mais', '1.000 eb'],
        ],
        note: 'Paga-se só o tratamento mais difícil; o resto vem junto. Passar a noite internado custa 100 eb.',
      },
    ],
  },
  {
    key: 'netrunning',
    section: 'especial',
    title: 'Netrunning',
    summary: 'Como o Netrunner invade um sistema enquanto o resto da equipe segura a porta.',
    tags: 'hacker net rede arquitetura interface programa black ice cyberdeck vírus senha arquivo',
    blocks: [
      {
        type: 'passos',
        title: 'Uma invasão, do começo ao fim',
        items: [
          'Chegue a até 6 m de um ponto de acesso, sem parede no meio.',
          'Conecte-se (1 Ação NET). O sistema invadido se chama Arquitetura e funciona como um prédio: você desce andar por andar.',
          'Cada andar guarda uma senha, um arquivo, um nó de controle (câmera, porta, torreta) ou um Black ICE, o programa que ataca invasores.',
          'Resolva o andar com Interface + 1d10 contra a DV dele e continue descendo.',
          'Desconecte-se (1 Ação NET) antes de se afastar. Sair do alcance ainda conectado derruba você e solta tudo o que os Black ICE encontrados causam.',
        ],
      },
      {
        type: 'tabela',
        title: 'Ações NET por turno',
        head: ['Posto de Interface', '1 a 3', '4 a 6', '7 a 9', '10'],
        rows: [['Ações NET', '2', '3', '4', '5']],
        note: 'No turno você escolhe: as Ações NET ou 1 Ação comum. O movimento vale nos dois casos.',
      },
      {
        type: 'lista',
        title: 'O que a Interface faz',
        items: [
          'Backdoor (porta dos fundos): passa por senhas e bloqueios.',
          'Pathfinder (desbravador): mostra o que há nos próximos andares.',
          'Eye-Dee (identificar): diz o que é um arquivo e quanto vale.',
          'Control (controle): assume o que está ligado à Arquitetura, como câmeras e torretas.',
          'Cloak (camuflagem): esconde os seus rastros antes de sair.',
          'Scanner: acha pontos de acesso por perto. É a única que usa a Ação comum, não a Ação NET.',
          'Slide (escapar): foge de um Black ICE para o andar vizinho; uma tentativa por turno.',
          'Zap (choque): ataque sem programa, 1d6 no programa ou direto na cabeça do rival.',
          'Virus (vírus): só no último andar; é o único jeito de deixar uma mudança que fica depois que você sai.',
        ],
      },
      {
        type: 'lista',
        title: 'Briga na rede',
        items: [
          'Atacar com programa: Interface + ATK do programa + 1d10 contra Interface (ou DEF) do alvo + 1d10.',
          'Dano no cérebro sai direto dos seus PV, sem armadura.',
          'Ao encontrar um Black ICE: Interface + 1d10 contra a Velocidade dele + 1d10. Se ele vencer, acerta você na hora e depois age todo turno, no topo da iniciativa.',
          'Programa com REZ 0 desliga; gaste 2 Ações NET (desativar e ativar) para usá-lo de novo.',
        ],
      },
      {
        type: 'dica',
        text: 'Mover-se entre andares liberados e copiar um arquivo encontrado não gastam Ação NET.',
      },
    ],
  },
  {
    key: 'veiculos',
    section: 'especial',
    title: 'Veículos e Reputação',
    summary: 'Dirigir sob tiro, bater o carro e o quanto o seu nome pesa.',
    tags: 'carro moto direção manobra colisão batida fama facedown encarada',
    blocks: [
      {
        type: 'lista',
        title: 'Ao volante',
        items: [
          'Entrar gasta 1 Ação, e ligar o motor gasta outra. Sair é só movimento.',
          'Ligou o veículo? Quem dirige vai para o topo da iniciativa e usa o MOVE do veículo.',
          'Se REF + perícia de condução passar de 9, dirigir normalmente não gasta Ação. Se não passar, gaste a Ação em todo turno num teste DV 10.',
          'Sem plugues de interface, uma das mãos fica no volante.',
        ],
      },
      {
        type: 'tabela',
        title: 'Manobras: REF + condução + 1d10',
        head: ['Manobra', 'DV'],
        rows: [
          ['Desviar, curva fechada, freada de emergência, pousar', '13'],
          ['Cavalo de pau, salto, acrobacia aérea', '17'],
        ],
        note: 'Uma manobra usa a Ação e o movimento do turno. Falhou, perdeu o controle.',
      },
      {
        type: 'lista',
        title: 'Batidas e tiros',
        items: [
          'Colisão: 6d6 nos dois lados, e todos os envolvidos sofrem uma lesão crítica.',
          'A pé, saia da frente com DEX + Evasão + 1d10 contra DV 13.',
          'O veículo tem PDE (os PV dele). Em 0, para de andar e deixa de servir de cobertura.',
          'Vidro comum não protege: dá para acertar quem está dentro.',
        ],
      },
      {
        type: 'texto',
        text: 'Reputação vai de 0 a 10 e mede até onde a sua fama chegou. O mestre dá quando você faz algo de que as pessoas vão falar. Covardia e traição também dão fama, só que ruim.',
      },
      {
        type: 'tabela',
        title: 'Quem já ouviu falar de você',
        head: ['Nível', 'Alcance'],
        rows: [
          ['1', 'Quem estava lá'],
          ['2 a 3', 'Amigos, depois colegas e conhecidos'],
          ['4', 'O seu pedaço da cidade'],
          ['5 a 6', 'Gente de fora sabe o nome, depois o rosto'],
          ['7 a 9', 'Notícias de vez em quando, depois sempre'],
          ['10', 'O mundo inteiro'],
        ],
        note: 'Ao conhecer alguém, role 1d10: se sair menos que a Reputação da outra pessoa, você já ouviu falar dela.',
      },
      {
        type: 'dica',
        text: 'Encarada (Facedown): os dois rolam COOL + Reputação + 1d10. Quem perde recua, ou fica com −2 nas Ações contra o rival até vencê-lo uma vez. Fama de covarde conta como número negativo.',
      },
    ],
  },
  {
    key: 'lesoes',
    section: 'combate',
    title: 'Lesões críticas',
    summary: 'O que acontece quando dois dados de dano caem em 6.',
    tags: 'crítico braço perna olho cabeça ferimento tratamento cirurgia paramédico',
    blocks: [
      {
        type: 'lista',
        title: 'Quando e quanto',
        items: [
          'Dois ou mais dados de dano caíram em 6: lesão crítica, mesmo que a armadura tenha segurado o golpe.',
          'O alvo perde mais 5 PV direto, sem armadura, e sofre o efeito da tabela.',
          'Role 2d6: tabela do corpo; se o tiro foi mirado na cabeça, tabela da cabeça. Repetiu uma lesão que a pessoa já tem? Role de novo.',
        ],
      },
      {
        type: 'tabela',
        title: 'No corpo (2d6)',
        head: ['2d6', 'Lesão', 'Efeito', 'Socorro rápido', 'Tratamento'],
        rows: [
          ['2', 'Braço perdido', 'Larga o que segurava · Morte +1', '–', 'Cirurgia 17'],
          ['3', 'Mão perdida', 'Larga o que segurava · Morte +1', '–', 'Cirurgia 17'],
          ['4', 'Pulmão colapsado', '−2 no MOVE · Morte +1', 'Paramédico 15', 'Cirurgia 15'],
          [
            '5',
            'Costelas quebradas',
            'Andou mais de 4 m a pé: mais 5 de dano',
            'Paramédico 13',
            'Paramédico 15 ou Cirurgia 13',
          ],
          [
            '6',
            'Braço quebrado',
            'Não usa o braço',
            'Paramédico 13',
            'Paramédico 15 ou Cirurgia 13',
          ],
          [
            '7',
            'Objeto alojado',
            'Andou mais de 4 m a pé: mais 5 de dano',
            'Primeiros Socorros 13',
            'O socorro rápido já resolve',
          ],
          ['8', 'Perna quebrada', '−4 no MOVE', 'Paramédico 13', 'Paramédico 15 ou Cirurgia 13'],
          [
            '9',
            'Músculo rompido',
            '−2 em ataques corpo a corpo',
            'Primeiros Socorros 13',
            'O socorro rápido já resolve',
          ],
          [
            '10',
            'Lesão na coluna',
            'Sem Ação no próximo turno · Morte +1',
            'Paramédico 15',
            'Cirurgia 15',
          ],
          ['11', 'Dedos esmagados', '−4 com essa mão', 'Paramédico 13', 'Cirurgia 15'],
          ['12', 'Perna perdida', '−6 no MOVE, não desvia · Morte +1', '–', 'Cirurgia 17'],
        ],
        note: '“Morte +1”: o seu Teste de Morte fica 1 ponto mais difícil. O MOVE nunca cai abaixo de 1.',
      },
      {
        type: 'tabela',
        title: 'Na cabeça (2d6)',
        head: ['2d6', 'Lesão', 'Efeito', 'Socorro rápido', 'Tratamento'],
        rows: [
          ['2', 'Olho perdido', '−4 em tiros e em ver · Morte +1', '–', 'Cirurgia 17'],
          ['3', 'Lesão cerebral', '−2 em tudo · Morte +1', '–', 'Cirurgia 17'],
          ['4', 'Olho ferido', '−2 em tiros e em ver', 'Paramédico 15', 'Cirurgia 13'],
          ['5', 'Concussão', '−2 em tudo', 'Primeiros Socorros 13', 'O socorro rápido já resolve'],
          ['6', 'Maxilar quebrado', '−4 ao falar', 'Paramédico 13', 'Paramédico ou Cirurgia 13'],
          [
            '7',
            'Objeto alojado',
            'Andou mais de 4 m a pé: mais 5 de dano',
            'Primeiros Socorros 13',
            'O socorro rápido já resolve',
          ],
          ['8', 'Trauma no pescoço', 'Morte +1', 'Paramédico 13', 'Paramédico ou Cirurgia 13'],
          [
            '9',
            'Crânio rachado',
            'Tiro mirado na cabeça multiplica por 3 em vez de 2 · Morte +1',
            'Paramédico 15',
            'Paramédico ou Cirurgia 15',
          ],
          [
            '10',
            'Ouvido ferido',
            'Andou mais de 4 m: não se move no próximo turno · −2 em ouvir',
            'Paramédico 13',
            'Cirurgia 13',
          ],
          ['11', 'Traqueia esmagada', 'Não fala · Morte +1', '–', 'Cirurgia 15'],
          [
            '12',
            'Orelha perdida',
            'Andou mais de 4 m: não se move no próximo turno · −4 em ouvir · Morte +1',
            '–',
            'Cirurgia 17',
          ],
        ],
      },
      {
        type: 'lista',
        title: 'Como cuidar',
        items: [
          'Socorro rápido: 1 minuto, tira o efeito pelo resto do dia. Dá para fazer em si mesmo.',
          'Tratamento: 4 horas, tira o efeito de vez. Só outra pessoa pode fazer. Cirurgia é só do Medtech.',
          'Lesão numa parte de cromo: quem conserta usa Cybertecnologia, na mesma DV e no mesmo tempo.',
        ],
      },
    ],
  },
  {
    key: 'humanidade',
    section: 'especial',
    title: 'Humanidade e cyberpsicose',
    summary: 'Por que o cromo cobra um preço e como cuidar da cabeça.',
    tags: 'sanidade empatia EMP terapia cromo cyberware ciberpsicose classe médica trauma',
    blocks: [
      {
        type: 'texto',
        text: 'Humanidade é o quanto o personagem ainda se sente gente. Quando ela cai, a Empatia (EMP) cai junto, e as perícias de conviver com os outros pioram. Se acabar, vem a cyberpsicose: o mestre passa a conduzir o personagem.',
      },
      {
        type: 'lista',
        title: 'O que tira Humanidade',
        items: [
          'Instalar cromo que melhora o corpo além do normal. O preço é cobrado na instalação, não no uso.',
          'Viver algo terrível: tortura ou uma morte horrível (1d6); cativeiro, abuso ou um mês numa zona de guerra (2d6). Quem decide é o mestre.',
          'Algumas drogas de rua.',
        ],
      },
      {
        type: 'lista',
        title: 'O que não tira',
        items: [
          'Cyberware de classe médica: só substitui a parte que faltava. Não dá bônus, não aceita opções e não custa Humanidade.',
          'Cirurgia estética comum e a de afirmação de gênero.',
        ],
      },
      {
        type: 'tabela',
        title: 'Terapia (uma semana inteira cada)',
        head: ['Terapia', 'Preço', 'Recupera'],
        rows: [
          ['Padrão', '500 eb', '2d6 do que foi perdido'],
          ['Extrema', '1.000 eb', '4d6 do que foi perdido'],
          ['Vício', '1.000 eb', 'Livra de um vício'],
        ],
        note: 'Ninguém volta ao começo sem tirar implantes: cada peça de cromo que custou Humanidade abaixa o seu máximo em 2 (4 no borgware).',
      },
      {
        type: 'dica',
        text: 'No Codexveil o número da Humanidade é segredo do mestre. Na ficha você lê a frase “como você se sente” e vê o corpo falhar na aba Cromo: quanto mais a imagem falha, pior você está.',
      },
    ],
  },
  {
    key: 'economia',
    section: 'recursos',
    title: 'Economia dos edinhos',
    summary: 'Quanto custa viver em Night City e o que dá para comprar.',
    tags: 'dinheiro eurodólar eb aluguel estilo de vida mercado noturno fixer preço trabalho pagamento',
    blocks: [
      {
        type: 'texto',
        text: 'A moeda é o eurodólar (eb), o “edinho”. Todo dia 1º você paga duas contas: o estilo de vida (comida e diversão) e a moradia.',
      },
      {
        type: 'tabela',
        title: 'Faixas de preço',
        head: ['Faixa', 'Preço', 'Onde achar'],
        rows: [
          ['Barato', '10 eb', 'Qualquer loja'],
          ['Cotidiano', '20 eb', 'Qualquer loja'],
          ['Oneroso', '50 eb', 'Qualquer loja'],
          ['Premium', '100 eb', 'Qualquer loja'],
          ['Caro', '500 eb', 'Fixer ou Mercado Noturno'],
          ['Muito caro', '1.000 eb', 'Fixer ou Mercado Noturno'],
          ['Luxuoso', '5.000 eb', 'Fixer ou Mercado Noturno'],
          ['Super luxuoso', '10.000 eb ou mais', 'Fixer ou Mercado Noturno'],
        ],
        note: 'Fixer é quem conhece quem vende. Sem um, você só compra até a faixa Premium.',
      },
      {
        type: 'tabela',
        title: 'Estilo de vida, por mês',
        head: ['Estilo', 'Preço', 'Como é'],
        rows: [
          ['Kibble', '100 eb', 'Ração. Mata a fome e só.'],
          ['Prepak comum', '300 eb', 'Comida pronta e um bar bom no fim de semana.'],
          ['Prepak bom', '600 eb', 'Quase comida de verdade e bares excelentes.'],
          ['Comida fresca', '1.500 eb', 'Comida de verdade, um luxo.'],
        ],
        note: 'Ficou sem pagar? Você tem uma semana; depois faz um Teste de Morte por dia, de fome.',
      },
      {
        type: 'tabela',
        title: 'Moradia, por mês',
        head: ['Lugar', 'Aluguel'],
        rows: [
          ['Hotel cubo', '500 eb'],
          ['Contêiner', '1.000 eb'],
          ['Estúdio', '1.500 eb'],
          ['Apartamento de dois quartos', '2.500 eb'],
          ['Conapt de alto padrão', '7.500 eb'],
          ['Cobertura de luxo', '15.000 eb'],
        ],
        note: 'Todo personagem começa num contêiner com kibble, com o primeiro mês pago (1.100 eb depois disso). O Exec mora de graça num apartamento da corporação e paga só o estilo de vida. Quem dorme mal fica com −2 em tudo no dia seguinte.',
      },
      {
        type: 'tabela',
        title: 'Quanto paga um trabalho, por pessoa',
        head: ['Trabalho', 'Pagamento'],
        rows: [
          ['Fácil', '500 eb'],
          ['Típico', '1.000 eb'],
          ['Perigoso', '2.000 eb'],
        ],
        note: 'É o valor de partida; o mestre e a negociação mudam o valor.',
      },
    ],
  },
];

export const CP_QUICK_GUIDE: QuickGuide = {
  source: 'Cyberpunk RED',
  examples: 'tiro na cabeça, aluguel, perna quebrada',
  cards: CP_GUIDE_CARDS,
};
