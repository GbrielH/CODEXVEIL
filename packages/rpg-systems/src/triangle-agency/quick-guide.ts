/**
 * Guia do sistema de Triangle Agency: consulta rápida para os Agentes. Só o que está no manual do
 * jogador, com palavras nossas; nada do guia do Gerente de Missão nem dos documentos trancados, que
 * são surpresa do jogo.
 */

import type { GuideCard, QuickGuide } from '../quick-guide';

const CARDS: readonly GuideCard[] = [
  {
    key: 'testes',
    section: 'testes',
    title: 'Como funciona um teste',
    summary: 'Sempre os mesmos seis dados: um único 3 já basta.',
    tags: 'dado dados rolar jogada 6d4 dificuldade sucesso falha crítico triscendência sorte ajudar',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '6d4', label: 'seis dados de quatro faces, em todo teste' },
          { value: 'Um 3 ou mais', label: 'deu certo' },
          { value: 'Três 3s', label: 'deu certo e não gera Caos' },
          { value: '1 Caos', label: 'por dado que não mostrar 3 (nas outras jogadas)' },
        ],
      },
      {
        type: 'passos',
        title: 'Passo a passo',
        items: [
          'Diga o que quer: fazer um pedido à Agência ou usar uma Habilidade Anômala, o poder da sua Anomalia.',
          'Veja qual Qualidade (o jeito de agir) vale. No pedido, a palavra final é do Gerente de Missão (GM, quem conduz o jogo).',
          'Role 6d4 e conte os 3s.',
          'Se quiser, gaste Garantias de Qualidade (GQs, os pontos daquela Qualidade): cada uma troca o número de um dado.',
          'Aplique o Burnout, se houver: cada um tira um 3 e soma 1 de Caos.',
          'Sobrou algum 3? Deu certo. Some o Caos: ele vai para a reserva que o GM usa contra vocês.',
        ],
      },
      {
        type: 'tabela',
        title: 'Resultado, sem Burnout',
        head: ['Quantos 3s', 'Resultado', 'Caos'],
        rows: [
          ['0', 'Falha', '6'],
          ['1', 'Sucesso', '5'],
          ['2', 'Sucesso', '4'],
          ['3', 'Sucesso estável', '0'],
          ['4', 'Sucesso', '2'],
          ['5', 'Sucesso', '1'],
          ['6', 'Sucesso', '0'],
        ],
        note: 'Caos é a energia estranha que dá força às Anomalias. Mais 3s não mudam um pedido à Agência, mas melhoram várias habilidades.',
      },
      {
        type: 'tabela',
        title: 'Triscendência: exatamente três 3s nos dados, antes de mexer',
        head: ['Escolha um', 'O que faz'],
        rows: [
          ['Todos a Postos', 'Some quantos 3s quiser ao resultado'],
          ['Retorno Geral', 'Recupere 3 GQs gastas'],
          ['Funcionário do Momento', 'Ganhe 3 Méritos'],
        ],
        note: 'É o crítico do jogo. Três 3s montados com GQs não são Triscendência, mas também não geram Caos.',
      },
      {
        type: 'lista',
        title: 'O que não existe aqui',
        items: [
          'Número de dificuldade: o alvo é sempre um 3.',
          'Lista de perícias: ação comum só acontece; ação arriscada sem pedido nem habilidade dá errado.',
          'Falha crítica: o preço de falhar é o Caos e a consequência.',
          'Rolagem obrigatória: só o jogador decide rolar. O GM pode avisar que sem isso não vai dar certo.',
          'Bônus por ajudar: a ajuda é inventar junto a história que faz o pedido funcionar.',
        ],
      },
      {
        type: 'dica',
        text: 'Na ficha: aba Agência, botão “Jogar 6d4”. O Codexveil gasta as GQs escolhidas, aplica o Burnout e mostra a conta do Caos.',
      },
    ],
  },
  {
    key: 'qualidades',
    section: 'testes',
    title: 'Qualidades, GQs e Burnout',
    summary: 'Qual das nove Qualidades usar e como consertar uma rolagem ruim.',
    tags: 'atributos garantia atenção empatia presença duplicidade iniciativa profissionalismo dinamismo persistência sutileza',
    blocks: [
      {
        type: 'tabela',
        title: 'As nove Qualidades',
        head: ['Qualidade', 'Use para'],
        rows: [
          ['Atenção', 'Notar detalhes e descobrir o que escondem'],
          ['Empatia', 'Entender alguém e criar ligação'],
          ['Presença', 'Liderar, inspirar, intimidar'],
          ['Duplicidade', 'Mentir e enganar'],
          ['Iniciativa', 'Agir rápido e se antecipar'],
          ['Profissionalismo', 'Manter a calma e resistir a efeitos na mente'],
          ['Dinamismo', 'Força, ataque, impor-se'],
          ['Persistência', 'Insistir, pressionar, não ceder'],
          ['Sutileza', 'Agir em silêncio e com precisão'],
        ],
        note: 'Iniciativa aqui é só uma Qualidade: não decide quem age primeiro.',
      },
      {
        type: 'numeros',
        title: 'Garantias de Qualidade (GQs)',
        items: [
          { value: '1 GQ', label: 'troca o número de um dado, depois de rolar' },
          { value: '9 GQs', label: 'no começo: 3 em cada uma de 3 Qualidades' },
          { value: '9', label: 'máximo numa Qualidade só' },
        ],
      },
      {
        type: 'lista',
        title: 'Como gastar GQs',
        items: [
          'Só valem as GQs da Qualidade que você está usando, quantas quiser.',
          'Dá para virar qualquer número em 3, ou um 3 em outro número (para ficar com exatamente três).',
          'Com uma única GQ você nunca falha, se não houver Burnout. Com três, sai de nenhum 3 para sucesso sem Caos.',
        ],
      },
      {
        type: 'lista',
        title: 'Burnout: o desgaste',
        items: [
          'Acontece quando a Qualidade usada está com 0 GQs, mesmo que você nunca tenha tido nenhuma.',
          'Cada Burnout tira um 3 e gera 1 de Caos. Sem 3 para tirar, o Caos vem do mesmo jeito.',
          'Outras situações somam mais Burnout, e não há limite.',
          'A sua Realidade (a vida fora do trabalho) tem um Alívio de Burnout: uma situação em que você ignora todo ele.',
        ],
      },
      {
        type: 'texto',
        text: 'Exemplo: você rolou um único 3 e tem 2 de Burnout. O 3 é apagado e o teste falha. Caos: 5 dados sem 3, mais 2 do Burnout = 7.',
      },
    ],
  },
  {
    key: 'solicitar',
    section: 'testes',
    title: 'Solicite à Agência',
    summary: 'Mude o passado recente para algo acontecer agora.',
    tags: 'pedido solicitação alterar realidade causalidade cadeia passado coincidência',
    blocks: [
      {
        type: 'texto',
        text: 'É a ferramenta principal de todo Agente. Se algo pode acontecer, por mais improvável que seja, você pode pedir que aconteça. Vale a qualquer momento.',
      },
      {
        type: 'passos',
        title: 'As quatro partes, nesta ordem',
        items: [
          'O efeito: “alguém derruba o cartão de acesso na nossa frente”.',
          'A Cadeia de Causalidade, os fatos comuns que levaram a isso: “a alça da bolsa dela veio com defeito de fábrica”. A mesa toda ajuda.',
          'A Qualidade que combina: Empatia para mexer com emoção, Sutileza para distração, Atenção para revelar algo, Dinamismo para ferir.',
          'A rolagem de 6d4: pelo menos um 3.',
        ],
      },
      {
        type: 'tabela',
        title: 'Depois de rolar',
        head: ['Resultado', 'O que acontece'],
        rows: [
          [
            'Sucesso',
            'O efeito acontece na hora. O fato novo passa a valer e pode ter consequências depois.',
          ],
          ['Falha', 'Acontece algo improvável que atrapalha vocês, seguindo a mesma história.'],
          [
            'Falha, além disso',
            '+1 Burnout em todo pedido feito naquele lugar até o fim da missão.',
          ],
        ],
      },
      {
        type: 'lista',
        title: 'Limites',
        items: [
          'O que já foi dito na mesa está definido e não muda. Só dá para mexer no que ninguém confirmou.',
          'Não dá para mandar na vontade de alguém. Dá para criar uma causa de fora: a pessoa está exausta porque pássaros fizeram barulho a noite toda.',
          'O GM pode pedir mais detalhes até a história parecer possível.',
        ],
      },
    ],
  },
  {
    key: 'turno',
    section: 'combate',
    title: 'O seu turno: o que dá para fazer',
    summary: 'Não há ordem de quem age. Veja as suas opções numa cena de perigo.',
    tags: 'ação ações iniciativa rodada movimento reação atacar combate luta equipamento pistola maleta',
    blocks: [
      {
        type: 'texto',
        text: 'Não existe iniciativa, rodada nem número de ações: a cena corre como conversa. Diga o que o seu Agente faz, e o Gerente de Missão (GM) responde com o que muda.',
      },
      {
        type: 'tabela',
        title: 'O que você pode fazer',
        head: ['Ação', 'Como resolve'],
        rows: [
          ['Algo comum (andar, falar, procurar)', 'Só acontece, sem rolar'],
          ['Algo arriscado, sem ajuda', 'Dá errado: o Agente é uma pessoa normal'],
          ['Solicitar à Agência', '6d4: muda um fato do passado recente a seu favor'],
          ['Habilidade Anômala', 'Cumpra o gatilho dela e role 6d4'],
          ['Usar uma Requisição', 'Item da Agência: faz o que a descrição dele diz'],
          [
            'Proteger-se de um Ferimento',
            'Gaste 1 GQ (Garantia de Qualidade) por ponto, sem rolar',
          ],
        ],
      },
      {
        type: 'lista',
        title: 'Atacar',
        items: [
          'Não há rolagem de ataque nem tabela de armas. Para ferir, use uma habilidade que cause Ferimento ou faça um pedido à Agência, em geral com Dinamismo.',
          'Ferimento 1 já mata uma pessoa comum. Quem assistir pode virar uma Ponta Solta, a testemunha que precisa ser resolvida.',
          'Contra Anomalias Menores, força física também serve.',
        ],
      },
      {
        type: 'tabela',
        title: 'Equipamento que toda equipe leva',
        head: ['Item', 'O que faz', 'Cuidado'],
        rows: [
          [
            'Maleta Perfeitamente Normal',
            'Prende uma Anomalia de qualquer tamanho',
            'Ela precisa estar calma, exausta ou colaborando',
          ],
          [
            'Pistola de Ondulação',
            'Destrói uma Anomalia de vez',
            'Um tiro por missão, com o alvo à vista. Atirar em outra coisa: 3 Deméritos',
          ],
        ],
        note: 'A Pistola não dispara contra Agentes.',
      },
    ],
  },
  {
    key: 'defesa',
    section: 'combate',
    title: 'Defesa, Ferimento e morte',
    summary: 'Ninguém rola para se defender: você paga para não se machucar.',
    tags: 'dano proteção armadura vida PV esquiva seguro morrer ressuscitar cura cobertura condições',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '1 GQ', label: 'anula 1 ponto de Ferimento (qualquer Qualidade serve)' },
          { value: 'Ferimento 1', label: 'mata uma pessoa comum' },
          { value: '−5 Méritos', label: 'preço de voltar da morte' },
        ],
      },
      {
        type: 'passos',
        title: 'Quando algo vai ferir você',
        items: [
          'Antes do golpe: peça à Agência ou use uma habilidade para sair da situação.',
          'Não deu? O GM diz quantos pontos de Ferimento vêm.',
          'Gaste essa quantidade de GQs (Garantias de Qualidade, os pontos das suas Qualidades), de onde quiser. O golpe acontece à vista de todos, mas não machuca.',
          'Sem GQs suficientes, ou se preferir não gastar, o Agente morre.',
          'Morreu? Perca 5 Méritos e volte na Sala de Descanso da filial, com as memórias.',
        ],
      },
      {
        type: 'texto',
        text: 'Exemplo: ganchos causam Ferimento 2. Você gasta 1 GQ de Empatia e 1 de Sutileza e não sente nada. Os ganchos continuam presos: se a Anomalia puxar você, pode vir mais Ferimento.',
      },
      {
        type: 'tabela',
        title: 'Tamanho do Ferimento',
        head: ['Pontos', 'Exemplo', 'Quem vê acha que…'],
        rows: [
          ['1', 'Tiro, espada, queda alta', 'pode ter sido algo comum'],
          ['2', 'Órgãos arrancados sem corte', 'foi algo impossível'],
          ['3', 'Corpo torcido em espiral', 'foi algo muito pior'],
          ['4 ou mais', 'Pior ainda', 'nunca mais esquece'],
        ],
        note: 'Quanto maior o Ferimento, mais Pontas Soltas (testemunhas do sobrenatural) ele costuma deixar.',
      },
      {
        type: 'lista',
        title: 'Bom saber',
        items: [
          'Não existem pontos de vida, armadura, bônus de cobertura nem lista de condições. Osso quebrado e susto são só interpretação.',
          'Dívida de Méritos: se a volta deixar você abaixo de zero, os próximos Méritos pagam a conta primeiro.',
          'O seguro cobre só você, não a sua família nem os seus amigos.',
          'Tire lâminas e balas do corpo antes do fim da missão.',
        ],
      },
    ],
  },
  {
    key: 'anomalia',
    section: 'combate',
    title: 'Enfrentar e capturar uma Anomalia',
    summary: 'O alvo é prender, não matar: descubra o que ela quer.',
    tags: 'missão foco domínio captura arca monstro investigação maleta neutralizar resultado',
    blocks: [
      {
        type: 'passos',
        title: 'A missão em 3 partes',
        items: [
          'Reuniões matinais: cenas do dia a dia, até a chamada com as pistas.',
          'Investigação: siga as pistas e cuide das testemunhas.',
          'Encontro: entre no Domínio, o lugar de poder da Anomalia, e resolva.',
        ],
      },
      {
        type: 'texto',
        text: 'O Foco é o sentimento por alguma coisa que criou a Anomalia, como “amor por esta velha árvore”. Ela tenta espalhar esse sentimento, e a aparência e as ações dela dão pistas dele.',
      },
      {
        type: 'tabela',
        title: 'Como deixá-la pronta para a Maleta',
        head: ['Caminho', 'O que ela sente'],
        rows: [
          ['Satisfazer o Foco por um tempo', 'Satisfação'],
          ['Provar que ela atrapalha o próprio objetivo', 'Confusão'],
          ['Tirar dela a fonte do Foco', 'Desespero'],
          ['Cansá-la na força', 'Exaustão (último recurso)'],
        ],
        note: 'Nem todo caminho funciona com toda Anomalia.',
      },
      {
        type: 'tabela',
        title: 'Como a missão termina',
        head: ['Resultado', 'Quando', 'Cada Agente'],
        rows: [
          ['Capturada', 'Entregue à Arca, a prisão da Agência', '+3 Méritos'],
          ['Neutralizada', 'Destruída', 'Nada'],
          ['Perdida', 'Escapou', '3 Deméritos'],
        ],
      },
    ],
  },
  {
    key: 'conflito',
    section: 'combate',
    title: 'Quando dois Agentes brigam',
    summary: 'Um jeito justo de decidir quando os jogadores querem coisas opostas.',
    tags: 'conflito disputa pvp discussão votação veto desempate',
    blocks: [
      {
        type: 'texto',
        text: 'Use quando um Agente quer impedir o outro e ninguém cede. Se os jogadores já concordam com o desfecho, só contem a cena.',
      },
      {
        type: 'passos',
        title: 'Decidir nos dados',
        items: [
          'Cada um diz o seu objetivo.',
          'Todos rolam 6d4 ao mesmo tempo e contam os 3s. Aqui não há Caos nem Triscendência (o crítico).',
          'Somem os 3s de rolagem em rolagem.',
          'Vence quem tiver pelo menos 6 e mais do que os outros.',
          'Contem juntos como a briga chegou a esse fim. As habilidades ficam sem limite nessa cena.',
        ],
      },
      {
        type: 'tabela',
        title: 'Outros jeitos de decidir',
        head: ['Jeito', 'Como é'],
        rows: [
          ['Votação', 'A mesa vota; no empate, o GM (Gerente de Missão) decide'],
          ['Juiz rotativo', 'A cada briga, um jogador diferente decide'],
          ['Palavra do GM', 'O GM decide'],
          ['Aniversário', 'Vence quem faz aniversário mais perto da data de hoje'],
        ],
        note: 'Opcional, menos no Juiz rotativo: quem perde ganha 1 Ponto de Veto. Com 3, gaste-os para vencer uma decisão.',
      },
      {
        type: 'dica',
        text: 'O jeito desta mesa aparece nas regras da campanha. Morte definitiva ou mudança grande num Agente só com o jogador dele de acordo.',
      },
    ],
  },
  {
    key: 'recursos',
    section: 'recursos',
    title: 'O que você gasta e como volta',
    summary: 'GQs, Méritos, Deméritos e o que comprar com eles.',
    tags: 'mérito demérito descanso recuperar recarregar comprar requisição loja reputação dinheiro relatório',
    blocks: [
      {
        type: 'tabela',
        title: 'Os seus pontos',
        head: ['Ponto', 'Serve para', 'Volta quando'],
        rows: [
          [
            'GQs (Garantias de Qualidade)',
            'Trocar dados e ignorar Ferimento',
            'Entre missões, todas',
          ],
          ['Méritos', 'Comprar Requisições e voltar da morte', 'Ao cumprir o trabalho'],
          ['Deméritos', 'Nada: estragam a sua reputação', 'Só se acumulam'],
        ],
        note: 'Descansar no meio da missão não recupera GQs. O que recupera: a Triscendência (exatamente três 3s nos dados) e alguns Relacionamentos.',
      },
      {
        type: 'tabela',
        title: 'Como ganhar Méritos',
        head: ['Feito', 'Méritos'],
        rows: [
          ['Capturar a Anomalia', '3'],
          ['Relatório de missão exemplar', '6'],
          ['Relatório só completo', '3'],
          ['Comportamento Sancionado da Competência', '1 cada vez'],
          ['Os três Comportamentos na mesma missão', '+3'],
          ['Objetivo Opcional', 'O valor dito no começo da missão'],
        ],
        note: 'Ensinar uma regra a um colega, apontar um Demérito que ele merecia e mostrar lealdade também contam. No fim, dá para pedir os que ficaram esquecidos.',
      },
      {
        type: 'lista',
        title: 'O que dá Demérito',
        items: [
          'Deixar a Anomalia fugir: 3.',
          'Disparar a Pistola de Ondulação em outro alvo: 3.',
          'Quebrar a Diretriz Primária, a regra do seu cargo: 1 cada vez.',
          'Usar habilidades fora do trabalho ou falar mal da Agência.',
        ],
      },
      {
        type: 'tabela',
        title: 'Reputação pelos Deméritos',
        head: ['Deméritos', 'Você é'],
        rows: [
          ['0', 'Boa Reputação'],
          ['1 ou 2', 'Precisa de Melhorias, depois de Sérias Melhorias'],
          ['3', '“Aquele” Funcionário'],
          ['4 a 6', 'Sozinho no Almoço, alvo de indiretas, fora das festas'],
          ['7 a 9', 'Uma decepção cada vez maior'],
          ['10 ou mais', 'Sem acesso à sala de frozen yogurt'],
        ],
      },
      {
        type: 'tabela',
        title: 'Requisições: itens para comprar na Agência',
        head: ['Item', 'O que faz', 'Méritos'],
        rows: [
          ['Clipe de Papel Prático', 'Guarda documentos e arquivos sem limite', '1 (alugar) ou 15'],
          [
            'Armário de Bolso pequeno',
            'Uma mochila que você acessa de qualquer lugar',
            '1 (alugar) ou 11',
          ],
          ['Armário de Bolso grande', 'O mesmo, do tamanho de uma garagem', '3 (alugar) ou 33'],
          ['Serviço de Carros', 'Um veículo que leva a equipe toda', '1 (uma vez) ou 15'],
          ['Divulgação Mental', 'Conversa por pensamento entre quem assinou', '1 (uma vez) ou 15'],
          ['Vale-presente', '1.000 dólares em objetos comuns', '1'],
          ['Troca de departamento', 'Muda a sua Competência', '15; depois, 30'],
          ['Revisão de Histórico', 'Reescreve um momento banal do seu passado', '99'],
        ],
        note: 'Liberadas depois da primeira missão. Compra-se na Agência.',
      },
      {
        type: 'dica',
        text: 'Na ficha, aba Agência: “Intermissão: recarregar GQs” devolve todas de uma vez. Os Méritos você ajusta no topo da ficha.',
      },
    ],
  },
  {
    key: 'caos',
    section: 'recursos',
    title: 'Caos e Pontas Soltas',
    summary: 'O que fortalece a Anomalia e como evitar.',
    tags: 'reserva testemunha civil público segredo perigo evidência',
    blocks: [
      {
        type: 'tabela',
        title: 'Os dois problemas',
        head: ['', 'Caos', 'Ponta Solta'],
        rows: [
          [
            'O que é',
            'Energia que a Anomalia gasta contra vocês',
            'Quem viu ou tem prova do sobrenatural',
          ],
          [
            'De onde vem',
            'De cada dado sem 3 e de cada Burnout',
            'De poder ou Ferimento à vista de alguém',
          ],
          ['Quando some', 'No fim da missão', 'Quando vocês resolvem'],
        ],
        note: 'Burnout é o desgaste de usar uma Qualidade sem pontos. As Pontas Soltas que ficarem fazem a próxima Anomalia começar com mais Caos.',
      },
      {
        type: 'lista',
        title: 'Gerar menos Caos',
        items: [
          'Feche a rolagem com exatamente três 3s: o Caos é zero, mesmo com Burnout.',
          'Tirou quatro 3s? Gastar uma GQ (ponto da Qualidade) para desfazer um deles também leva a zero.',
          'Evite usar uma Qualidade com 0 pontos: cada Burnout é mais 1 de Caos.',
          'Só role quando precisar: conversar e investigar não gera Caos.',
        ],
      },
      {
        type: 'lista',
        title: 'Resolver uma Ponta Solta',
        items: [
          'Convença a pessoa de que tudo é perfeitamente normal.',
          'Não deu? Garanta que ninguém acredite nela nem veja a prova.',
          'Uma Ponta Solta mede o quanto a notícia se espalha: um casal pode valer 1; um famoso, mais de 12.',
          'Sobrou alguma? Anote o total no relatório. Dá para pedir uma missão de Limpeza depois.',
        ],
      },
    ],
  },
  {
    key: 'tempo',
    section: 'recursos',
    title: 'Entre missões: Tempo e prêmios',
    summary: 'O que dá para melhorar no Agente quando a missão acaba.',
    tags: 'evoluir evolução nível experiência subir carreira promoção MVP probatório folga aposentadoria',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '30', label: 'unidades de Tempo na carreira inteira' },
          { value: '1 a 3', label: 'por missão, o recomendado; a mesa combina' },
        ],
      },
      {
        type: 'texto',
        text: 'Cada unidade marca uma caixa num dos três medidores: Anomalia, Realidade ou Competência. A última caixa livre dos outros dois é riscada para sempre. Não há nível nem pontos de experiência.',
      },
      {
        type: 'tabela',
        title: 'O que cada medidor dá',
        head: ['Medidor', 'Benefício de cada caixa'],
        rows: [
          [
            'Competência (o cargo)',
            '+1 no máximo de GQs de uma Qualidade (até 9) e 3 Méritos. A cada 3 caixas, uma promoção.',
          ],
          [
            'Realidade (a vida fora)',
            '+1 de Conexão com um Relacionamento e o bônus dele na próxima missão',
          ],
          [
            'Anomalia (o poder)',
            'O manual do Agente deixa borrado de propósito: pergunte ao Gerente de Missão',
          ],
        ],
        note: 'GQs são as Garantias de Qualidade, os pontos que consertam dados. Caixa com código libera um documento trancado: só abra quando marcar a caixa.',
      },
      {
        type: 'tabela',
        title: 'Prêmios do fim da missão (um por Agente)',
        head: ['Prêmio', 'Quem recebe', 'O que ganha'],
        rows: [
          [
            'Regime Probatório',
            'Mais Deméritos',
            'Uma caixa de Anomalia, sem riscar as outras; usa a Bandeira Vermelha do Descrédito',
          ],
          ['MVP da Missão', 'Mais Méritos', 'Uma caixa de Competência, sem riscar as outras'],
          ['Participante', 'Os demais', '+1 de Conexão com um Relacionamento'],
        ],
        note: 'São dados nesta ordem. Empate no Probatório: vai quem tem menos Méritos. Empate no MVP: ganha quem tem menos Deméritos.',
      },
      {
        type: 'dica',
        text: 'Na ficha, aba Vida e Tempo: “Gastar 1 de Tempo” marca a caixa e risca as outras duas sozinho.',
      },
    ],
  },
  {
    key: 'habilidades',
    section: 'especial',
    title: 'Habilidades Anômalas',
    summary: 'Como ler e usar os três poderes da sua Anomalia.',
    tags: 'poder poderes magia gatilho custo ressonante sussurro catálogo drenagem cronometria crescimento arma sonho emaranhado ausência',
    blocks: [
      {
        type: 'passos',
        title: 'Usar uma habilidade',
        items: [
          'Cumpra o gatilho ou o custo escrito nela, como “aperte a mão de alguém”.',
          'Role 6d4 com a Qualidade indicada na habilidade.',
          'Pelo menos um 3: vale o efeito de sucesso. Nenhum 3: vale o efeito de falha, que também acontece.',
          'Veja se os 3s que sobraram compram algo a mais.',
        ],
      },
      {
        type: 'tabela',
        title: 'O que o texto quer dizer',
        head: ['Está escrito', 'Significa'],
        rows: [
          ['Para cada 3 adicional', 'O primeiro 3 paga o sucesso; cada outro repete o extra'],
          ['A cada três 3s', 'Uma vez com 3, duas vezes com 6'],
          ['Com seis ou mais 3s', 'Só se você chegar a 6'],
          ['Gaste 3s', 'Use os 3s como moeda para escolher efeitos da lista'],
        ],
      },
      {
        type: 'tabela',
        title: 'As nove Anomalias',
        head: ['Anomalia', 'Mexe com'],
        rows: [
          ['Sussurro', 'O que as pessoas dizem e ouvem'],
          ['Catálogo', 'Objetos que aparecem na hora certa'],
          ['Drenagem', 'Desejo e perda: tirar aos poucos'],
          ['Cronometria', 'O tempo e a rotina'],
          ['Crescimento', 'O corpo e a carne'],
          ['Arma', 'Força direta e destruição'],
          ['Sonho', 'Ilusão e pesadelo'],
          ['Emaranhado', 'Espaço, portas e atalhos'],
          ['Ausência', 'Sumir e fazer sumir'],
        ],
        note: 'Cada Agente começa com três habilidades de uma Anomalia. Criar outro uso para elas é proibido e perigoso.',
      },
    ],
  },
  {
    key: 'realidade',
    section: 'especial',
    title: 'Realidade e Relacionamentos',
    summary: 'O que atrapalha você, o que alivia o Burnout e quem ajuda.',
    tags: 'gatilho alívio conexão rede família amigos cuidador sobrecarregado perseguido astro endividado romântico mandachuva criatura recém-nascido',
    blocks: [
      {
        type: 'texto',
        text: 'A Realidade é a sua vida fora da Agência. No Gatilho, o Gerente de Missão traz um problema dela: ignorar custa 1 de Conexão com alguém. No Alívio, você ignora todo o Burnout, o desgaste que apaga 3s e gera Caos.',
      },
      {
        type: 'tabela',
        title: 'Gatilho e Alívio de cada Realidade',
        head: ['Realidade', 'Gatilho', 'Alívio: quando você…'],
        rows: [
          ['Cuidador', 'O seu dependente quer atenção', 'entretém o dependente'],
          ['Sobrecarregado', 'O telefone do outro emprego toca', 'trabalha ou treina para ele'],
          ['Perseguido', 'Alguém reconhece você e vai contar', 'apaga os seus rastros'],
          ['Astro', 'Um fã exige a sua atenção', 'prova o seu valor'],
          ['Endividado', 'Uma conta custa mais do que você tem', 'consegue um bom negócio'],
          [
            'Recém-Nascido',
            'Você não sabe fazer algo comum',
            'deixa o mundo mais parecido com você',
          ],
          ['Romântico', 'Surge um clima com alguém', 'fica mais atraente ou simpático'],
          ['Mandachuva', 'Alguém do seu grupo faz um pedido', 'aumenta a influência do grupo'],
          ['Criatura', 'Um impulso da sua natureza aparece', 'parece menos interessante'],
        ],
        note: 'Cada Realidade tem um medidor de 4 caixas. Quando ele se esgota, essa vida acaba e você escolhe outra.',
      },
      {
        type: 'numeros',
        title: 'Conexão: a força de cada laço',
        items: [
          { value: '6, 3 e 3', label: 'nos três Relacionamentos do começo' },
          { value: '9', label: 'máximo: a pessoa entra na sua Rede' },
          { value: '0', label: 'você perde a pessoa para sempre' },
        ],
      },
      {
        type: 'tabela',
        title: 'Bônus de Conexão: o que a pessoa faz por você',
        head: ['Tipo', 'Na missão'],
        rows: [
          ['Crânio', 'Avisa de um perigo antes que aconteça'],
          ['Compassivo', 'Acalma um grupo pequeno; não vira Ponta Solta (testemunha)'],
          ['Conectado', 'Apresenta você a quase qualquer pessoa'],
          ['Amaldiçoado', 'Uma vez, passa azar para um alvo'],
          ['Pioneiro', 'Uma vez, empresta o aparelho perfeito'],
          ['Energizante', 'Uma vez, um ritual entre vocês devolve 3 GQs (pontos de Qualidade)'],
          ['Na Moda', 'Arruma roupa ou disfarce'],
          ['Influente', 'Uma vez, espalha uma ideia por toda parte'],
          ['Móvel', 'Dá carona ou empresta um veículo incomum'],
          ['Durão', 'Estando perto, protege de 1 Ferimento, até 3 vezes'],
          ['Venerável', 'Uma vez, dá o conselho certo sobre pessoas'],
          ['Erudito', 'Uma vez, responde sobre história ou mecanismos'],
        ],
        note: 'Vale na missão seguinte a aumentar a Conexão com a pessoa, e sempre se ela estiver na sua Rede. Estragar o que ela emprestou custa 1 de Conexão.',
      },
    ],
  },
  {
    key: 'competencia',
    section: 'especial',
    title: 'Competência: o que rende Mérito',
    summary: 'A regra do seu cargo: o que evitar e o que fazer sempre.',
    tags: 'cargo classe diretriz comportamento sancionado RP P&D barista CEO estagiário coveiro recepção atendimento palhaço',
    blocks: [
      {
        type: 'numeros',
        items: [
          { value: '−1', label: 'Demérito cada vez que quebrar a Diretriz Primária' },
          { value: '+1', label: 'Mérito cada vez que fizer um Comportamento Sancionado' },
          { value: '+3', label: 'Méritos se fizer os três na mesma missão' },
        ],
      },
      {
        type: 'tabela',
        title: 'Por cargo',
        head: ['Cargo', 'Demérito se…', 'Mérito ao…'],
        rows: [
          ['RP', 'mentir', 'distrair; dar ótima desculpa; encerrar um assunto para sempre'],
          [
            'P&D',
            'fizer a mesma coisa duas vezes',
            'achar o que alguém precisa; reinventar a roda; mudar uma vida',
          ],
          [
            'Barista',
            'disser o nome de alguém corretamente',
            'acolher alguém; exibir o que sabe; agitar os ânimos',
          ],
          [
            'CEO',
            'acatar uma ordem',
            'conseguir que façam o que quer; aproveitar a vida; fazer um sacrifício necessário',
          ],
          [
            'Estagiário',
            'recusar um pedido',
            'falhar com confiança; passar vergonha pelos outros; parar algo de repente',
          ],
          [
            'Coveiro',
            'tocar em algo vivo',
            'descobrir podres; limpar bagunça; enterrar um problema',
          ],
          [
            'Recepção',
            'sentar ou deixar pergunta sem resposta (escolha um)',
            'interrogar; confiscar; fechar uma porta para sempre',
          ],
          [
            'Atendimento',
            'der uma má notícia',
            'ajudar alguém a desabafar; assumir culpa alheia; ligar alguém a um destino inesperado',
          ],
          [
            'Palhaço',
            'falar sobre sentimentos',
            'arrasar; revelar algo embaraçoso; exigir um sorriso',
          ],
        ],
        note: 'Cada cargo também tem uma Requisição Inicial: um item especial que só você pode usar.',
      },
    ],
  },
];

export const TRIANGLE_QUICK_GUIDE: QuickGuide = {
  source: 'Triangle Agency: O Jogo de Interpretação (Manual do Agente de Campo)',
  examples: 'burnout, ponta solta, ferimento',
  cards: CARDS,
};
