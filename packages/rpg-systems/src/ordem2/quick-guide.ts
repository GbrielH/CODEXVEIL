import type { QuickGuide } from '../quick-guide';

const CARDS: QuickGuide['cards'] = [
  {
    key: 'testes',
    section: 'testes',
    title: 'Como fazer um teste',
    summary: 'Quais dados rolar, quanto precisa tirar e como ajudar outra pessoa.',
    tags: 'dados rolagem atributo perícia dificuldade DT sucesso falha crítico ajuda vantagem passo',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: 'Atributo + perícia', label: 'os dois dados que você rola' },
          { value: '7', label: 'dificuldade normal' },
          { value: 'Até 4 dados', label: 'contando os dados de bônus' },
          { value: '3 maiores', label: 'o máximo que entra na soma' },
        ],
      },
      {
        type: 'passos',
        title: 'Como saber se conseguiu',
        items: [
          'Diga o que quer fazer e como. O mestre indica o atributo, a perícia e a dificuldade do teste (DT).',
          'Pegue os dados da ficha. Um d6 é um dado de seis faces, um d8 tem oito e assim por diante.',
          'Role os dois dados juntos, mais os bônus que tiver. Some os resultados, usando só os três maiores se rolar quatro dados.',
          'Igualou ou passou da DT? Conseguiu. Abaixo dela, falhou.',
        ],
      },
      {
        type: 'tabela',
        title: 'Exemplos de dificuldade',
        head: ['O que você tenta fazer', 'DT'],
        rows: [
          ['Uma tarefa sem dificuldade especial', '7'],
          ['Acertar um tiro em alcance longo', '10'],
          ['Recapitular pistas para ter uma ideia', '10'],
          ['Acertar um tiro longo contra cobertura leve', '13'],
        ],
        note: 'Com Físico d8 e Atletismo d6, tirar 5 e 2 dá 7. Já basta para a dificuldade normal.',
      },
      {
        type: 'tabela',
        title: 'Qual atributo costuma entrar',
        head: ['Atributo', 'Exemplos de perícias'],
        rows: [
          ['Físico', 'Acrobacia, Atletismo, Luta, Pontaria e Vigor'],
          ['Mente', 'Medicina, Percepção e Inspecionar'],
          ['Emoção', 'Disciplina, Enganação, Intuição e Persuasão'],
        ],
        note: 'A forma como você age pode mudar o atributo que acompanha a perícia.',
      },
      {
        type: 'texto',
        text: 'Em um teste oposto, cada pessoa faz sua rolagem. Vence quem conseguir o maior total. No combate corpo a corpo há uma regra própria para o empate.',
      },
      {
        type: 'tabela',
        title: 'Passos e treinamento',
        head: ['Dado', 'Grau na perícia', 'Ajuda que você dá'],
        rows: [
          ['d4', 'Destreinado', 'Não pode ajudar'],
          ['d6', 'Treinado', '+1 passo'],
          ['d8', 'Especialista', '+1 passo'],
          ['d10', 'Mestre', '+2 passos'],
          ['d12', 'Grão-mestre', '+2 passos'],
        ],
        note: 'Para ajudar, gaste uma ação e use uma perícia que faça sentido para a tarefa.',
      },
      {
        type: 'lista',
        title: 'Quando os dados mudam',
        items: [
          'Um aumento de passo troca o dado pelo seguinte da tabela. Uma redução faz o caminho de volta.',
          'Um d8 com um aumento vira d10. Com uma redução, vira d6.',
          'O mínimo é d4. Só um efeito que permita expressamente pode levar um d12 a d20.',
          'Um dado de bônus é outro dado para rolar. Por exemplo, +1d6 acrescenta um dado de seis faces.',
        ],
      },
      {
        type: 'tabela',
        title: 'Crítico e falha crítica',
        head: ['O que saiu', 'Resultado'],
        rows: [
          ['Dois ou mais dados iguais, de 6 para cima', 'Sucesso automático'],
          ['Todos os dados mostram 1', 'Falha automática e possível penalidade'],
          ['O pavor anulou todos os dados', 'Falha crítica'],
        ],
        note: 'Dois 6 já dão crítico. Em ataques e testes que acumulam pontos, use as duas maiores rolagens em vez de uma.',
      },
      {
        type: 'tabela',
        title: 'Se a penalidade da falha crítica for sorteada',
        head: ['1d8', 'O que acontece'],
        rows: [
          ['1', 'Descreva o vexame. Sem outra penalidade.'],
          ['2', 'Físico perde um passo até o fim da cena.'],
          ['3', 'Mente perde um passo até o fim da cena.'],
          ['4', 'Emoção perde um passo até o fim da cena.'],
          ['5', 'Perca 1d4 pontos de vida.'],
          ['6', 'Perca 1d4 pontos de determinação.'],
          ['7', 'Perca um item ou um espaço de compra disponível.'],
          ['8', 'Nenhum efeito adicional.'],
        ],
      },
      {
        type: 'dica',
        text: 'Na rolagem do Codexveil, os aumentos de passo vão primeiro para o menor dado e as reduções para o maior. O resultado já separa os dados que entram na soma e indica os críticos.',
      },
    ],
  },
  {
    key: 'turno',
    section: 'combate',
    title: 'Seu turno e as fases da rodada',
    summary: 'Quando agir, quais ações escolher e como preparar uma reação.',
    tags: 'iniciativa ordem combate ação padrão livre movimento reação preparar mirar sacar rodada',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '1 ação padrão', label: 'por rodada, salvo efeito especial' },
          { value: '3 fases', label: 'você age na fase da ação escolhida' },
        ],
      },
      {
        type: 'texto',
        text: 'Não há rolagem de iniciativa. Quando chegar a fase da sua ação, avise que vai agir. Se deixar as três fases passarem, perde a ação da rodada.',
      },
      {
        type: 'tabela',
        title: 'Ordem das fases',
        head: ['Fase', 'O que cabe nela'],
        rows: [
          ['1. Geral', 'Qualquer ação que não seja um ataque'],
          ['2. À distância', 'Disparar ou arremessar uma arma'],
          ['3. Corpo a corpo', 'Golpear ou fazer uma manobra'],
        ],
        note: 'Gastou a ação na fase geral? Só poderá atacar depois se algum efeito der outra ação.',
      },
      {
        type: 'texto',
        text: 'Na mesma fase, as ações acontecem ao mesmo tempo. Dois disparos são resolvidos mesmo que um derrube o outro atirador. Quem cai antes da fase corpo a corpo pode perder a chance de atacar.',
      },
      {
        type: 'tabela',
        title: 'Ações comuns da fase geral',
        head: ['Ação', 'Como funciona'],
        rows: [
          ['Defender-se', 'Escolha um ataque e dispute a rolagem com um d6 extra.'],
          ['Mirar', 'Escolha um alvo visível ao alcance da arma.'],
          ['Erguer-se', 'Levante do chão sem precisar rolar.'],
          ['Sacar ou guardar', 'Pegue um item ou guarde o que está na mão.'],
          ['Usar item ou habilidade', 'Aplique o efeito descrito na ficha.'],
          ['Ajudar', 'Melhore a rolagem de um aliado com uma perícia adequada.'],
          ['Preparar', 'Escolha uma ação e o evento que vai dispará-la.'],
        ],
        note: 'Se mirar, ganhe +1d6 nos ataques à distância contra aquele alvo na próxima rodada.',
      },
      {
        type: 'lista',
        title: 'Duas maneiras de ganhar vantagem',
        items: [
          'Atrapalhar. Escolha um alvo em alcance curto e dispute uma perícia adequada contra a Percepção dele. Se vencer, ele perde um passo em todos os testes até o fim da rodada.',
          'Fintar. Em alcance curto, dispute Enganação contra Intuição. Se vencer, ganhe dois passos no próximo ataque contra o alvo, até o fim da próxima rodada.',
        ],
      },
      {
        type: 'lista',
        title: 'Ações livres e movimento',
        items: [
          'Falar poucas palavras ou soltar um objeto exige pouco esforço e pode acompanhar sua ação.',
          'Você pode se levantar, sacar ou guardar um item como ação livre. Nesse caso, perde um passo em todos os testes da rodada.',
          'Jogar-se no chão é livre. Os efeitos de estar caído começam na próxima rodada.',
          'O playtest não dá uma ação de movimento separada nem uma distância fixa para andar por rodada.',
        ],
      },
      {
        type: 'texto',
        text: 'Ao preparar uma ação, diga o que fará e em qual situação. Se o evento acontecer nesta rodada, você reage antes de ele se resolver e pode até impedi-lo. Se não acontecer, a ação se perde.',
      },
    ],
  },
  {
    key: 'ataque',
    section: 'combate',
    title: 'Atacar e calcular o dano',
    summary: 'Qual perícia usar, como acertar e quanto dano tirar dos pontos de vida.',
    tags: 'agredir arma luta pontaria tiro disparo soco alcance crítico RA RB dano não letal',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '7', label: 'dificuldade para acertar em alcance curto' },
          { value: '10', label: 'dificuldade em alcance longo' },
          { value: 'Maior dado + arma', label: 'dano normal de um ataque' },
        ],
      },
      {
        type: 'passos',
        title: 'Faça o ataque',
        items: [
          'Escolha um alvo ao alcance da arma. No corpo a corpo, use Físico e Luta. Para disparar ou arremessar, use Físico e Pontaria.',
          'Confira a dificuldade do teste (DT). Armas corpo a corpo só alcançam alvos próximos. Armas à distância podem atacar em alcance curto ou longo.',
          'Role e some os dados. Se alcançar a DT, acerta, a menos que o alvo vença uma disputa contra o ataque.',
          'Use os resultados dessa mesma rolagem para calcular o dano da arma.',
        ],
      },
      {
        type: 'tabela',
        title: 'Como ler o dano na ficha',
        head: ['Símbolo', 'O que significa', 'Se saiu 6 e 3'],
        rows: [
          ['RA', 'Rolagem alta, o maior resultado', '6'],
          ['RB', 'Rolagem baixa, o menor resultado', '3'],
          ['RA + 3', 'Maior resultado mais 3', '9 de dano'],
        ],
        note: 'O que importa é o número que saiu. Um d6 que rolou 6 supera um d10 que rolou 3.',
      },
      {
        type: 'texto',
        text: 'Se dois dados mostrarem o mesmo número de 6 para cima, o ataque é crítico. Some as duas maiores rolagens e o modificador da arma. Com 8, 8 e 2, uma arma de RA + 1 causa 17 de dano.',
      },
      {
        type: 'tabela',
        title: 'Quando os dois atacam um ao outro no corpo a corpo',
        head: ['Resultado', 'Quem acerta'],
        rows: [
          ['Um total supera o outro e chega a 7', 'Só quem tirou mais'],
          ['Empate em 7 ou mais', 'Os dois'],
          ['Os dois ficam abaixo de 7', 'Ninguém'],
        ],
      },
      {
        type: 'lista',
        title: 'Dano não letal',
        items: [
          'Socos e chutes são exemplos de dano não letal. Ele reduz pontos de vida como o letal, mas anote os dois separadamente.',
          'Pode trocar um tipo de dano pelo outro ao atacar. Para isso, reduza o ataque em dois passos.',
          'Se a soma de dano letal e não letal levar você a zero, ganhe +1d6 no teste de morte. Se precisar sortear uma lesão, role dois d20 e fique com o melhor.',
        ],
      },
    ],
  },
  {
    key: 'defesa',
    section: 'combate',
    title: 'Defesa, esquiva e armadura',
    summary: 'Como evitar um ataque ou reduzir o dano depois que ele acertou.',
    tags: 'defender proteger esquivar bloquear acrobacia resistência armadura colete redução',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: 'Acrobacia + 1d6', label: 'perícia e dado extra para se defender' },
          { value: '1 ataque', label: 'escolhido antes da rolagem' },
          { value: '−10 de dano', label: 'por um ponto de armadura gasto' },
        ],
      },
      {
        type: 'texto',
        text: 'Você não tem uma Defesa fixa para somar na ficha. O ataque normalmente precisa alcançar 7. Se escolher se defender, você também rola para tentar evitá-lo.',
      },
      {
        type: 'passos',
        title: 'Como se defender',
        items: [
          'Na fase geral, gaste sua ação padrão para se defender.',
          'Escolha um ataque que vai sofrer nesta rodada antes de o atacante rolar.',
          'Role Físico, Acrobacia e mais um d6. Contra um golpe corpo a corpo, pode usar Luta no lugar de Acrobacia.',
          'Some os resultados e compare com o total do ataque. Se vencer, evita o dano e não causa dano de volta.',
        ],
      },
      {
        type: 'texto',
        text: 'Exemplo. Você tem Físico d8 e Acrobacia d6. Com o d6 extra, tira 5, 3 e 4. Sua defesa dá 12. Contra um ataque de 10, você vence e sai sem dano.',
      },
      {
        type: 'tabela',
        title: 'Sem gastar a ação para se defender',
        head: ['Situação', 'Quanto o ataque precisa alcançar'],
        rows: [
          ['Alcance curto', '7'],
          ['Alcance longo', '10'],
          ['Alcance curto com cobertura leve', '10'],
          ['Alcance longo com cobertura leve', '13'],
          ['Cobertura total', 'Não pode atacar você'],
        ],
      },
      {
        type: 'passos',
        title: 'Se o ataque acertou',
        items: [
          'Confira quantos pontos de armadura ainda tem. Eles vêm dos itens que você carrega.',
          'Ao sofrer dano, pode gastar um ponto de armadura como ação livre. Só pode gastar um por vez.',
          'Reduza o dano em 10. Se receber 14, por exemplo, sobram 4 de dano.',
          'Marque o ponto usado. O playtest não permite recuperar pontos de armadura gastos.',
        ],
      },
      {
        type: 'dica',
        text: 'O Codexveil soma os pontos de armadura dos equipamentos para montar o recurso de armadura da ficha.',
      },
    ],
  },
  {
    key: 'situacoes',
    section: 'combate',
    title: 'Cobertura, ocultação e vantagem tática',
    summary: 'O que muda quando há obstáculos, pouca luz ou gente lutando perto do alvo.',
    tags: 'flanquear flanco posição elevada escuro neblina chão caído distância penalidade aliado',
    blocks: [
      {
        type: 'texto',
        text: 'A cobertura dificulta alcançar o alvo. A ocultação dificulta enxergá-lo. Uma muda a dificuldade do teste (DT), a outra muda os dados que você rola.',
      },
      {
        type: 'tabela',
        title: 'O que está entre você e o alvo',
        head: ['Situação', 'Efeito no ataque'],
        rows: [
          ['Cobertura leve, como uma árvore', '+3 na DT'],
          ['Cobertura total, como uma parede fechada', 'Impede o ataque'],
          ['Ocultação leve, como penumbra', '−1 passo'],
          ['Ocultação total, como escuridão completa', '−2 passos'],
        ],
        note: 'Se a escuridão atrapalha os dois lados, ambos sofrem a redução ao atacar.',
      },
      {
        type: 'tabela',
        title: 'Posição de quem ataca e de quem recebe',
        head: ['Situação', 'Efeito'],
        rows: [
          ['Atacar de uma posição elevada com vantagem', '+1 passo'],
          ['Atacar alguém caído no corpo a corpo', '+1 passo'],
          ['Atirar em alguém caído', '+3 na DT'],
          ['Fazer um esforço físico estando caído', '−1 passo'],
        ],
      },
      {
        type: 'texto',
        text: 'Flanquear não tem bônus próprio definido no playtest. Se a posição der uma vantagem tática reconhecida pelo mestre, o ataque ganha um passo.',
      },
      {
        type: 'passos',
        title: 'Atirar em alguém que está lutando de perto',
        items: [
          'Confira se o alvo fez ou sofreu um ataque corpo a corpo na rodada anterior.',
          'Se fez ou sofreu, reduza o tiro em dois passos.',
          'Pode ignorar a redução e rolar 1d6. Se sair ímpar, resolva o ataque contra quem lutou com o alvo. Se houver mais de uma pessoa, sorteie entre elas.',
        ],
      },
      {
        type: 'texto',
        text: 'Se o alvo estiver envolvido em um agarrão, um ataque à distância tem 50% de chance de mirar na pessoa errada.',
      },
    ],
  },
  {
    key: 'manobras',
    section: 'combate',
    title: 'Manobras e condições',
    summary: 'Como agarrar, derrubar, desarmar e entender os efeitos marcados na ficha.',
    tags: 'agarrado empurrar quebrar desarmar derrubar caído imóvel inconsciente moribundo pavor',
    blocks: [
      {
        type: 'passos',
        title: 'Troque um golpe por uma manobra',
        items: [
          'Na fase corpo a corpo, escolha uma manobra no lugar do ataque que causaria dano.',
          'Faça sua rolagem de ataque contra a Acrobacia ou a Luta do alvo.',
          'Se ele também atacar você nessa rodada, compare com a rolagem de ataque dele.',
          'Se vencer, aplique o efeito da manobra. Algumas ficam melhores se ganhar por 5 ou mais.',
        ],
      },
      {
        type: 'tabela',
        title: 'Escolha uma manobra',
        head: ['Manobra', 'Se vencer', 'Se vencer por 5 ou mais'],
        rows: [
          ['Agarrar', 'Prende o alvo', 'Mesmo efeito'],
          ['Derrubar', 'Deixa o alvo caído', 'Também causa o menor dado em dano'],
          ['Desarmar', 'Faz soltar um item', 'Pode pegá-lo ou arremessá-lo'],
          ['Empurrar', 'Afasta o alvo alguns metros', 'Também o desequilibra'],
          ['Quebrar', 'Causa o dano do ataque no objeto', 'Mesmo efeito'],
        ],
        note: 'Para pegar o item ao desarmar, você precisa ter uma mão livre.',
      },
      {
        type: 'lista',
        title: 'Enquanto segura alguém',
        items: [
          'Para agarrar, use um ataque desarmado ou uma arma natural. A mão ou arma usada fica ocupada.',
          'Você fica sobrecarregado e arrasta a pessoa se conseguir se mover. Pode soltá-la como ação livre.',
          'Pode atacar com a mão livre ou repetir a disputa de agarrar. Se vencer a disputa, causa dano de impacto igual à sua maior rolagem.',
        ],
      },
      {
        type: 'tabela',
        title: 'Condições comuns',
        head: ['Condição', 'O que muda'],
        rows: [
          ['Caído', 'Perde um passo nos testes físicos, inclusive Luta.'],
          ['Agarrado', 'Fica imóvel, perde um passo ao atacar e só usa armas pequenas.'],
          ['Desequilibrado', 'Perde um passo no próximo teste, até o fim da rodada seguinte.'],
          ['Atrapalhado', 'Perde um passo em todos os testes até o fim da rodada.'],
          ['Inconsciente', 'Não pode agir.'],
          ['Moribundo', 'Fica inconsciente e precisa rolar para sobreviver.'],
          ['Machucado', 'Físico perde um passo até o fim da cena.'],
          ['Desatento', 'Mente perde um passo até o fim da cena.'],
          ['Irritado', 'Emoção perde um passo até o fim da cena.'],
          ['Estupor', 'Perde a ação da próxima rodada.'],
          ['Pavor', 'Um dado de medo pode anular resultados das suas rolagens.'],
        ],
      },
      {
        type: 'lista',
        title: 'Como sair',
        items: [
          'Agarrado. Gaste uma ação padrão e vença uma disputa de manobra para se soltar.',
          'Caído. Gaste uma ação para se erguer ou levante como ação livre e perca um passo em todos os testes da rodada.',
        ],
      },
    ],
  },
  {
    key: 'ferimentos',
    section: 'combate',
    title: 'Ferimentos, lesões e morte',
    summary: 'O que rolar ao chegar a zero de vida e como deixar de ficar moribundo.',
    tags: 'PV ferido morrer estabilizar cura socorro sangrar inconsciente moribundo vigor lesão',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '0 PV', label: 'zero pontos de vida exige uma rolagem de lesão' },
          { value: 'Físico + Vigor', label: 'dados para resistir à lesão' },
          { value: '7, 10, 13…', label: 'dificuldade que aumenta a cada tentativa' },
        ],
      },
      {
        type: 'passos',
        title: 'Quando os pontos de vida acabam',
        items: [
          'Com pelo menos 1 ponto de vida (PV), você ainda pode agir normalmente.',
          'Ao chegar a 0 PV ou perder vida quando já está em zero, faça um teste de lesão.',
          'Role Físico e Vigor. A dificuldade do teste (DT) começa em 7 e sobe 3 por teste de lesão anterior na mesma cena.',
          'Compare com a tabela. Aqui, até um sucesso comum pode deixar você em perigo.',
        ],
      },
      {
        type: 'tabela',
        title: 'Resultado da rolagem de lesão',
        head: ['Resultado', 'O que acontece'],
        rows: [
          ['Sucesso crítico', 'Recupera 1 PV, acorda e deixa de estar moribundo.'],
          ['Sucesso', 'Fica inconsciente e moribundo.'],
          ['Falha', 'Role na tabela de lesões.'],
          ['Falha crítica', 'Você morre.'],
        ],
      },
      {
        type: 'texto',
        text: 'Moribundo? Pule a rolagem no fim da rodada em que entrou nessa condição. No fim de cada rodada seguinte, faça um teste de morte. A DT sobe 3 para cada teste de morte anterior na cena.',
      },
      {
        type: 'tabela',
        title: 'Se sofreu uma lesão, role 1d20',
        head: ['Patamar', 'Some ao dado de vinte faces'],
        rows: [
          ['Iniciante', '0'],
          ['Veterano', '+1'],
          ['Elite', '+2'],
          ['Lenda', '+3'],
        ],
      },
      {
        type: 'tabela',
        title: 'Lesões pelo resultado final',
        head: ['Total', 'Consequência'],
        rows: [
          ['1–4', 'Morte imediata.'],
          ['5–9', 'Recupera 1 PV e age na próxima rodada. Morre ao fim dela.'],
          ['10', 'Laceração profunda. Perde 2 PV. Pode acumular.'],
          ['11', 'Perde um olho. −1 em Percepção e Pontaria.'],
          ['12', 'Perde o uso de uma mão. Só empunha um item.'],
          ['13', 'Perde o uso de um pé. −2 passos para se mover ou perseguir a pé.'],
          ['14', 'Tendão comprometido. −2 em Acrobacia.'],
          ['15', 'Músculo comprometido. −2 em Atletismo.'],
          ['16', 'Órgão interno comprometido. −2 em Vigor.'],
          ['17', 'Órgão sensorial comprometido. −2 em Percepção.'],
          ['18', 'Cicatriz. −2 em Persuasão e +1 em Intimidar.'],
          ['19', 'Contusão. Físico perde um passo até o fim da cena.'],
          ['20 ou mais', 'Recupera 1 PV sem sequelas.'],
        ],
        note: 'Os resultados de 10 a 18 são permanentes. Repita uma lesão que já tem, exceto a laceração profunda.',
      },
      {
        type: 'lista',
        title: 'Sobreviver e estabilizar',
        items: [
          'Se sobreviver à rolagem da tabela de lesões, deixa de estar moribundo.',
          'Se terminar a cena vivo e com 0 PV, recupere 1 PV.',
          'A morte lenta do resultado 5 a 9 não pode ser impedida.',
          'Medicina cobre primeiros socorros, mas o playtest não define uma ação de estabilizar outra pessoa nem quanto ela curaria.',
        ],
      },
    ],
  },
  {
    key: 'recursos',
    section: 'recursos',
    title: 'Vida, determinação e relações',
    summary: 'O que gastar, como recuperar pontos e quando pedir força aos seus laços.',
    tags: 'PV PD descanso recuperar cura pontos habilidade afinidade vínculo devoção motivar relação',
    blocks: [
      {
        type: 'tabela',
        title: 'Os recursos da ficha',
        head: ['Recurso', 'Para que serve', 'Quando diminui'],
        rows: [
          ['Pontos de vida (PV)', 'Resistência física', 'Dano físico e certos esforços'],
          ['Pontos de determinação (PD)', 'Resistência emocional', 'Dano emocional e gastos'],
          ['Pontos de armadura', 'Reduzir dano em 10', 'Ao gastar um ponto'],
        ],
        note: 'Use os máximos da ficha do personagem. O playtest não traz uma fórmula geral para calcular PV e PD.',
      },
      {
        type: 'tabela',
        title: 'Alguns gastos',
        head: ['O que você faz', 'Custo'],
        rows: [
          ['Arrombar uma fechadura à força', '1 PV por tentativa'],
          ['Mover um objeto pesado para sustentá-lo', '1 PV'],
          ['Examinar sem encontrar informação nova', '1 PD'],
          ['Controlar o pavor', '1 PD'],
          ['Transformar o pavor em dado de bônus', '5 PD'],
          ['Usar uma habilidade', 'O custo indicado na ficha'],
        ],
      },
      {
        type: 'passos',
        title: 'Como invocar uma relação',
        items: [
          'Escolha uma relação da ficha que ainda não tenha invocado nesta missão.',
          'Descreva o que sente pela pessoa e como isso ajuda você a seguir em frente.',
          'Escolha um benefício do grau da relação e marque que já a usou. Cada relação só pode ser invocada uma vez por missão.',
        ],
      },
      {
        type: 'tabela',
        title: 'Escolha um benefício do seu grau',
        head: ['Grau', 'Dado de bônus', 'Motivar a pessoa'],
        rows: [
          ['1. Afinidade', '+1d6', 'Não disponível'],
          ['2. Vínculo', '+1d8', 'Recupera 2d4 PD'],
          ['3. Devoção', '+1d12', 'Recupera 2d6 PD'],
        ],
        note: 'Para motivar, gaste uma ação. Quem recupera a determinação é a pessoa com quem você tem a relação.',
      },
      {
        type: 'lista',
        title: 'Outras formas de usar a relação',
        items: [
          'Some o dado de bônus a uma rolagem sua diretamente ligada à pessoa.',
          'Ao ajudar a pessoa, dê o dado de bônus a ela além dos aumentos de passo normais da ajuda.',
          'Com Devoção, se a pessoa estiver em perigo, você também pode escolher ganhar uma ação extra para ajudá-la.',
        ],
      },
      {
        type: 'lista',
        title: 'Recuperação e descanso',
        items: [
          'Se sobreviver com 0 PV até o fim da cena, recupere 1 PV.',
          'Certos resultados das tabelas de lesão e trauma recuperam 1 PV ou 1 PD.',
          'Os pontos de armadura gastos não voltam neste playtest.',
          'Não há uma regra geral de descanso que recupere uma quantidade fixa de vida ou determinação.',
        ],
      },
    ],
  },
  {
    key: 'trauma',
    section: 'especial',
    title: 'Determinação, sustos e traumas',
    summary: 'O que acontece quando o medo ou outro efeito externo esgota sua determinação.',
    tags: 'PD dano emocional mental disciplina colapso pânico sanidade emoção trauma susto',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '0 PD', label: 'zero pontos de determinação por efeito externo' },
          { value: 'Emoção + Disciplina', label: 'dados para resistir ao trauma' },
          { value: '7, 10, 13…', label: 'dificuldades sucessivas na mesma cena' },
        ],
      },
      {
        type: 'passos',
        title: 'Quando rolar',
        items: [
          'Desconte o dano emocional dos pontos de determinação (PD). Com pelo menos 1 PD, você ainda age normalmente.',
          'Faça um teste de trauma se um efeito externo levar você a 0 PD ou se sofrer dano emocional já estando em zero.',
          'Role Emoção e Disciplina. A dificuldade do teste (DT) começa em 7 e aumenta 3 a cada teste de trauma anterior na mesma cena.',
          'Se passar, não sofre outro efeito. Se falhar, sorteie um trauma.',
        ],
      },
      {
        type: 'texto',
        text: 'Gastar seus últimos PD voluntariamente para usar uma habilidade não é o gatilho descrito para o trauma. O risco aparece quando um efeito externo esgota sua determinação ou você sofre dano emocional em zero.',
      },
      {
        type: 'tabela',
        title: 'Role 1d20 e some o bônus do patamar',
        head: ['Patamar', 'Bônus'],
        rows: [
          ['Iniciante', '0'],
          ['Veterano', '+1'],
          ['Elite', '+2'],
          ['Lenda', '+3'],
        ],
      },
      {
        type: 'tabela',
        title: 'Trauma pelo resultado final',
        head: ['Total', 'Efeito'],
        rows: [
          ['1–4', 'Colapso total. O personagem sai de jogo.'],
          ['5–6', 'Todo dano emocional que sofrer aumenta em 1.'],
          ['7–8', '−1 em Mente.'],
          ['9–10', '−1 em Emoção.'],
          ['11–12', 'Chaga da alma. Perde 2 PD.'],
          ['13–14', '−2 em Persuasão e Intuição.'],
          ['15–17', 'Pânico. Recebe um dado de pavor.'],
          ['18–19', 'Estupor. Perde a ação da próxima rodada.'],
          ['20 ou mais', 'Recupera 1 PD sem sequelas.'],
        ],
        note: 'Os efeitos de 5 a 14 duram até serem curados. Se sair um trauma que você já tem, role novamente.',
      },
    ],
  },
  {
    key: 'pavor',
    section: 'especial',
    title: 'O dado de pavor',
    summary: 'Como o medo anula dados e como usar determinação para enfrentá-lo.',
    tags: 'medo assustado controlar abraçar anular bônus dado extra PD pânico',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '1d6', label: 'primeiro dado de pavor' },
          { value: '1 no dado', label: 'o pavor acaba' },
          { value: '1 PD', label: 'um ponto de determinação para controlar' },
          { value: '5 PD', label: 'cinco pontos de determinação para abraçar o pavor' },
        ],
      },
      {
        type: 'passos',
        title: 'Se estiver com pavor',
        items: [
          'Ao ganhar pavor pela primeira vez, pegue um d6. Se receber pavor de novo, aumente o dado em um passo.',
          'Role esse dado junto com os dados de cada teste. Deixe o resultado do pavor separado da soma.',
          'Risque cada resultado que ficou abaixo do pavor. Os resultados iguais ou maiores continuam valendo.',
          'Some os dados que sobraram. Se o pavor anulou todos, é falha crítica.',
          'Se o dado de pavor mostrou 1, o medo acaba.',
        ],
      },
      {
        type: 'tabela',
        title: 'Exemplos de rolagem',
        head: ['Seus dados', 'Pavor', 'Resultado'],
        rows: [
          ['7 e 2', '4', 'Só o 7 vale'],
          ['5 e 4', '4', 'Os dois valem. Total 9'],
          ['3 e 1', '5', 'Falha crítica'],
          ['6 e 5', '1', 'Total 11 e o pavor acaba'],
        ],
      },
      {
        type: 'tabela',
        title: 'Antes de rolar, você pode gastar determinação',
        head: ['Escolha', 'Custo em pontos de determinação (PD)', 'Efeito'],
        rows: [
          ['Controlar', '1 PD', 'Reduza o dado de pavor em um passo.'],
          ['Abraçar', '5 PD', 'Use o dado como bônus nessa rolagem.'],
        ],
        note: 'Ao controlar, um d8 vira d6 e um d6 vira d4. Ao abraçar, o dado passa a ajudar na soma.',
      },
      {
        type: 'dica',
        text: 'O Codexveil separa o dado de pavor, descarta os resultados menores e avisa quando o medo termina ou quando todos os dados foram anulados.',
      },
    ],
  },
  {
    key: 'investigacao',
    section: 'especial',
    title: 'Investigar e encontrar pistas',
    summary: 'Como conseguir informações sem rolar e quando vale a pena examinar melhor.',
    tags: 'investigação observar examinar interagir recapitular compartilhar ponto de interesse pista',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '1 ação', label: 'por rodada de investigação' },
          { value: 'Sem rolar', label: 'primeiras informações da perícia escolhida' },
          { value: '−1 PD', label: 'um ponto de determinação se examinar sem novidade' },
        ],
      },
      {
        type: 'passos',
        title: 'Comece por um ponto de interesse',
        items: [
          'Escolha um lugar, objeto ou pessoa que possa oferecer pistas.',
          'Decida se quer interagir diretamente ou investigar pelas perícias disponíveis.',
          'Se interagir, descreva o que faz, como abrir uma gaveta. Você pode receber informações ou precisar rolar. Depois disso, sua ação acaba.',
          'Se investigar, escolha uma das perícias oferecidas e diga o dado que tem nela.',
        ],
      },
      {
        type: 'texto',
        text: 'Ao investigar, compare o tamanho do seu dado com a dificuldade do teste (DT) de cada informação. Com Intuição d6, por exemplo, você já recebe as informações dessa perícia com DT até 6, sem rolar.',
      },
      {
        type: 'tabela',
        title: 'Depois da primeira perícia, escolha uma opção',
        head: ['Opção', 'Como funciona', 'Risco'],
        rows: [
          ['Observar', 'Use o valor de outra perícia disponível, sem rolar.', 'Sem gasto indicado'],
          [
            'Examinar',
            'Role a primeira perícia para alcançar pistas mais difíceis.',
            'Pode perder 1 PD',
          ],
        ],
        note: 'Ao examinar, receba as informações até o total rolado. Se nenhuma for nova, perca 1 ponto de determinação (PD). Depois, sua ação acaba.',
      },
      {
        type: 'texto',
        text: 'Exemplo. Com uma perícia d6 você já descobriu tudo até a dificuldade 6. Ao examinar, tira 9 na soma com o atributo. Agora também recebe as informações de dificuldade 7, 8 e 9, se houver.',
      },
      {
        type: 'lista',
        title: 'Quando o grupo estiver sem ideias',
        items: [
          'Recapitular. Conte o que o grupo descobriu e como as pistas se encaixam. Se a explicação for coerente, role Intuição contra DT 10. Um sucesso rende uma pista nova.',
          'Compartilhar. Explique a um aliado uma pista que encontrou. Ele pode rolar Pesquisar, chamada Inspecionar na ficha medieval, contra DT 10 como ação livre. Se passar, deduz outra pista.',
          'Depois que alguém conseguir uma pista com uma dessas ações, o grupo não pode repetir aquela ação na mesma cena.',
          'Também pode gastar sua ação para usar uma habilidade ou um item que ajude na investigação.',
        ],
      },
    ],
  },
  {
    key: 'acesso',
    section: 'especial',
    title: 'Fechaduras, equilíbrio e obstáculos',
    summary: 'Como abrir uma passagem, atravessar um trecho difícil ou alcançar uma pista.',
    tags: 'crime destrancar arrombar senha cofre acrobacia atletismo sustentar alcançar travessia',
    blocks: [
      {
        type: 'passos',
        title: 'Destrancar com técnica',
        items: [
          'Pegue a quantidade e o tipo de dados indicados para a fechadura.',
          'Sem rolar, coloque os dados na ordem e com os números que acha que abrem a tranca.',
          'Para cada posição, ouça se o número correto é mais baixo, mais alto ou exato.',
          'Ajuste os números e tente de novo, respeitando as tentativas da rodada e o limite total da fechadura.',
        ],
      },
      {
        type: 'tabela',
        title: 'Tentativas por rodada',
        head: ['Seu dado de Crime', 'Tentativas'],
        rows: [
          ['d4', '1'],
          ['d6', '2'],
          ['d8', '3'],
          ['d10', '4'],
          ['d12', '5'],
        ],
        note: 'Se exceder o limite da fechadura, ela estraga. Ainda é possível encontrar a chave correta ou tentar arrombar.',
      },
      {
        type: 'passos',
        title: 'Arrombar com força',
        items: [
          'Gaste 1 ponto de vida (PV) e role Físico com Atletismo contra a dificuldade do teste (DT) da fechadura.',
          'Se passar, anote o maior resultado individual dos dados. Em um crítico, some os dois maiores.',
          'Acumule esses pontos até alcançar a meta do objeto. A força pode fazer barulho ou danificar o conteúdo.',
        ],
      },
      {
        type: 'passos',
        title: 'Manter o equilíbrio',
        items: [
          'Separe uma reserva de dados de quatro faces igual à metade do número de faces da sua Acrobacia. Com d8, são quatro d4.',
          'Role dois dados de dez faces. Se forem iguais ou tiverem apenas 1 de diferença, você se equilibra.',
          'Se estiver caindo, gaste um d4 da reserva, role e some o resultado a um dos dois dados à sua escolha.',
          'Pode repetir enquanto houver dados. Os gastos só voltam depois da travessia.',
        ],
      },
      {
        type: 'texto',
        text: 'Se os dois dados mostrarem 4 e 7, você começa a cair. Gastar um dado de equilíbrio e tirar 2 permite aumentar o 4 para 6. Agora a diferença é 1 e você se mantém de pé.',
      },
      {
        type: 'tabela',
        title: 'Alcançar algo em um lugar difícil',
        head: ['Jeito', 'O que fazer', 'Se falhar'],
        rows: [
          [
            'Seguro',
            'Passe em duas rolagens de Acrobacia em ações seguidas.',
            'Dano do menor dado e recomece.',
          ],
          ['Arriscado', 'Uma ação de Acrobacia com +3 na DT.', 'Dano do maior dado.'],
        ],
        note: 'A dificuldade inicial depende do ambiente.',
      },
      {
        type: 'texto',
        text: 'Para sustentar um objeto pesado, gaste 1 PV e role Atletismo. Para continuar segurando, repita a rolagem no fim de cada rodada, com uma redução de passo a mais por rodada.',
      },
    ],
  },
  {
    key: 'paranormal',
    section: 'especial',
    title: 'O paranormal e as ferramentas da Ordem',
    summary: 'Qual perícia usar e que instrumento escolher para investigar um fenômeno.',
    tags: 'outro lado membrana bruxaria ocultismo ritual câmera lanterna pó revelador rádio vestígio',
    blocks: [
      {
        type: 'tabela',
        title: 'Conhecimento sobre o paranormal',
        head: ['Ambientação', 'Perícia', 'Atributo normal'],
        rows: [
          ['Medieval, Beta', 'Bruxaria', 'Mente'],
          ['Moderna, Alpha', 'Ocultismo', 'Mente'],
        ],
        note: 'Para estudar documentos e analisar evidências, a perícia é Inspecionar na ficha medieval e Pesquisar na moderna.',
      },
      {
        type: 'texto',
        text: 'O paranormal pode permitir que um dado d12 chegue a d20. Só faça essa troca quando o efeito disser que pode. Um aumento de passo comum para no d12.',
      },
      {
        type: 'tabela',
        title: 'Ferramentas de investigação do Alpha',
        head: ['Ferramenta', 'Para que serve'],
        rows: [
          ['Laboratório portátil', 'Coletar e analisar amostras de substâncias.'],
          ['Lanterna ultravioleta', 'Revelar vestígios invisíveis sob a luz comum.'],
          ['Câmera modificada', 'Fotografar um ponto em busca de sinais do passado.'],
          ['Laser de varredura', 'Localizar pontos que podem reagir a outros instrumentos.'],
          ['Leitor infravermelho', 'Encontrar rastros térmicos e sinais de movimento.'],
          ['Medidor de campo eletromagnético', 'Detectar resíduos paranormais por sinais sonoros.'],
          ['Pó revelador', 'Procurar reações em superfícies pela cor e pela forma.'],
          ['Rádio modificado', 'Captar registros sonoros de fenômenos anteriores.'],
          ['Termômetro diferencial', 'Comparar a temperatura de um objeto com a do ambiente.'],
          ['Compêndio da Ordem', 'Comparar as evidências com manifestações catalogadas.'],
        ],
      },
      {
        type: 'numeros',
        title: 'Usos limitados',
        items: [
          { value: '3 cargas', label: 'pulsos da lanterna ultravioleta' },
          { value: '5 usos', label: 'quantidade disponível de pó revelador' },
        ],
      },
      {
        type: 'texto',
        text: 'Usar a lanterna para iluminar normalmente não gasta cargas. Guarde os pulsos para procurar sinais que a luz comum não revela.',
      },
      {
        type: 'texto',
        text: 'O playtest menciona rituais, poderes e objetos amaldiçoados, mas não apresenta uma regra geral de conjuração, custo ou resistência a rituais.',
      },
    ],
  },
];

export const ORDEM2_QUICK_GUIDE: QuickGuide = {
  source: 'Ordem Paranormal RPG 2 — Playtests Beta e Alpha (Arquivos Secretos)',
  examples: 'armadura, pavor, fechadura',
  cards: CARDS,
};
