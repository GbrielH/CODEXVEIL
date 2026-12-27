/**
 * Guia rápido do Cyberpunk RED: nove cartões de consulta para tirar dúvida no meio da sessão, sem
 * abrir o livro. Escritos pelo Codexveil com palavras nossas; os números foram conferidos no livro
 * importado. É do sistema, não da campanha: nenhum segredo de mesa entra aqui. O site, o app e o
 * Tomo leem daqui.
 */

export type CpGuideBlock =
  | { type: 'texto'; text: string }
  | { type: 'lista'; title?: string; items: readonly string[] }
  | { type: 'passos'; title?: string; items: readonly string[] }
  | {
      type: 'tabela';
      title: string;
      head: readonly string[];
      rows: readonly (readonly string[])[];
      note?: string;
    }
  | { type: 'dica'; text: string };

export interface CpGuideCard {
  key: string;
  title: string;
  /** Uma frase: quando abrir este cartão. */
  summary: string;
  /** Palavras que a busca também aceita. */
  tags: string;
  blocks: readonly CpGuideBlock[];
}

export const CP_QUICK_GUIDE: readonly CpGuideCard[] = [
  {
    key: 'distancia',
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
        note: 'Briga: a armadura inteira protege, e quem tem Cyberbraço causa pelo menos 2d6. Artes Marciais: ignora metade da armadura.',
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
    key: 'turno',
    title: 'Turno, dano e ferimento',
    summary: 'O que cabe no seu turno e o que acontece quando os PV caem.',
    tags: 'iniciativa ação movimento MOVE PV SP armadura teste de morte ferido estabilizar descanso cura sorte',
    blocks: [
      {
        type: 'lista',
        title: 'O seu turno',
        items: [
          'Iniciativa: REF + 1d10. O maior age primeiro.',
          'Cada turno dura uns 3 segundos e tem 1 Ação de Movimento + 1 Ação.',
          'Movimento: até MOVE × 2 metros (MOVE em quadrados de 2 m). Dá para andar, agir e continuar andando.',
          'Correr: gaste a sua Ação para mover de novo.',
          'Ações comuns: atacar, recarregar, agarrar, usar uma perícia, estabilizar alguém, levantar, usar um objeto, entrar num veículo ou esperar um gatilho.',
        ],
      },
      {
        type: 'lista',
        title: 'Todo teste',
        items: [
          'STAT + perícia + 1d10, e precisa passar da Dificuldade (DV). Empate falha.',
          'Tirou 10 no dado: role outro d10 e some. Tirou 1: role outro e subtraia. Só uma vez.',
          'Sorte (LUCK): diga antes de rolar quantos pontos vai gastar; cada um soma 1. Voltam na sessão seguinte.',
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
        note: 'O Codexveil aplica isso sozinho nas rolagens e no limite de movimento do mapa, e mostra a conta.',
      },
      {
        type: 'lista',
        title: 'Teste de Morte',
        items: [
          'Role 1d10: precisa sair MENOS que o seu CORPO. Dez é falha automática. Falhou uma vez, morreu.',
          'Cada teste que você passa soma +1 na rolagem do próximo.',
          'Levar dano de ataque estando mortalmente ferido causa uma lesão crítica e soma +1 no Teste de Morte.',
        ],
      },
      {
        type: 'lista',
        title: 'Voltar a ficar de pé',
        items: [
          'Estabilizar: 1 Ação, TECH + Primeiros Socorros ou Paramédico + 1d10 contra a DV do estado.',
          'Mortalmente ferido e estabilizado: volta com 1 PV e fica 1 minuto desacordado.',
          'Depois disso, cada dia inteiro de descanso devolve PV iguais ao seu CORPO.',
        ],
      },
    ],
  },
  {
    key: 'trauma-team',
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

/** Texto corrido de um cartão (busca e Tomo). */
export function cpGuideText(card: CpGuideCard): string {
  const lines = card.blocks.map((block) => {
    switch (block.type) {
      case 'texto':
      case 'dica':
        return block.text;
      case 'lista':
      case 'passos':
        return `${block.title ? `${block.title}: ` : ''}${block.items.join(' ')}`;
      case 'tabela':
        return `${block.title} [${block.head.join(' | ')}]: ${block.rows
          .map((row) => row.join(' | '))
          .join('; ')}.${block.note ? ` ${block.note}` : ''}`;
    }
  });
  return `${card.title}. ${card.summary}\n${lines.join('\n')}`;
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR');

/** Cartões que falam de tudo o que foi digitado, em qualquer ordem e sem acento. */
export function searchCpGuide(query: string): readonly CpGuideCard[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return CP_QUICK_GUIDE;
  return CP_QUICK_GUIDE.filter((card) => {
    const text = plain(`${cpGuideText(card)} ${card.tags}`);
    return words.every((word) => text.includes(word));
  });
}
