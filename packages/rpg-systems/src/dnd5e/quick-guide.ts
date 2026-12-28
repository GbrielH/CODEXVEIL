import type { QuickGuide } from '../quick-guide';

export const DND5E_QUICK_GUIDE: QuickGuide = {
  source: 'Dungeons & Dragons — SRD 5.2.1 do Codexveil e Livro do Jogador de 2014',
  examples: 'vantagem, cobertura, concentração',
  cards: [
    {
      key: 'testes',
      section: 'testes',
      title: 'Como fazer um teste',
      summary: 'Qual dado jogar, quanto somar e como saber se deu certo.',
      tags: 'dado rolar d20 dificuldade CD sucesso falha crítico atributo vantagem desvantagem ajudar',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '1d20', label: 'um dado de 20 faces' },
            { value: 'Igual ou maior', label: 'sucesso contra a Classe de Dificuldade (CD)' },
            { value: 'Menor', label: 'falha' },
          ],
        },
        {
          type: 'passos',
          title: 'Quando o resultado é incerto',
          items: [
            'Diga o que quer fazer. O mestre indica o atributo e a CD, o número que você precisa alcançar.',
            'Role 1d20 e some o modificador do atributo. Se tiver proficiência na perícia ou ferramenta usada, some também o bônus de proficiência.',
            'Aplique os outros bônus e penalidades. Se o total alcançar a CD, você consegue.',
            'Se ficar abaixo, você pode não avançar ou conseguir algo com uma complicação.',
          ],
        },
        {
          type: 'tabela',
          title: 'Exemplos de dificuldade',
          head: ['O que você quer fazer', 'O que usar', 'CD'],
          rows: [
            ['Pousar de pé em terreno difícil após um salto', 'Destreza (Acrobacia)', '10'],
            ['Abrir uma fechadura comum sem chave', 'Destreza com ferramentas de ladrão', '15'],
            ['Arrebentar uma corrente', 'Força', '20'],
            ['Escapar de algemas', 'Destreza', '20'],
          ],
          note: 'Para abrir a fechadura desse exemplo, você precisa ter proficiência nas ferramentas.',
        },
        {
          type: 'texto',
          text: 'Exemplo: você tem +4 em Acrobacia e tira 6 no dado. O total é 10. Se a CD era 10, você pousa de pé.',
        },
        {
          type: 'tabela',
          title: 'Vantagem e desvantagem',
          head: ['Situação', 'Como jogar'],
          rows: [
            ['Vantagem', 'Role dois dados de 20 faces e use o maior.'],
            ['Desvantagem', 'Role dois dados de 20 faces e use o menor.'],
            ['As duas juntas', 'Jogue só um dado, mesmo com várias fontes de uma delas.'],
            ['Várias vantagens ou desvantagens', 'Continue com apenas dois dados.'],
          ],
          note: 'Escolha o resultado do dado antes de somar os bônus. Isso também vale para ataques e resistências.',
        },
        {
          type: 'lista',
          title: 'E se sair 1 ou 20?',
          items: [
            'Em um teste comum de atributo, compare o total com a CD mesmo se o dado mostrar 1 ou 20.',
            'O acerto crítico e o erro automático valem nas jogadas de ataque. As rolagens contra a morte também têm regras próprias.',
          ],
        },
        {
          type: 'lista',
          title: 'Quando tem mais gente envolvida',
          items: [
            'Ajudar: quem conduz a tarefa joga com vantagem. Você precisa conseguir tentar a tarefa sozinho e a ajuda precisa ser útil. Em combate, gaste sua ação.',
            'Disputa: cada lado faz sua jogada. O maior total vence. Se empatar, a situação fica como estava.',
            'Grupo: todos jogam. Se pelo menos metade passar, o grupo consegue.',
          ],
        },
      ],
    },
    {
      key: 'pericias',
      section: 'testes',
      title: 'Atributos, perícias e resistências',
      summary:
        'Onde achar o bônus para investigar uma pista, escalar um muro ou escapar de uma magia.',
      tags: 'proficiência especialização modificador salvaguarda passiva percepção furtividade habilidade',
      blocks: [
        {
          type: 'texto',
          text: 'O atributo é o valor da sua capacidade. O modificador é o número que você soma ao dado. Para calcular, tire 10 do atributo, divida por 2 e arredonde para baixo.',
        },
        {
          type: 'tabela',
          title: 'Do atributo ao modificador',
          head: ['Atributo', 'Modificador'],
          rows: [
            ['8 ou 9', '−1'],
            ['10 ou 11', '0'],
            ['12 ou 13', '+1'],
            ['14 ou 15', '+2'],
            ['16 ou 17', '+3'],
            ['18 ou 19', '+4'],
            ['20 ou 21', '+5'],
          ],
        },
        {
          type: 'tabela',
          title: 'Perícias e seus atributos habituais',
          head: ['Atributo', 'Perícias'],
          rows: [
            ['Força', 'Atletismo'],
            ['Destreza', 'Acrobacia, Furtividade e Prestidigitação'],
            ['Constituição', 'Nenhuma perícia própria'],
            ['Inteligência', 'Arcanismo, História, Investigação, Natureza e Religião'],
            ['Sabedoria', 'Adestrar Animais, Intuição, Medicina, Percepção e Sobrevivência'],
            ['Carisma', 'Atuação, Enganação, Intimidação e Persuasão'],
          ],
        },
        {
          type: 'tabela',
          title: 'Bônus de proficiência pelo nível do personagem',
          head: ['Nível', 'Bônus'],
          rows: [
            ['1 a 4', '+2'],
            ['5 a 8', '+3'],
            ['9 a 12', '+4'],
            ['13 a 16', '+5'],
            ['17 a 20', '+6'],
          ],
          note: 'Some o bônus uma vez por jogada. Uma característica como Especialização pode dobrar esse bônus.',
        },
        {
          type: 'lista',
          title: 'Qual número usar?',
          items: [
            'Perícia: com Destreza 16 e proficiência de +2 em Furtividade, seu bônus é +3 + 2 = +5. Role um dado de 20 faces e some 5.',
            'Resistência ou salvaguarda: para evitar uma ameaça, role um dado de 20 faces e some o modificador do atributo pedido. Some a proficiência se a tiver nessa resistência.',
            'Valor passivo: use 10 + o bônus da perícia, sem jogar o dado. Com vantagem, some 5. Com desvantagem, tire 5. A penalidade de Exaustão só vale quando você rola o dado.',
          ],
        },
        {
          type: 'dica',
          text: 'O Codexveil calcula os modificadores, as perícias e as resistências na ficha. Se usar o bônus pronto, a proficiência já está na conta.',
        },
      ],
    },
    {
      key: 'turno',
      section: 'combate',
      title: 'O que fazer no seu turno',
      summary: 'Quem age primeiro, como dividir o movimento e quando usar uma reação.',
      tags: 'iniciativa rodada ação bônus movimento livre reação surpresa preparar disparada esquivar alerta forma selvagem cura pelas mãos procurar estudar influenciar',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '6 segundos', label: 'duração aproximada de uma rodada' },
            { value: '1 ação', label: 'na sua vez' },
            { value: '1 ação bônus', label: 'se algo permitir' },
            { value: '1 reação', label: 'volta no início da sua próxima vez' },
          ],
        },
        {
          type: 'passos',
          title: 'Começou o combate',
          items: [
            'Role 1d20 e some o bônus de iniciativa da ficha. Ele já inclui o modificador de Destreza e os outros bônus aplicáveis.',
            'Se estiver invisível, role com vantagem. Se estiver incapacitado ou for surpreendido pelo combate, role com desvantagem.',
            'O maior total age primeiro. Entre personagens dos jogadores, vocês escolhem a ordem dos empatados.',
            'Cada participante tem uma vez por rodada. Repitam a mesma ordem nas rodadas seguintes.',
          ],
        },
        {
          type: 'texto',
          text: 'A surpresa dá desvantagem na iniciativa. Quando chegar sua vez, você pode agir normalmente.',
        },
        {
          type: 'dica',
          text: 'No Livro do Jogador de 2014: quem é surpreendido perde o movimento e as ações do primeiro turno e só pode reagir depois dele.',
        },
        {
          type: 'lista',
          title: 'Talento Alerta',
          items: [
            'O Codexveil soma o bônus de proficiência à iniciativa. Com Destreza +3 e proficiência +2, seu bônus fica +5.',
            'Logo após a rolagem, você pode trocar sua iniciativa com a de um aliado que concorde. Nenhum dos dois pode estar incapacitado.',
            'No Livro do Jogador de 2014: Alerta dá +5 fixos, evita surpresa enquanto você está consciente e impede a vantagem de quem ataca sem ser visto.',
          ],
        },
        {
          type: 'lista',
          title: 'O que cabe na sua vez',
          items: [
            'Movimento: ande até o seu deslocamento. Pode usar uma parte, agir e continuar andando.',
            'Ação: escolha uma das opções abaixo ou uma ação que sua ficha permita.',
            'Ação bônus: use uma magia ou habilidade que peça esse tipo de ação. Se tiver várias opções, escolha uma.',
            'Sem gastar ação: fale ou gesticule brevemente e interaja com um objeto simples, como sacar a espada. Um segundo objeto exige uma ação.',
          ],
        },
        {
          type: 'tabela',
          title: 'Ações comuns',
          head: ['Ação', 'O que acontece'],
          rows: [
            ['Atacar', 'Faça um ataque. Algumas habilidades permitem mais.'],
            ['Magia', 'Conjure uma magia ou use um item ou habilidade mágica que exija uma ação.'],
            ['Disparada', 'Ganhe movimento igual ao seu deslocamento atual.'],
            ['Desengajar', 'Seu movimento não provoca ataques de oportunidade até o fim da vez.'],
            ['Esquivar', 'Dificulte os ataques contra você até sua próxima vez.'],
            ['Ajudar', 'Dê vantagem em um teste ou ataque, ou preste primeiros socorros.'],
            ['Esconder', 'Fora da vista e com cobertura, passe em Furtividade CD 15.'],
            ['Procurar', 'Use Sabedoria para perceber algo ou entender uma intenção.'],
            ['Estudar', 'Use Inteligência para lembrar uma informação ou deduzir algo.'],
            ['Influenciar', 'Tente mudar a atitude de alguém com Carisma ou Adestrar Animais.'],
            ['Preparar', 'Escolha um acontecimento e como vai reagir a ele.'],
            ['Usar objeto', 'Use um item que exige uma ação ou interaja com outro objeto.'],
          ],
        },
        {
          type: 'lista',
          title: 'Procurar ou Estudar?',
          items: [
            'Procurar usa Sabedoria com Intuição, Medicina, Percepção ou Sobrevivência. Por exemplo, use Percepção para notar marcas no chão.',
            'Estudar usa Inteligência com Arcanismo, História, Investigação, Natureza ou Religião. Use Investigação para deduzir como as marcas foram feitas.',
            'No Livro do Jogador de 2014: Procurar pode usar Percepção ou Investigação. Estudar não é uma ação separada.',
          ],
        },
        {
          type: 'lista',
          title: 'Ações de classe',
          items: [
            'Forma Selvagem: o druida usa uma ação bônus para virar uma fera conhecida e ganha PV temporários iguais ao nível de druida.',
            'Cura pelas Mãos: o paladino usa uma ação bônus para tocar alguém e gastar pontos da reserva. Ela tem 5 pontos por nível de paladino e volta no descanso longo. Gastar 5 pontos remove Envenenado.',
            'No Livro do Jogador de 2014: ambas normalmente gastam uma ação. O druida do Círculo da Lua pode se transformar com ação bônus.',
            'Surto de Ação: o guerreiro ganha uma ação extra no turno. Pode usá-la para atacar de novo, mas não para a ação Magia.',
            'No Livro do Jogador de 2014: a ação extra também permite conjurar.',
          ],
        },
        {
          type: 'lista',
          title: 'Reagir fora da sua vez',
          items: [
            'Uma reação é uma resposta a algo que acabou de acontecer. Você também pode usá-la na própria vez.',
            'Preparar: diga um gatilho que consiga perceber e escolha uma ação ou movimento. Quando acontecer, use a reação logo depois ou deixe passar.',
            'Exemplo: se a porta abrir, vou atirar. Se ela não abrir antes da sua próxima vez, a oportunidade passa.',
            'Oportunidade: se um inimigo que você vê sair do seu alcance, gaste a reação para atacá-lo corpo a corpo logo antes de ele sair.',
          ],
        },
      ],
    },
    {
      key: 'ataque',
      section: 'combate',
      title: 'Atacar e causar dano',
      summary: 'Como acertar com uma arma, calcular um crítico e descontar o dano.',
      tags: 'acerto erro crítico falha natural arma espada arco soco distância resistência vulnerabilidade',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '1d20 + bônus', label: 'um dado de 20 faces mais o bônus de ataque' },
            { value: '20 no dado', label: 'acerto crítico' },
            { value: '1 no dado', label: 'erro automático' },
          ],
        },
        {
          type: 'passos',
          title: 'Do alvo ao dano',
          items: [
            'Escolha um alvo ao alcance da arma e veja se há vantagem ou desvantagem.',
            'Role 1d20 e some o modificador do atributo usado. Se tiver proficiência com a arma, some o bônus de proficiência.',
            'Compare o total com a Classe de Armadura (CA) do alvo. Se igualar ou passar, acertou.',
            'Role os dados de dano da arma. Some o mesmo modificador de atributo usado para acertar e os bônus de dano que tiver.',
            'Aplique resistência ou vulnerabilidade. Tire o dano final dos pontos de vida do alvo.',
          ],
        },
        {
          type: 'tabela',
          title: 'Qual atributo usar?',
          head: ['Ataque', 'Modificador'],
          rows: [
            ['Arma corpo a corpo', 'Força'],
            ['Arma à distância', 'Destreza'],
            ['Arma com acuidade', 'Escolha Força ou Destreza para acerto e dano.'],
            ['Arma corpo a corpo com arremesso', 'O mesmo que usaria de perto.'],
            ['Soco ou chute', 'Força. Você tem proficiência nesse ataque.'],
          ],
          note: 'Um ataque desarmado comum causa 1 + modificador de Força de dano de concussão.',
        },
        {
          type: 'texto',
          text: 'Exemplo: com Força +3 e proficiência +2, você tira 12 e soma 5. O total 17 acerta CA 17. Se a arma causa um dado de oito faces de dano, role esse dado e some 3.',
        },
        {
          type: 'lista',
          title: 'Se sair um crítico',
          items: [
            'O 20 no dado acerta mesmo que o total não alcance a CA. O 1 erra mesmo que os bônus bastassem.',
            'Role duas vezes todos os dados de dano do ataque, inclusive os extras, como os de Ataque Furtivo. Some os modificadores fixos uma vez.',
            'Exemplo: uma adaga que causa 1d4 + 3 passa a causar 2d4 + 3. São dois dados de quatro faces mais 3.',
          ],
        },
        {
          type: 'tabela',
          title: 'O alvo resiste a esse tipo de dano?',
          head: ['Situação', 'Se o dano era 9'],
          rows: [
            ['Normal', 'Sofre 9.'],
            ['Resistência', 'Sofre 4. Divida por 2 e arredonde para baixo.'],
            ['Vulnerabilidade', 'Sofre 18. Dobre o dano.'],
          ],
          note: 'Faça essa conta depois dos outros ajustes. Duas resistências ao mesmo dano só reduzem uma vez.',
        },
        {
          type: 'dica',
          text: 'Para armas reconhecidas na ficha, o Codexveil calcula o bônus de ataque com o atributo e a proficiência aplicáveis.',
        },
      ],
    },
    {
      key: 'defesa',
      section: 'combate',
      title: 'Defesa e Classe de Armadura',
      summary: 'Calcule quanto precisam tirar para acertar você, com ou sem escudo.',
      tags: 'CA armadura escudo proteger esquiva couro malha destreza acertar',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '10 + modificador', label: 'base sem armadura, usando Destreza' },
            { value: '+2', label: 'escudo comum em uso' },
          ],
        },
        {
          type: 'texto',
          text: 'A Classe de Armadura (CA) é o número que um ataque precisa alcançar para acertar você. Você normalmente não joga um dado para se defender.',
        },
        {
          type: 'passos',
          title: 'Calcule sua CA',
          items: [
            'Ache o modificador de Destreza na ficha. Por exemplo, Destreza 16 dá +3.',
            'Escolha uma base da tabela conforme a armadura que está usando. Some apenas a parte da Destreza permitida.',
            'Some 2 se estiver usando um escudo comum e a forma de calcular sua CA permitir escudo.',
            'Aplique outros bônus válidos, como os de um item mágico ou de cobertura.',
          ],
        },
        {
          type: 'tabela',
          title: 'Como a armadura muda a conta',
          head: ['Equipamento', 'Base da CA', 'Com Destreza +3'],
          rows: [
            ['Sem armadura', '10 + Destreza', '13'],
            ['Couro, leve', '11 + Destreza', '14'],
            ['Camisão de malha, médio', '13 + Destreza, até +2', '15'],
            ['Cota de malha, pesada', '16, sem Destreza', '16'],
          ],
          note: 'Aqui, Destreza significa o modificador. As bases das outras armaduras vêm na descrição de cada peça.',
        },
        {
          type: 'texto',
          text: 'Exemplo: com camisão de malha, Destreza +3 e escudo, sua CA é 13 + 2 + 2 = 17. Um ataque com total 16 erra. Com 17, acerta.',
        },
        {
          type: 'tabela',
          title: 'Se a classe mudar sua CA sem armadura',
          head: ['Classe', 'Conta com os modificadores'],
          rows: [
            ['Bárbaro', '10 + Destreza + Constituição. Pode usar escudo.'],
            ['Monge', '10 + Destreza + Sabedoria. Sem escudo.'],
            ['Feiticeiro com Resiliência Dracônica', '10 + Destreza + Carisma.'],
          ],
          note: 'O Codexveil usa a melhor base disponível enquanto você estiver sem armadura. Não some duas bases.',
        },
        {
          type: 'texto',
          text: 'Exemplo: com Resiliência Dracônica, Destreza +2 e Carisma +4, sua CA é 10 + 2 + 4 = 16.',
        },
        {
          type: 'dica',
          text: 'No Livro do Jogador de 2014: a Resiliência Dracônica dá CA 13 + modificador de Destreza sem armadura.',
        },
        {
          type: 'lista',
          title: 'E se eu usar a ação Esquivar?',
          items: [
            'Até o início da sua próxima vez, quem você consegue ver ataca você com desvantagem. Você tem vantagem nas resistências de Destreza.',
            'O benefício acaba se você ficar incapacitado ou se seu deslocamento cair a zero.',
          ],
        },
        {
          type: 'dica',
          text: 'O Codexveil calcula a CA a partir dos equipamentos reconhecidos e equipados, da Destreza e das características de classe que se aplicam.',
        },
      ],
    },
    {
      key: 'posicao',
      section: 'combate',
      title: 'Cobertura, distância e movimento',
      summary: 'O que muda atrás de uma mureta, perto de um inimigo ou fora da vista.',
      tags: 'flanquear flanco alcance longe perto oportunidade esconder furtividade terreno difícil correr',
      blocks: [
        {
          type: 'texto',
          text: 'Um obstáculo entre você e a origem do ataque pode proteger você. Use só a melhor cobertura disponível. Os bônus não se acumulam.',
        },
        {
          type: 'tabela',
          title: 'Quanto do corpo está protegido?',
          head: ['Cobertura', 'Exemplo', 'Benefício'],
          rows: [
            ['Metade', 'Mureta ou outra criatura', '+2'],
            ['Três quartos', 'Abertura estreita na parede', '+5'],
            ['Total', 'Parede fechada', 'Não pode ser alvo direto.'],
          ],
          note: 'Some o bônus à Classe de Armadura e às resistências de Destreza. Mesmo com cobertura total, uma magia de área pode alcançar você.',
        },
        {
          type: 'tabela',
          title: 'Alcance e visibilidade',
          head: ['Situação', 'Como resolver'],
          rows: [
            ['Corpo a corpo', 'O alcance comum é 1,5 metro. Algumas armas alcançam mais.'],
            ['Arma com duas distâncias', 'Até a primeira, ataque normalmente.'],
            ['Entre as duas distâncias', 'Ataque com desvantagem.'],
            ['Além da segunda', 'Não dá para atacar com essa arma.'],
            ['Você não vê o alvo', 'Ataque com desvantagem. Erre se mirar no lugar errado.'],
            ['O alvo não vê você', 'Você ataca com vantagem.'],
          ],
        },
        {
          type: 'texto',
          text: 'Ataque à distância de perto: você tem desvantagem se houver um inimigo a até 1,5 metro que consiga ver você e não esteja incapacitado. Vale até para um ataque de magia contra outra pessoa.',
        },
        {
          type: 'lista',
          title: 'Esconder e ajudar',
          items: [
            'Para se esconder, fique fora da vista dos inimigos e com cobertura. Use a ação Esconder e faça um teste de Destreza (Furtividade) com CD 15.',
            'Se passar, marque a condição Invisível. Guarde o total da Furtividade. Ele é a CD para alguém encontrar você com Sabedoria (Percepção).',
            'No Livro do Jogador de 2014: compare a Furtividade com a Percepção passiva ou o teste de quem procura, sem CD 15 inicial.',
            'Para ajudar um aliado a atacar, use sua ação e distraia um inimigo a até 1,5 metro de você. O primeiro ataque do aliado contra ele tem vantagem se ocorrer antes da sua próxima vez.',
            'Flanquear: ficar em lados opostos do inimigo não dá vantagem automática pelas regras básicas deste guia. A ação Ajudar é uma forma de conseguir vantagem.',
          ],
        },
        {
          type: 'tabela',
          title: 'Quanto movimento gastar?',
          head: ['Manobra', 'Custo ou efeito'],
          rows: [
            ['Terreno difícil', 'Cada 1,5 metro custa 3 metros.'],
            ['Jogar-se no chão', 'Sem custo de movimento.'],
            ['Levantar', 'Metade do deslocamento. Com zero, não dá.'],
            ['Disparada com 9 metros', 'Pode se mover até 18 metros nessa vez.'],
            ['Desengajar', 'Gaste a ação para sair sem provocar ataques de oportunidade.'],
          ],
          note: 'Teletransporte e movimentos impostos sem usar sua ação, reação ou movimento também não provocam ataque de oportunidade.',
        },
      ],
    },
    {
      key: 'manobras',
      section: 'combate',
      title: 'Agarrar, empurrar e lutar com duas armas',
      summary: 'Como imobilizar alguém, derrubar um inimigo ou atacar com a outra mão.',
      tags: 'agarrão escapar soltar encontrão derrubar arrastar atletismo acrobacia mão secundária leve ataque desarmado CD de fuga corte rápido',
      blocks: [
        {
          type: 'passos',
          title: 'Agarrar ou empurrar',
          items: [
            'Faça um ataque desarmado e escolha agarrar ou empurrar em vez de causar dano.',
            'Escolha uma criatura ao seu alcance, no máximo uma categoria de tamanho maior que você. Para agarrar, tenha uma mão livre.',
            'Calcule a CD com 8 + seu modificador de Força + seu bônus de proficiência. Com Força +3 e proficiência +2, a CD é 13.',
            'O alvo escolhe fazer uma resistência de Força ou Destreza. Se alcançar a CD, evita a manobra. Se falhar, aplique o efeito escolhido.',
          ],
        },
        {
          type: 'tabela',
          title: 'Se o alvo falhar na resistência',
          head: ['Manobra', 'Resultado'],
          rows: [
            ['Agarrar', 'O alvo fica Agarrado e seu deslocamento cai a zero.'],
            ['Empurrar', 'Afaste o alvo 1,5 metro de você.'],
            ['Derrubar', 'O alvo fica caído no chão.'],
          ],
          note: 'No Livro do Jogador de 2014: faça uma disputa de Atletismo contra o Atletismo ou a Acrobacia do alvo.',
        },
        {
          type: 'lista',
          title: 'Durante um agarrão',
          items: [
            'Agarrado, você tem deslocamento zero e desvantagem nos ataques contra qualquer alvo que não seja quem está segurando você.',
            'Para escapar, gaste uma ação e faça um teste de Força (Atletismo) ou Destreza (Acrobacia) contra a CD de fuga. Para um agarrão desarmado comum, use a CD da manobra.',
            'Quem agarrou pode soltar sem gastar ação. Arrastar ou carregar o alvo custa o dobro do movimento, salvo se ele for Miúdo ou pelo menos duas categorias menor.',
            'O agarrão também termina se quem segura ficar incapacitado ou se os dois ficarem além do alcance.',
            'No Livro do Jogador de 2014: não há desvantagem para atacar outros alvos. Para escapar, dispute contra o Atletismo de quem segura.',
          ],
        },
        {
          type: 'passos',
          title: 'Atacar com duas armas leves',
          items: [
            'Na ação Atacar, faça um ataque com uma arma que tenha a propriedade Leve.',
            'Depois, no mesmo turno, use uma ação bônus para atacar com outra arma Leve.',
            'No dano do ataque extra, deixe de fora o modificador do atributo, a menos que ele seja negativo ou uma habilidade permita somá-lo.',
            'Se puder usar a maestria Corte Rápido, faça esse ataque extra dentro da ação Atacar, uma vez por turno. Sua ação bônus fica livre.',
            'No Livro do Jogador de 2014: use duas armas leves de corpo a corpo, uma em cada mão. O ataque extra gasta a ação bônus.',
          ],
        },
        {
          type: 'texto',
          text: 'Se a arma tiver a propriedade Arremesso, você pode arremessá-la em vez de golpear de perto.',
        },
      ],
    },
    {
      key: 'condicoes',
      section: 'combate',
      title: 'Condições durante o combate',
      summary: 'O que você ainda consegue fazer quando está caído, envenenado ou incapacitado.',
      tags: 'cego surdo enfeitiçado medo amedrontado agarrado contido impedido invisível paralisado inconsciente atordoado',
      blocks: [
        {
          type: 'texto',
          text: 'Uma condição muda o que você consegue fazer. Se a mesma condição vier de duas fontes, acompanhe as durações separadamente. Em geral, os efeitos não se somam. A Exaustão é uma exceção e acumula níveis.',
        },
        {
          type: 'tabela',
          title: 'Movimento e ataques',
          head: ['Condição', 'O que muda'],
          rows: [
            [
              'Agarrado',
              'Deslocamento zero. Desvantagem para atacar quem não está agarrando você.',
            ],
            ['Caído', 'Só rasteja até levantar. Ataca com desvantagem.'],
            [
              'Impedido ou contido',
              'Deslocamento zero. Desvantagem nos ataques e resistências de Destreza.',
            ],
            ['Envenenado', 'Desvantagem nos ataques e nas jogadas de atributo.'],
            ['Cego', 'Falha no que exige visão. Ataca com desvantagem.'],
            ['Surdo', 'Não ouve e falha no que exige audição.'],
          ],
          note: 'Ataques contra quem está cego ou impedido têm vantagem. Contra quem está caído, têm vantagem a até 1,5 metro e desvantagem de mais longe.',
        },
        {
          type: 'dica',
          text: 'No Livro do Jogador de 2014: Agarrado reduz o deslocamento a zero, sem dar desvantagem nos ataques contra outros alvos.',
        },
        {
          type: 'tabela',
          title: 'Medo, encanto e invisibilidade',
          head: ['Condição', 'O que muda'],
          rows: [
            [
              'Amedrontado',
              'Enquanto vê a fonte do medo, tem desvantagem em ataques e jogadas de atributo.',
            ],
            ['Enfeitiçado', 'Não pode atacar nem usar efeitos nocivos contra quem o enfeitiçou.'],
            [
              'Invisível',
              'Vantagem na iniciativa e nos ataques. Ataques contra você têm desvantagem.',
            ],
          ],
          note: 'O medo também impede que você se aproxime voluntariamente da fonte. Quem enfeitiçou você tem vantagem nas interações sociais com você.',
        },
        {
          type: 'texto',
          text: 'Contra quem consegue ver você, a invisibilidade não muda as jogadas de ataque. Barulho e rastros ainda podem revelar sua posição.',
        },
        {
          type: 'dica',
          text: 'No Livro do Jogador de 2014: a condição Invisível não dá vantagem na iniciativa.',
        },
        {
          type: 'tabela',
          title: 'Quando você perde as ações',
          head: ['Condição', 'O que acontece'],
          rows: [
            [
              'Incapacitado',
              'Sem ações, reação ou fala. Perde a concentração e tem desvantagem na iniciativa.',
            ],
            ['Atordoado', 'Incapacitado. A condição por si só não impede o movimento.'],
            ['Paralisado', 'Incapacitado, não se move nem fala.'],
            ['Inconsciente', 'Incapacitado, cai, solta o que segura e não percebe ao redor.'],
          ],
        },
        {
          type: 'lista',
          title: 'Contra quem está sem reação',
          items: [
            'Atordoado, paralisado ou inconsciente: falha nas resistências de Força e Destreza. Ataques contra a criatura têm vantagem.',
            'Paralisado ou inconsciente: se o atacante estiver a até 1,5 metro, todo acerto é crítico.',
            'Incapacitado impede a ação, a ação bônus e a reação. O deslocamento só cai a zero se outro efeito determinar isso.',
            'No Livro do Jogador de 2014: Incapacitado não impede a fala nem afeta a iniciativa. Atordoado impede o movimento e dificulta a fala.',
          ],
        },
      ],
    },
    {
      key: 'morte',
      section: 'combate',
      title: 'Cheguei a zero de vida. E agora?',
      summary: 'Quando rolar contra a morte, como marcar os resultados e como salvar um aliado.',
      tags: 'morrer morte morrendo ferimento cair desmaiar estabilizar cura medicina socorros PV dano maciço',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '10 ou mais', label: 'sucesso na rolagem contra a morte' },
            { value: '3 sucessos', label: 'você se estabiliza' },
            { value: '3 falhas', label: 'você morre' },
          ],
        },
        {
          type: 'passos',
          title: 'Quando o dano zera seus pontos de vida (PV)',
          items: [
            'Calcule quanto dano sobrou depois de chegar a zero. Se a sobra alcançar seu máximo de PV, você morre imediatamente.',
            'Caso contrário, você cai inconsciente. Se recuperar pelo menos 1 PV, acorda.',
            'Se começar sua vez com zero PV e sem estar estável, faça um teste de resistência contra a morte. Role um dado de 20 faces, sem somar atributo.',
            'Marque os sucessos e as falhas separadamente. Não precisam ser seguidos. Apague as duas contagens quando se estabilizar ou recuperar PV.',
          ],
        },
        {
          type: 'tabela',
          title: 'O que saiu no dado?',
          head: ['Resultado', 'O que marcar'],
          rows: [
            ['1', 'Duas falhas.'],
            ['2 a 9', 'Uma falha.'],
            ['10 a 19', 'Um sucesso.'],
            ['20', 'Recupere 1 PV e acorde.'],
          ],
        },
        {
          type: 'texto',
          text: 'Exemplo de morte imediata: seu máximo é 12 PV e você ainda tem 6. Um golpe de 18 tira os 6 e sobram 12. Como a sobra alcançou seu máximo, você morre sem rolar.',
        },
        {
          type: 'lista',
          title: 'Se sofrer dano enquanto estiver com zero PV',
          items: [
            'Marque uma falha contra a morte. Se o dano vier de um acerto crítico, marque duas.',
            'Se o dano alcançar seu máximo de PV, você morre imediatamente.',
            'Se estava estável, perde a estabilidade e volta a fazer as rolagens contra a morte.',
          ],
        },
        {
          type: 'tabela',
          title: 'Como socorrer um aliado',
          head: ['O que fazer', 'Resultado'],
          rows: [
            ['Recuperar pelo menos 1 PV', 'Ele acorda e apaga as duas contagens.'],
            ['Usar Ajudar com Sabedoria (Medicina)', 'Se passar, ele fica estável.'],
            ['Gastar uma ação e um uso do kit de primeiros socorros', 'Estabiliza sem rolar.'],
          ],
          note: 'O kit tem 10 usos. Estar estável interrompe as rolagens, mas a pessoa continua inconsciente com zero PV.',
        },
        {
          type: 'texto',
          text: 'Sem receber cura nem sofrer mais dano, uma pessoa estável recupera 1 PV depois de 1d4 horas. Role um dado de quatro faces para saber quantas horas.',
        },
        {
          type: 'texto',
          text: 'Quer nocautear sem matar? Se um ataque corpo a corpo fosse reduzir o alvo a zero PV, você pode deixá-lo com 1 PV e inconsciente. Ele começa um descanso curto e acorda ao terminá-lo ou antes, se receber cura ou primeiros socorros bem-sucedidos.',
        },
        {
          type: 'dica',
          text: 'No Livro do Jogador de 2014: o alvo nocauteado fica inconsciente e estável com zero PV.',
        },
      ],
    },
    {
      key: 'recursos',
      section: 'recursos',
      title: 'Pontos de vida, cura e inspiração',
      summary: 'Como descontar dano, usar vida temporária e gastar inspiração.',
      tags: 'PV machucado ferimento curar recuperar temporários reserva dano vantagem interpretação',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '0 até o máximo', label: 'limites dos pontos de vida (PV) atuais' },
            { value: '1 inspiração', label: 'máximo que você pode guardar' },
          ],
        },
        {
          type: 'lista',
          title: 'Vida e cura',
          items: [
            'Dano: diminua seus PV atuais. Enquanto tiver pelo menos 1 PV, perder vida por si só não reduz suas capacidades.',
            'Cura: some o valor recuperado até seu máximo. Se tiver 14 de 20 PV e receber 8 de cura, termine com 20.',
            'Com zero PV, você pode cair inconsciente e precisar fazer rolagens contra a morte. Uma criatura morta precisa voltar à vida antes de receber cura.',
          ],
        },
        {
          type: 'passos',
          title: 'Se tiver PV temporários',
          items: [
            'Anote-os separados dos PV normais. Essa proteção pode deixar o total acima do seu máximo normal.',
            'Desconte o dano primeiro dos temporários. Só o que sobrar afeta seus PV normais.',
            'Se ganhar outra reserva, escolha qual manter. Não some as duas.',
            'Cura não repõe os temporários. Eles duram até acabar, até o fim do descanso longo ou pelo tempo indicado no efeito.',
          ],
        },
        {
          type: 'texto',
          text: 'Exemplo: você tem 5 PV temporários e sofre 7 de dano. Perde os 5 temporários e tira 2 dos PV normais. Ganhar temporários com zero PV não acorda nem estabiliza você.',
        },
        {
          type: 'lista',
          title: 'Inspiração Heroica',
          items: [
            'Marque a inspiração na ficha quando a receber. Você só pode guardar uma. Humanos ganham uma ao terminar um descanso longo.',
            'Logo depois de rolar um dado, gaste a inspiração para rolar esse dado de novo. Use o novo resultado, mesmo que seja menor.',
            'Exemplo: você tirou 1 em um dado de dano de oito faces. Pode gastar a inspiração para repetir esse dado.',
            'Se ganhar outra inspiração enquanto já tem uma, pode dar a nova a outro personagem do grupo que esteja sem inspiração.',
            'No Livro do Jogador de 2014: gaste a inspiração para ter vantagem em um ataque, teste de atributo ou resistência.',
          ],
        },
      ],
    },
    {
      key: 'descanso',
      section: 'recursos',
      title: 'Descanso curto, longo e exaustão',
      summary: 'Quanto tempo parar, quais dados gastar e o que volta depois de dormir.',
      tags: 'descansar recuperar dormir pausa dados de vida Constituição cansaço fadiga horas comida água',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: 'Pelo menos 1 hora', label: 'descanso curto' },
            { value: 'Pelo menos 8 horas', label: 'descanso longo' },
            {
              value: '16 horas',
              label: 'espera após terminar um descanso longo para iniciar outro',
            },
          ],
        },
        {
          type: 'passos',
          title: 'Descanso curto',
          items: [
            'Pare para comer, beber, ler ou cuidar dos ferimentos. Evite atividades pesadas por pelo menos uma hora.',
            'No fim, escolha se quer gastar um Dado de Vida disponível. Você tem um por nível de personagem, do tipo indicado pela classe.',
            'Role o dado e some o modificador de Constituição. Recupere esse total em pontos de vida (PV), com mínimo de zero e sem passar do seu máximo.',
            'Marque o dado gasto. Depois de cada rolagem, decida se quer gastar mais um.',
          ],
        },
        {
          type: 'texto',
          text: 'Exemplo: você gasta um Dado de Vida de oito faces e tira 5. Com Constituição +2, recupera até 7 PV. Se faltavam só 4, recupera 4.',
        },
        {
          type: 'lista',
          title: 'Descanso longo',
          items: [
            'Comece com pelo menos 1 PV. Reserve oito horas ou mais, com pelo menos seis horas de sono e até duas de atividades leves, como vigiar.',
            'Rolar iniciativa, sofrer dano, conjurar uma magia que não seja truque ou fazer uma hora de esforço interrompe o descanso. Se retomar logo depois, acrescente uma hora por interrupção.',
            'No fim, recupere todos os PV perdidos, todos os Dados de Vida gastos e os espaços de magia gastos.',
            'Exemplo: se você tem oito Dados de Vida e gastou seis, volta a ter os oito disponíveis.',
            'Recupere também os usos de habilidades que voltam com esse descanso. Cada habilidade indica se volta no curto, no longo ou em ambos.',
            'No Livro do Jogador de 2014: o descanso longo recupera até metade do total de Dados de Vida, com mínimo de um. O benefício vale uma vez a cada 24 horas.',
          ],
        },
        {
          type: 'tabela',
          title: 'Exaustão na ficha',
          head: ['Nível', 'Penalidade no d20', 'Redução do deslocamento'],
          rows: [
            ['1', '−2', '1,5 m'],
            ['2', '−4', '3 m'],
            ['3', '−6', '4,5 m'],
            ['4', '−8', '6 m'],
            ['5', '−10', '7,5 m'],
            ['6', 'Morte', 'Morte'],
          ],
          note: 'Use a linha do nível atual. A penalidade vale para ataques, testes de atributo e resistências. O deslocamento não fica abaixo de zero.',
        },
        {
          type: 'lista',
          title: 'Como aplicar e aliviar a Exaustão',
          items: [
            'Cada nível reduz as jogadas de d20 em 2 e o deslocamento em 1,5 metro. O Codexveil aplica essas reduções na ficha.',
            'Exemplo: com Exaustão 2, um total de 15 vira 11. Se você normalmente anda 9 metros, agora anda 6.',
            'Terminar um descanso longo remove um nível. Ao chegar a zero, a condição acaba. No nível 6, você morre.',
            'No Livro do Jogador de 2014: os níveis acumulam desvantagens e reduções de deslocamento e PV. Para aliviar um nível, descanse, coma e beba.',
          ],
        },
      ],
    },
    {
      key: 'conjuracao',
      section: 'especial',
      title: 'Conjuração, espaços de magia e rituais',
      summary: 'O que você precisa ter, quanto gastar e quando pode conjurar sem gastar espaço.',
      tags: 'conjurar feitiço círculo nível truque preparar componentes verbal somático material foco grimório',
      blocks: [
        {
          type: 'numeros',
          items: [
            { value: '1 espaço', label: 'para uma magia comum de 1º círculo ou maior' },
            { value: '0 espaços', label: 'para um truque ou ritual' },
            { value: '+10 minutos', label: 'tempo extra para conjurar como ritual' },
          ],
        },
        {
          type: 'passos',
          title: 'Antes de conjurar',
          items: [
            'Escolha uma magia que você conheça ou tenha preparado, conforme sua classe. O círculo é o nível da magia, separado do seu nível de personagem.',
            'Confira o tempo de conjuração, o alcance, o alvo e os componentes necessários.',
            'Se a magia gastar espaço, escolha um disponível do mesmo círculo ou de um círculo maior. Marque um espaço gasto.',
            'Resolva o efeito. Algumas magias pedem uma jogada de ataque sua, outras pedem uma resistência do alvo.',
            'Se a duração exigir concentração, acompanhe até quando a magia fica ativa.',
          ],
        },
        {
          type: 'tabela',
          title: 'O que cada componente exige?',
          head: ['Componente', 'O que você precisa fazer'],
          rows: [
            ['Verbal (V)', 'Pronunciar os sons da magia. O silêncio impede.'],
            ['Somático (S)', 'Fazer gestos com pelo menos uma mão livre.'],
            ['Material (M)', 'Ter os objetos pedidos ou um substituto permitido.'],
          ],
          note: 'A mão que usa o material também pode fazer os gestos da magia. Sem algum componente exigido, você não consegue conjurar.',
        },
        {
          type: 'lista',
          title: 'Materiais e armadura',
          items: [
            'Uma bolsa de componentes ou um foco permitido pela classe pode substituir materiais comuns.',
            'Se houver um custo indicado, tenha o material específico. Se a magia consumir o material, forneça outro a cada uso.',
            'Para conjurar usando armadura, você precisa ter proficiência com ela.',
          ],
        },
        {
          type: 'tabela',
          title: 'Quando gastar um espaço?',
          head: ['Situação', 'Como funciona'],
          rows: [
            ['Magia de 1º círculo', 'Gaste um espaço de 1º círculo ou maior.'],
            ['Magia de 3º círculo', 'Um espaço de 1º ou 2º não serve.'],
            [
              'Espaço de círculo maior',
              'A magia assume esse círculo. Só ganha os efeitos indicados.',
            ],
            ['Truque', 'É de círculo zero. Use sem limite de espaços e sem preparar.'],
            ['Ritual', 'Leva 10 minutos a mais, sem espaço e sem aumentar o círculo.'],
          ],
        },
        {
          type: 'lista',
          title: 'Quem pode fazer um ritual?',
          items: [
            'Se a magia estiver preparada e tiver a marca Ritual, você pode conjurá-la como ritual.',
            'O mago também pode usar como ritual uma magia com essa marca que esteja no grimório, mesmo sem prepará-la.',
            'No Livro do Jogador de 2014: você precisa de uma característica que permita conjurar rituais.',
          ],
        },
        {
          type: 'lista',
          title: 'Quando os espaços voltam?',
          items: [
            'O descanso longo recupera todos os espaços gastos.',
            'Os espaços da Magia de Pacto do bruxo voltam no descanso curto ou longo.',
          ],
        },
        {
          type: 'texto',
          text: 'Em cada turno, você só pode gastar um espaço de magia para conjurar. Se já gastou um com a ação bônus, ainda pode usar a ação para um truque ou outra magia que não gaste espaço.',
        },
        {
          type: 'dica',
          text: 'No Livro do Jogador de 2014: após conjurar com ação bônus, a única outra magia permitida no turno é um truque de uma ação.',
        },
      ],
    },
    {
      key: 'magia',
      section: 'especial',
      title: 'Ataque de magia, dificuldade e concentração',
      summary: 'Quem joga o dado, como calcular os bônus e quando uma magia é interrompida.',
      tags: 'CD conjurador resistência salvaguarda manter perder dano Constituição duração interromper',
      blocks: [
        {
          type: 'texto',
          text: 'A descrição da magia diz quem joga. Se pedir ataque, você tenta acertar. Se pedir resistência, o alvo tenta alcançar sua Classe de Dificuldade (CD).',
        },
        {
          type: 'tabela',
          title: 'Qual atributo de conjuração usar?',
          head: ['Classe da magia', 'Atributo'],
          rows: [
            ['Mago', 'Inteligência'],
            ['Clérigo, druida e patrulheiro', 'Sabedoria'],
            ['Bardo, bruxo, feiticeiro e paladino', 'Carisma'],
          ],
        },
        {
          type: 'numeros',
          title: 'Some o modificador do atributo de conjuração à proficiência',
          items: [
            { value: '1d20 + essa soma', label: 'ataque com um dado de 20 faces' },
            { value: '8 + essa soma', label: 'CD para resistir à magia' },
          ],
        },
        {
          type: 'passos',
          title: 'Exemplo com uma maga',
          items: [
            'Inteligência 16 dá modificador +3. Com proficiência +2, a soma é +5.',
            'Se a magia pedir ataque, role 1d20 + 5. Se o total alcançar a Classe de Armadura do alvo, acertou.',
            'Se pedir resistência, a CD é 8 + 5 = 13. O alvo joga com o atributo indicado pela magia e precisa chegar a 13.',
            'Aplique o que a magia diz para sucesso ou falha. Uma resistência bem-sucedida pode evitar tudo ou só reduzir o efeito.',
          ],
        },
        {
          type: 'texto',
          text: 'Se houver bônus especiais, aplique-os à conta correspondente. Para o dano, role os dados indicados pela magia e só some o modificador se ela permitir.',
        },
        {
          type: 'dica',
          text: 'Quando o atributo de conjuração está definido na ficha, o Codexveil calcula o bônus de ataque de magia e a CD, incluindo os ajustes cadastrados.',
        },
        {
          type: 'lista',
          title: 'Manter a concentração',
          items: [
            'Procure a indicação de concentração na duração da magia. Você só mantém uma magia dessas por vez.',
            'Conjurar outra que exige concentração encerra a anterior. Você também pode encerrar a concentração quando quiser, sem gastar ação.',
            'Ficar incapacitado ou morrer interrompe a concentração. A magia termina quando a concentração acaba.',
          ],
        },
        {
          type: 'passos',
          title: 'Sofreu dano enquanto se concentrava?',
          items: [
            'Divida o dano recebido por 2 e arredonde para baixo. Use esse resultado como CD, com mínimo de 10 e máximo de 30.',
            'Faça um teste de resistência de Constituição. Some o modificador de Constituição e a proficiência se tiver nessa resistência.',
            'Se alcançar a CD, mantenha a magia. Se falhar, ela termina.',
            'Se o dano veio de várias fontes, faça uma resistência para cada uma.',
          ],
        },
        {
          type: 'tabela',
          title: 'Dificuldade para manter a magia',
          head: ['Dano recebido', 'Metade para baixo', 'CD'],
          rows: [
            ['8', '4', '10'],
            ['20', '10', '10'],
            ['25', '12', '12'],
            ['36', '18', '18'],
            ['70', '35', '30'],
          ],
          note: 'No Livro do Jogador de 2014: a CD dessa resistência não tem limite máximo de 30.',
        },
        {
          type: 'lista',
          title: 'Duas situações que exigem concentração',
          items: [
            'Conjuração demorada: se levar minutos ou horas, use sua ação a cada vez e mantenha a concentração. Se perder, a magia falha sem gastar o espaço. Para tentar de novo, recomece.',
            'Preparar uma magia: escolha uma que leve uma ação, conjure agora e mantenha a concentração até liberá-la com a reação. Se perder a concentração antes, ela se desfaz sem efeito.',
          ],
        },
      ],
    },
  ],
};
