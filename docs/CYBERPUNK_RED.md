# Cyberpunk RED — implantação no Codexveil

Sétimo sistema do Codexveil (`cyberpunk-red`, 2026-12-17). O livro é protegido por direitos autorais:
**nenhum texto, tabela ou arte dele está no repositório**. O código guarda só a lógica do jogo (fórmulas,
limites, nomes curtos de atributos, perícias e papéis) e o extrator. Preços, armas, armaduras, cyberware,
programas, lesões, modelos de STATs, lifepath e texto corrido vêm do pacote que cada pessoa gera do
próprio exemplar e importa em **Meus livros**. Sem o livro, a criação mostra o aviso padrão e não abre.

## Onde está

| Parte                        | Caminho                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| STATs, perícias, papéis      | `packages/rpg-systems/src/cyberpunk-red/data.ts`                                                   |
| Ficha (zod)                  | `packages/rpg-systems/src/cyberpunk-red/sheet.ts`                                                  |
| Regras e cálculos            | `packages/rpg-systems/src/cyberpunk-red/rules.ts`                                                  |
| Criação, catálogo e preços   | `packages/rpg-systems/src/cyberpunk-red/creation.ts`                                               |
| Jogo (testes, ataque, loja)  | `packages/rpg-systems/src/cyberpunk-red/play.ts`                                                   |
| Formato e leitor do livro    | `packages/rpg-systems/src/cyberpunk-red/books/pack.ts`                                             |
| Registro, licença e campanha | `packages/rpg-systems/src/cyberpunk-red/system.ts`                                                 |
| Extrator do PDF              | `scripts/books/cyberpunk_red.py`                                                                   |
| Criação no site              | `apps/web/src/components/characters/cyberpunk-red-wizard/`, `actions-cyberpunk-red.ts`             |
| Ficha no site                | `apps/web/src/components/sheets/cyberpunk-red/`                                                    |
| Criação e ficha no app       | `apps/mobile/src/components/cyberpunk-red/`                                                        |
| Inimigos e leitor do livro   | `apps/web/src/components/library/cyberpunk-enemy.tsx`, `components/books/cyberpunk-entry-view.tsx` |
| Tema neon                    | `.cp-theme` e `.cp-grid` em `globals.css`; `neonCitySceneSvg` em `packages/ui/src/scene.ts`        |
| Migração                     | `supabase/migrations/20261217100000_cyberpunk_red.sql`                                             |

O cenário do tema (skyline, chuva e letreiros) é desenho próprio em SVG. Nada vem do livro, do
videogame nem do anime.

## Livro privado (fora do Git)

```sh
<venv>/python -X utf8 -I scripts/books/cyberpunk_red.py "<Cyberpunk-red.pdf>" <saida>/cyberpunk-red.book.json
```

Pacote `codexveil.cyberpunk-red.book`. Resultado em 2026-12-17: 945 entradas, nenhuma recusada pelo
leitor — 266 equipamentos, 96 peças de cyberware, 27 programas, 22 lesões críticas, 10 papéis, 69 tabelas de
lifepath, 2 tabelas de regra, 407 seções e 46 entradas do capítulo do mestre. O PDF é uma tradução de fãs
com trechos em inglês; os nomes ficam como estão no arquivo.

Jogadores leem papéis, equipamento, cyberware, programas, lesões, lifepath, tabelas e seções. As entradas
`cp_gm` ficam com o dono do livro e os mestres (regra no banco, com teste de RLS). O livro entra na
atualização automática como os outros: leitor versionado, errata e original privado.

## Regras implementadas

- **Criação** pelos três métodos do livro: Rato de Rua (modelo inteiro), Edgerunner (um d10 por STAT e 86
  pontos de perícia) e Pacote Completo (62 pontos de STAT, 86 de perícia, 2.550eb e 800eb de moda). Inclui
  idioma da origem, pontos da habilidade de papel, pacote do papel com as escolhas, compras, perda média
  de Humanidade, bases de cyberware e lifepath. O mestre limita os métodos e os pontos de STAT nas regras da
  campanha.
- **Testes:** STAT + perícia + 1d10 contra a DV; empate falha. 10 natural soma outro d10 e 1 natural
  subtrai. O efeito de crítico ou falha na tela segue esse d10. Dados de dano, Iniciativa, Teste de Morte e o
  segundo d10 do crítico não disparam. Sorte, modificador, ferimento, lesões, armadura, cyberware e Humanidade entram sozinhos.
- **Combate:** DV por arma e alcance (do livro), mirado, automático, supressivo, corpo a corpo, munição,
  recarga e qualidade da arma.
- **Dano:** SP por local, armadura que só se desgasta quando o dano passa, cabeça em dobro, metade da SP no
  corpo a corpo, antiblindagem, escudo, lesão crítica (+5 direto), estados de ferimento, Teste de Morte,
  estabilização e cura por dia.
- **Humanidade:** perda rolada na instalação em jogo, máximo reduzido por peça, EMP pela dezena, terapia
  padrão (2d6) e extrema (4d6) e aviso de cyberpsicose.
- **NET:** ações por posto, testes de Interface, programas, REZ e slots do cyberdeck.
- **Evolução:** Pontos de Melhoria em perícias, papéis e um papel novo.
- **Campanha:** dado padrão 1d10, convite que leva à criação, inimigos com bloco próprio, tema e efeitos de
  jogador no app.

## Para iniciantes (2026-12-19)

Ninguém precisa conhecer o jogo nem o anime para criar o personagem. Os textos de ajuda são escritos com
palavras próprias (nada copiado do livro) e moram num lugar só, `packages/rpg-systems/src/cyberpunk-red/help.ts`;
o site e o app leem dali e dizem a mesma coisa:

- **Glossário:** edgerunner, Night City, STAT, papel, posto, 1d10, teste, cyberware, eurodólar (eb), PM,
  DV, SP, cabeça, Iniciativa, Ação, rodada, falha crítica, Sorte, Teste de Morte, ferimentos, Evasão,
  lesão crítica, antiblindagem, CDT, Humanidade, cyberpsicose, EMP, terapia, Lifepath, descanso.
- **Métodos:** para quem serve cada um, liberdade e dinheiro; o Edgerunner vem marcado como recomendado
  e já escolhido.
- **Papéis:** uma frase do que fazem, tradução do nome e o que a habilidade faz; anotações guiadas para
  os papéis sem pontos (equipe, contatos, veículo, fontes, fãs, parceiro).
- **STATs:** nome inteiro, o que fazem e a escala; sugestão por papel (somando 62) e o que os valores geram
  (PV, gravemente ferido, Teste de Morte, Movimento, Sorte), com a conta. A sugestão é da casa.
- **Perícias:** uma linha de cada uma, o total rolado, origens e idiomas para tocar, os 4 níveis de
  idioma e a perícia de Sua Casa explicados, cadeado nas básicas.
- **Habilidade do Solo:** a tela mostra níveis, e cada nível custa o que o livro diz (Deflexão 2 por
  nível, Falha crítica 4, Iniciativa 1, Precisão 3, Ponto fraco 1, Ameaça 1). A validação usa a mesma
  conta (`abilityBudget`) e há contador de pontos. Antes, o passo contava pontos e mostrava níveis, e
  Deflexão 1 + Reação 1 + Ponto fraco 1 travava em "falta distribuir".
- **Equipamento:** eurodólares e de onde vem o dinheiro, notação de dano, munição (as armas vêm
  descarregadas), perícia de cada arma, lista do essencial, itens caros demais travados e avisos de
  cabeça sem armadura, sem munição e dinheiro ou verba de moda sobrando.
- **Lifepath:** grupos, sorteio por campo, aviso antes de sortear e o texto inteiro da escolha; a
  origem cultural e a perícia de idioma andam juntas.
- **Revisão:** resumo das escolhas e os números com a conta.
- **Ficha:** posto, nomes dos STATs, termos do combate, conta do ataque e da Iniciativa, o motivo de
  cada botão travado, terapia com custo e tempo do livro (padrão 500eb, extrema 1.000eb, uma semana) e
  a história editável campo a campo.
- **Correções de texto do livro** (só no pacote gerado; o PDF não muda): "Cybeolho", "Guangue", "Que
  Tpos", nomes de idiomas em inglês e uma descrição trocada de bolsa. Ficam em `BOOK_TEXT_FIXES`
  (`books/pack.ts`) e em `scripts/books/cyberpunk_red.py`.

## Cromo no corpo e Humanidade oculta (2026-12-19)

- A aba Chrome mostra uma silhueta original do Codexveil (traço neon, formas simples). Cada região
  (neural, olhos, ouvidos, interno, pele, braços, pernas, moda, borgware) acende com quantas peças tem;
  tocar mostra o que está ali, o que faz e o estado (`chromeRegion`, `chromeState`). Opções seguem o
  membro onde estão instaladas.
- **O jogador não vê números de Humanidade.** Nem na ficha, nem no cromo, na loja, na terapia, nas
  pendências ou nos avisos. Em vez disso, frases por faixa (`CP_HUMANITY_BANDS`, `humanitySign`);
  abaixo de zero é cyberpsicose, que segue valendo como regra.
- Na criação, o aviso antes de instalar o primeiro implante é narrativo, sem custo nem total.
- As rolagens de Humanidade do jogador (compra de cromo e terapia) são locais, sem ir para o mural;
  as do mestre são secretas.
- **O mestre da campanha vê tudo:** Humanidade atual e máxima, a conta do máximo, o custo de cada peça
  e os botões Perder e Recuperar. A visão do mestre vem do papel na campanha (`isGm`); numa ficha
  pessoal, fora de campanha, ninguém vê os números.
- Limites conhecidos: o EMP continua visível (é um STAT usado em testes, e cai de 1 em 1 a cada 10
  pontos de Humanidade); quem ler o JSON da própria ficha pela API vê o número; e o leitor do livro em
  Meus livros mostra o custo de cada implante, porque é o texto do livro.

## Refino de 2026-12-20

### Faixas de Humanidade recalibradas

Antes, a frase mudava pela razão Humanidade atual ÷ (EMP × 10), com cortes em 0,9, 0,75, 0,55, 0,35
e 0,15. Um personagem recém-criado com um pacote de cromo de papel (perde até 16) já saía da primeira
faixa e "sentia o metal frio" sem ter feito nada. Agora:

- **Folga de 20 pontos** (`CP_HUMANITY_GRACE`): até 20 de perda o personagem "se sente ele mesmo".
  Cobre o pacote mais pesado da criação (16) e um pouco mais. Personagem novo não mostra sintoma.
- Depois da folga, as faixas seguem a fração do caminho até a cyberpsicose: (perda − 20) ÷
  (EMP × 10 − 20), com cortes em 0, 0,5, 0,7, 0,85 e 0,95 (`humanityStrain`, `humanityBand`).
- A terapia devolve Humanidade e pode trazer o personagem de volta à frase neutra.
- O jogador continua sem número; o mestre vê tudo.

Perda mínima de Humanidade para entrar em cada sinal (1 = metal frio, 2 = rostos distantes, 3 =
tremor, 4 = reflexo estranho, 5 = por um fio), calculada com `humanityBandLosses`:

| EMP | Antes (1/2/3/4/5) | Agora (1/2/3/4/5) |
| --- | ----------------- | ----------------- |
| 5   | 6/13/23/33/43     | 21/35/41/46/49    |
| 6   | 7/16/28/40/52     | 21/40/48/54/58    |
| 7   | 8/18/32/46/60     | 21/45/55/63/68    |
| 8   | 9/21/37/53/69     | 21/50/62/71/77    |

**EMP baixa (2026-12-20, mais tarde):** com EMP 2 (20 de Humanidade) a folga de 20 engolia tudo e a
frase só mudava na cyberpsicose. A folga agora é `humanityGrace`: 20, ou metade da Humanidade inicial
se for menos. Da EMP 4 para cima nada muda. EMP 2: 11/15/17/19/20; EMP 3: 16/23/26/28/30 (com teste).

### Peças em par e contagem

Cada peça de um par (dois cyberolhos, dois cyberbraços) é uma entrada separada e tira 2 do máximo,
como o livro manda por implante. A perda de Humanidade é **uma rolagem só** para o par, e o resultado
vale para cada peça (na criação, o valor fixo do livro em cada uma). A aba Cromo conta as duas
("2 peças") e explica a regra ao lado do total.

### Mapa do corpo

- Avatar original (`/cyberpunk/avatar-corpo.webp`, igual no site e em `apps/mobile/assets/cyberpunk/`),
  com rótulos dos dois lados e linhas até cada região (`CP_BODY_SPOTS`, `CP_BODY_LAYOUT`).
- Regiões: neural, olhos, ouvidos, interno, pele, braços, pernas, borgware e "outros" (só aparece
  quando tem peça). Moda (fashionware) vai para a pele. Cada peça vai para a região certa pela chave do
  item ou, na falta, pelo grupo (`chromeRegion`, com testes); blindagem que cobre a cabeça é
  reconhecida (`chromeCoversHead`).
- Miniatura por categoria (`chromeThumb`), botão "Tudo" com todas as peças e o resumo de uma linha de
  cada (`chromeSummary`).

### Ficha em abas iguais

Site e app usam a mesma lista do pacote (`CP_SHEET_TABS`, `cpSheetTabs`): Jogo, Perícias, Cromo, Net
(só para quem usa a NET), Equipamento, Personagem e Evolução, cada uma com uma linha de ajuda. O
cabeçalho mostrava só PV, SP do corpo e da cabeça, Sorte e a frase de Humanidade (números só para o
mestre); desde a rodada de jogabilidade ele virou o card fixo completo (ver abaixo). Cada informação tem um dono: terapia e testes rápidos na aba Jogo, STATs e história em
Personagem, Pontos de Melhoria e Reputação em Evolução. O mercado noturno fica fechado até abrir.

### Outros

- Origem cultural e idioma nativo são listas fechadas, tiradas do pacote do livro
  (`cpCultures`, `cultureLanguages`); fichas antigas com texto livre mantêm o valor, marcado como
  "escrita antes da lista".
- O Lifepath não tem mais "Em branco": toda pergunta é obrigatória, "Rolar o que falta" sorteia o
  resto, e a ficha pronta lista as perguntas sem resposta para responder ali (`missingLifepath`,
  `answerLifepath`).
- A palavra "nível" saiu do personagem: Cyberpunk RED não tem nível (`CP_NO_LEVEL`); perícias usam
  "perícia N" e a habilidade de papel usa "posto" e "grau".

## Imagens de cada cromo e a foto do personagem (2026-12-20)

- **Uma imagem por item:** 90 dos 96 cyberwares do livro importado têm arte própria (original do
  Codexveil, sem nada do livro, do jogo ou do anime), em `apps/web/public/cyberpunk/cromos/<chave do
item>.webp`, 2,5 MB no total. A lista está em `CP_CHROME_IMAGE_KEYS` (`chrome-looks.ts`) e um teste
  do site confere que cada chave tem o arquivo e que não sobra arquivo sem item.
- **O app busca as imagens do site** (mesmo endereço, com cache em disco do `expo-image`) em vez de
  levar outra cópia dos 90 arquivos; enquanto carrega, ou sem internet, mostra a miniatura da
  categoria, que já vem no app.
- **Sem imagem própria** até 2026-12-20 (usavam a miniatura da categoria): Analisador Químico, Chip
  de Memória, Implante Contraceptivo, Radar/Sonar Implantado, Slice'N Dice e Cobertura de Plástico.
  Ganharam imagem na rodada seguinte: agora são 96 de 96 (conferido contra o livro importado).
- **Imagens do pacote sem item no livro importado** (não versionadas): compartimento escondido, dedos
  cibernéticos, olho extra, smartgun link, soquete de arma inteligente e unhas cromadas.
- **Nomes diferentes entre o pacote de imagens e o livro** (casados pelo sentido): Fios EMP = Fio
  Metálico EMP; Relógio de Pele = Relógio Subdérmico; Cabelo Tecnológico = Techcabelo; Gravador de
  Braindance = Gravador de Neurodança; Amplificador Olfativo/Tátil = Olfato/Tato Aprimorado;
  Antiofuscamento = Antiofuscante; Chyron = Display Chyron; Mudança de Cor = Cor Mutativa; Arma de
  Dardo = Dartgun; Visão Noturna/IR/UV = Luz Baixa/Infravermelho/UV; Microóptica = Visão
  Microscópica; Teleóptica = Lente de Aumento; Suíte Cyberáudio = Conjunto de Cyberáudio; Rastreador
  = Localizador; Amortecedor de Nível = Amortecedor de Ruído; Embaralhador = Codificador/Decodificador;
  Cybercobra = Cybervíbora; Suprimento de Ar Independente = Suprimento de Oxigênio; Vampyres =
  Vampiros; Soco Potente = Soqueira Grande; Garras Rasgadoras = Estripadores; Cyberdeck no Braço =
  Cyberdeck; Mão Ferramenta = Ferramentas Embutidas; Grip Subdérmico = Empunhadura Subdérmica;
  armas e escudo "popup" = "embutidos"; Montagem de Troca Rápida = Encaixe de Troca Rápida; Pé com
  Aderência = Aderência Aprimorada; Impulsionador de Salto = Salto Aprimorado; Pé Patinete = Patins
  Embutidos; Pé Garra = Lâmina Embutida; Pé Membrana = Nadadeiras Embutidas; Placa de Blindagem de
  Membro = Proteção Reforçada; Cobertura Realista = Cobertura Realskinn; Suporte de Ombro = Encaixe de
  Ombro Artificial. Midnight Lady e Mr. Studd são "internos" no livro (o pacote dizia Fashionware).
- **Onde aparecem:** na aba Cromo (cada peça), na loja da ficha e na loja da criação.
- **Foto do personagem:** o Cyberpunk ganhou o prompt padrão opcional (aba Personagem e fim da
  criação, no site e no app), com estilo cyberpunk e os implantes visíveis. Ao instalar um cromo que
  aparece por fora, a loja mostra um **prompt rápido** só daquela peça, com botão de copiar e a
  imagem do implante para anexar: o jogador cola na IA de imagens junto com a foto atual, e a IA edita
  a foto em vez de gerar outra pessoa. Ao remover, o prompt rápido é o inverso (tira a peça e devolve
  a parte natural). Cada peça visível também tem "Prompt para a foto" na aba Cromo.
- **Só o que se vê de fora gera prompt** (`CP_CHROME_LOOKS`, palavras nossas): moda, olhos, guelras,
  presas, músculos, armadura subdérmica, membros e o que fica à mostra neles, coberturas e borgware.
  Interno, neural, cyberáudio e armas que ficam escondidas até o uso não mudam a foto.
- Nenhuma imagem nem prompt fala de Humanidade (há teste para isso).

## Rodada de jogabilidade (2026-12-20)

### Card fixo e glitch

O topo da ficha (igual em todas as abas, site e app) mostra STATs atuais (com a base quando muda),
dinheiro, PV, proteção (SP), Sorte, Iniciativa com a conta e o estado do Sandevistan, e a frase de
como o personagem se sente. O número de Humanidade continua só na vista do mestre.

O card falha visualmente conforme a frase piora (faixas 0 a 5; a cyberpsicose usa a 5): uma
tremida rápida a cada 9 s na faixa 1 até a cada 2,2 s na 5, e uma trama de linhas da faixa 3 em
diante. Só o card fixo, nunca as abas. Respeita os efeitos do perfil: "Leves" deixa só a trama
parada; "Desligados" e o movimento reduzido do aparelho desligam tudo (`.cp-glitch` no
`globals.css` do site, `GlitchFrame` no app).

### Speedware

Confirmado no livro importado: Kerenzikov soma +2 na Iniciativa e fica sempre ligado; o Sandevistan
liga com uma Ação, soma +3 por um minuto e depois precisa de uma hora para recarregar. Na aba Jogo há
um cartão com o botão de ligar/desligar (grava na ficha) e um contador de rodadas só da tela (20
rodadas de 3 segundos ≈ 1 minuto). **Decisão do Gabriel:** usar o Sandevistan não custa Humanidade
(o preço foi na instalação).

### Terapia e ajuste do mestre

- A terapia desconta o preço na hora (padrão 500eb, extrema 1.000eb, `CP_THERAPY_COST`). Sem
  dinheiro, ela não é marcada e a tela diz quanto falta (`therapyBlock`). A rolagem continua oculta
  para o jogador.
- O mestre ajusta a Humanidade atual e a máxima à mão, com motivo opcional, na aba Cromo
  (`gmAdjustHumanity`). A máxima vem da EMP e do cromo: o mestre só baixa (perda permanente) ou
  devolve o que já tirou. Cada ajuste entra num registro na ficha (`humanity.log`, até 40), visto só
  pelo mestre.
- A linha do mestre (`humanityGmLine`) agora conta −4 por borgware, como o máximo já contava.

### Origem, idioma e Lifepath

A origem cultural, o idioma nativo e a resposta "Origens Culturais" do Lifepath andam juntos:

- "Rolar o que falta" não sorteia a origem cultural quando ela já foi escolhida: usa a mesma
  (`rollLifepath`). Escolher à mão uma resposta diferente vira pendência da criação.
- Na ficha, trocar a origem troca o idioma nativo (mesmo nível) e a resposta da história
  (`changeOrigin`); o idioma da origem é uma lista fechada da origem.
- O servidor recusa ficha nova com a história contando outra origem ou sem o idioma da origem
  (`originIssues` dentro de `cyberpunkNewSheetIssues`).

### Mapa do corpo: bordas

- Cobertura ou proteção de membro ainda sem membro escolhido vai para o membro que a ficha tem (só
  cyberpernas → Pernas; antes caía sempre em Braços).
- "Outros" ganhou ponto e linha no avatar (no chão, ao lado dos pés).
- Item sem imagem própria nos Ouvidos usa a imagem do Conjunto de Cyberáudio (antes, a miniatura
  de implante interno).

### Mercado

O Chip de Memória está duas vezes no livro: como chipware (Cyberware) e como equipamento geral. O
de equipamento aparece como "Chip de Memória (avulso)", com a diferença explicada e a mesma imagem;
o "Sdispositivo" do livro vira "Dispositivo" na leitura e no extrator.

### Decisões do Gabriel registradas

- O custo de Humanidade de cada peça só aparece para o mestre (decidido em 2026-12-28; antes o leitor do livro
  mostrava). O jogador vê apenas se a peça custa Humanidade.
- Usar Sandevistan não custa Humanidade e não pede rolagem para "se acalmar" depois.

## Compra de cromo, cirurgia e mesa (2026-12-20, tarde)

### Checagem na hora da compra

Loja da criação e da ficha, no site e no app (`chromePurchaseCheck` em `market.ts`): antes de comprar,
a tela diz o que acontece e bloqueia o que não pode.

- **Base que falta:** opção sem a peça onde ela encaixa fica bloqueada, com o botão "Ver <peça>"
  levando até ela. Par (cyberolhos, por exemplo) pede duas bases.
- **Espaço:** mostra quantos espaços a peça ocupa e quantos ficam livres ("ocupa 1; ficam 2 de 3
  ocupados"); sem espaço livre, bloqueia. O Chip de Memória encaixa no Soquete para Chipware.
- **Repetidas:** a maioria das peças sem base só faz sentido uma vez. Até duas (uma por lado):
  cyberbraço, cyberperna, cyberolho, mão e pé padrão, enxerto muscular. Cyberbraços vão a quatro com
  o Encaixe de Ombro Artificial. Sem limite: tatuagem luminosa, soquete para chipware, chips, bolso
  subdérmico e coldre oculto. **Leitura do Codexveil**, porque o livro não lista limites.
- **Speedware:** uma peça de speedware por vez (Kerenzikov ou Sandevistan).
- **EMP 0 ou ciberpsicose:** o jogador fica sem comprar cromo, com aviso narrativo e sem número; o
  mestre vê o motivo e pode comprar mesmo assim.
- **Lado do membro:** cyberbraço, cyberperna e cyberolho guardam o lado (esquerdo ou direito); "par"
  compra os dois. O lado aparece na aba Cromo e no prompt da foto ("no lado esquerdo", "nos dois
  lados").

### Cirurgia

- **Instalar:** o preço do livro já inclui a cirurgia, inclusive na criação (livro, p. 111). A
  tela mostra onde se instala (Loja, Clínica ou Hospital) e não cobra a mais.
- **Remover:** o aviso antes de remover diz quem faz, a DV e o tempo (4 horas): Loja DV13, Clínica
  DV15, Hospital DV17; quem instala ou remove por conta própria paga 100, 500 ou 1.000eb; falhar
  destrói a peça (p. 227). Membro removido: o membro clonado já vem com a visita ao hospital, ou
  50eb para comprar o próprio (p. 227).

### Mesa e ficha

- **Painel de sanidade do mestre** na aba Jogo: de cada personagem, Humanidade atual e máxima, faixa
  (1 a 5 ou cyberpsicose), EMP, PV, SP e Sorte, com ajuste manual que pede motivo e o histórico. Só
  na vista do mestre; o jogador continua sem número.
- **Toda cibernética com uso** ganha cartão na aba Jogo (liga e desliga, usos e rodadas), não só o
  speedware; peça passiva fica só na aba Cromo.
- **Rolagens:** STAT e perícia clicáveis com a conta aberta parte a parte (STAT, perícia, Sorte
  separada, modificador, ferimentos), histórico das rolagens da sessão na ficha e rolagem secreta
  também pela ficha (só quem rolou e o mestre veem no mural). Dados mais rápidos (1,8 s) e sem
  travar a tela.
- **Lesão crítica avulsa** registrada aplica os 5 PV de dano bônus da regra; o estado se chama
  "Gravemente ferido".
- **Armadura Subdérmica e SP** explicadas na ficha: proteções não se somam (vale a maior entre a
  vestida e a implantada, Malha ou Armadura Subdérmica), e a implantada recupera 1 de SP por dia de
  descanso.
- **Mercado encontrável:** busca sem acento, por plural e sinônimos, no nome, grupo e texto; a loja
  da criação vai em ordem (roupas primeiro, obrigatórias, depois armas e proteção, cibernética por
  tipo, veículos, outros).
- **Lifepath:** cada pergunta aceita texto escrito à mão, com o dado para sortear uma ideia; as
  tabelas de aparência e família/amigos são opcionais; a aparência vai para o prompt da foto.
- **NPC de ficha completa** pode ser liberado na Biblioteca dos jogadores (cartão público; a ficha
  fica com o mestre).

## Card fixo, lado do membro e apelidos (2026-12-21)

- **Card fixo:** STATs, dinheiro, PV, SP, Sorte, Iniciativa e "como você se sente" acompanham a rolagem
  em todas as abas (site e app). O glitch continua só nele.
- **Lado do membro:** peça de membro pede o lado ao comprar. Onde só cabe
  uma, repetir no mesmo lado é bloqueado; onde cabem mais (encaixe com espaço livre), a tela pergunta
  antes. Nada é duplicado em silêncio. O lado aparece na aba Cromo, no mapa do corpo e no prompt da foto.
- **Peça de braço ou perna de carne** e **peça que encaixa num membro cibernético** seguem o lado do
  membro onde entram.
- **Apelidos do mercado** num lugar só, `market-aliases.ts`: "acelerador" e "reflexo" acham o speedware.
  O nome oficial continua funcionando.
- **Ajuste de Humanidade do mestre** aparece na hora, com "salvando", e entra no histórico sem recarregar.
- **API do Muse e Tomo:** o jogador não recebe o número de Humanidade por nenhum dos dois (a confirmar
  com o Gabriel; ver `API.md`).

## Cromo, ferimento e NPC (2026-12-21, tarde)

### Classe médica e espaços

- **Classe médica** é a prótese do hospital: não custa Humanidade, não tem espaços e não aceita opções. Tem
  selo próprio na loja, na criação e na ficha. Para ter opções, troca-se pela peça comum.
- **Slots:** a peça com espaços mostra "Slots 0/4"; abrir mostra os ocupados e os vazios, e o vazio abre a
  loja só com o que cabe ali. A opção aparece dentro da peça, nunca repetida na lista da região.
- **Mercado** na aba Cromo, por região do corpo; saiu de Equipamento.
- **Mestre em NPC pronto:** instala e remove com Humanidade, Empatia e PV recalculados. Tirar uma peça não
  devolve a Humanidade atual, só a máxima.

### Auditoria dos 96 cyberwares

Todas as peças têm efeito declarado em `effects.ts`. As que antes eram só texto e agora agem na ficha:

- **Perícias e testes:** Tatuagem Luminosa (três peças), Techscanner, Lente de Aumento e Escâner Médico.
- **Botão para a situação certa:** Audição Amplificada e Audiovox.
- **Espaços e regras:** Matriz de Sensores (cinco espaços de cyberáudio), Suporte Multi Óptico e a baia das
  armas embutidas, à distância e brancas.
- **Combate:** Vampiros de excelente qualidade, Lançador de Granadas Embutido, Dartgun e Escudo Embutido (com
  PV próprios).
- **Movimento:** Patins (+6 m ao correr).

As demais já agiam. As puramente visuais dizem isso na ficha, em vez de parecerem quebradas.

### Ferimento

Gravemente ferido dá −2 em tudo; mortalmente ferido, −4 em tudo e −6 em MOVE (mínimo 1). A conta aparece
inteira: "Reflexos 7 − Gravemente ferido 2 + 1d10 (2) = 7". Dano rápido do mestre em quem já está
mortalmente ferido soma 1 à penalidade do Teste de Morte e lembra a Lesão Crítica.

### NPC e inimigo de ficha completa

Criado pelo mestre na Biblioteca com STAT até 14, perícia e posto até 10 (`CP_NPC_LIMITS`), compras sem
custo e história opcional. A regra de criação do jogador é a mesma de antes.

### Transferência de corpo (Receptáculo)

O mestre põe a mente de um jogador no corpo de uma ficha completa da Biblioteca da mesma campanha. Regra da casa,
em `vessel.ts` (`transferBody` e `revertBody`). Não nasce ficha nova.

- **Fica com o jogador:** INT, TECH, COOL, WILL, LUCK, EMP e as perícias desses STATs, identidade, história, papéis,
  dinheiro, inventário, armas soltas, veículos e Pontos de Melhoria.
- **Vem do corpo:** REF, DEX, MOVE, BODY e as perícias deles, armadura, cromo com as armas embutidas e ferimentos.
- **Humanidade:** o cromo do corpo não custa nada à mente. O máximo é EMP do jogador × 10, menos a perda permanente,
  mais o "limite extra" que o mestre quiser dar (0 a 100), e a Humanidade volta cheia.
- **PV:** recalculados com BODY do corpo e WILL do jogador, menos o dano que o corpo já tinha.
- **Decisões pendentes do Gabriel** (até a resposta, vale o comportamento acima): TECH fica com o jogador? A Humanidade
  volta cheia no corpo novo?
- **Onde:** no site e no app, na aba Personagem da ficha, só para o mestre; também na API.
- **Desfazer:** volta o corpo de antes e fica o que a mente viveu no meio tempo. A Humanidade é a de antes, menos a
  perdida no corpo projetado. A ficha usada como corpo continua na Biblioteca, intacta.

### Veículos

Lista `vehicles` da ficha (até 40). Veículo comprado entra nela, e os que estavam no inventário mudam sozinhos na leitura.
Passar adiante não mexe em dinheiro. Chamar o carro autônomo é narrativo.

- **Nome:** é o do modelo e não muda na ficha. O apelido é outro campo, opcional. Um veículo da história recebe o nome uma
  vez, ao ser criado.
- **Placa:** três letras, hífen e quatro números, sorteada na compra ou na criação e gravada no veículo. Recarregar,
  personalizar ou passar adiante não a muda. Quem já tinha "Placa NOA-0942" escrito nas notas fica com ela.
- **Trocar a placa:** serviço pago, com o custo à vista. Desconta do dinheiro, sorteia outra e guarda a antiga no histórico.
  Sem dinheiro, nada muda.
- **Visual do dono:** cor, emblema da corporação ou gangue, e descaracterizado (sem marca; a cor escolhida continua, e sem ela fica cinza). Os números são sempre os do
  modelo.
- **Imagem:** a foto que o dono envia vale mais que o desenho do modelo. Trocar a foto também é só visual.

**Imagem de cada modelo: captura oficial do jogo no site, arte própria no resto** (decidido pelo Gabriel em 2026-12-28;
revoga a decisão de 2026-12-22, que era só arte própria).

| Veículo do livro           | Captura no site (modelo do jogo)                | Origem                    |
| -------------------------- | ----------------------------------------------- | ------------------------- |
| Motocicleta Estradeira     | Yaiba Kusanagi "Akashita" (parecida)            | Notícia 2.1 na Steam      |
| Superbike                  | Yaiba Kusanagi CT-3X                            | Loja da Steam             |
| Compact Groundcar          | Thorton Galena                                  | Loja da Steam             |
| High Performance Groundcar | Quadra Turbo-R V-Tech (parecido: leva 2, não 4) | Loja da Steam             |
| Super Groundcar            | Rayfield Caliburn                               | Loja da Steam             |
| Helicóptero                | Helicóptero sem nome no jogo                    | Site oficial do Cyberpunk |

- **Sem captura que sirva (fica a arte própria):** Jetski, Lancha, Lancha com Cabine, Iate, Gyrocóptero e AV-9 não aparecem
  no material oficial. AV-4 e Aerozep só aparecem ao longe, borrados ou em aeronave de outro tipo.
- **Arquivos:** `apps/web/public/cyberpunk/veiculos/`, recorte 16:9 em 960×540, até 80 KB. Modelo, legenda e endereço de
  origem ficam em `CP_VEHICLE_PHOTOS` (`vehicle-art.ts`).
- **Cor do dono:** a captura tem cor fixa. Com cor, emblema ou "Descaracterizado", a ficha troca para o desenho pintado.
  Foto enviada pelo dono vale mais que tudo.
- **App:** só arte própria, nos 14. A regra da CD PROJEKT RED não permite aplicativo de celular com material dos jogos.
- **Aviso:** a legenda diz o modelo do jogo, e o aviso de trabalho de fã aparece na aba Veículos e em `/licencas`.

O que as páginas dizem, relido em 2026-12-28 (não é parecer jurídico):

- [CD PROJEKT RED](https://www.cdprojektred.com/en/fan-content): permite capturas e site de fãs gratuito, com o aviso "This is an
  unofficial fan work and is not approved/endorsed by CD PROJEKT RED" à vista. Não permite jogo nem aplicativo de celular
  baseado nos jogos dela.
- [Central de imprensa](https://regulations.cdprojektred.com/en/press_regulations): só para jornalistas e parceiros. Nada de lá foi
  usado.
- [R. Talsorian](https://rtalsoriangames.com/homebrew-content-policy/) (lido em 2026-12-22): logos e arte dos livros só com
  permissão por escrito.

**Catálogo completo:** o livro básico tem 14 veículos (p. 190 e 191), e a loja mostra os 14, com preço, SDP, lugares, MOVE e
velocidade. A tabela da Oficina da Família do Nômade usa os mesmos 14. Os carros do videogame (Quadra, Rayfield, Thorton,
Archer, Mizutani, Porsche e outros) não têm preço nem números no livro: entram por "Veículo à mão". As melhorias de
veículo do Nômade (chassi blindado, NOS, metralhadora…) não são veículos e ainda não são compráveis na ficha.

## Regras da casa e leituras da regra

O livro é omisso ou a ficha simplifica nestes pontos. Cada escolha está aqui para a mesa poder mudar:

- Techcabelo com Pigmentação soma +2 no total, e não duas vezes.
- Bônus que dependem da cena (Audição Amplificada, Audiovox, Techscanner, Lente de Aumento) não entram
  sozinhos: use o modificador do próximo teste.
- A Deflexão de Dano do Solo reduz o dano depois da armadura.
- Blindagem implantada tem uma SP só para corpo e cabeça e se desgasta junto com a vestida.
- O preço por qualidade de uma arma fora da tabela usa a faixa de preço vizinha.
- Munição é vendida em lotes de 10; granadas e mísseis, por unidade.
- Armas exóticas usam os números do tipo em que se baseiam.
- Cyberware em par custa duas vezes e tira 2 do máximo por peça. A perda de Humanidade atual é **uma
  rolagem só** para o par, e o resultado vale para cada peça (mesma regra de "Peças em par e contagem").
- Iate, Lancha com Cabine e Aerozep custam por quarto, com o mínimo do livro (4, 2 e 2). Os lugares também são por quarto.
- Trocar a placa de um veículo custa 100eb (`CP_PLATE_COST`). O livro não traz esse serviço: o valor é da casa e o Gabriel
  ainda precisa confirmar.
- Os PV não passam de 0 na trilha: 0 é o estado mortalmente ferido.
- Sorte volta com o botão "Nova sessão", não sozinha.
- Programas atacam com Interface + ATK + 1d10.
- O segundo d10 do crítico aparece no mural como uma rolagem à parte.
- A munição de armas implantadas não é contada.
- Serviços, estilo de vida e moradia não aparecem na loja da criação, só na da ficha.
- Limites de peças repetidas (uma, duas por lado ou várias) são leitura do Codexveil: o livro não
  lista.
- Na criação, o orçamento de moda exige pelo menos uma roupa no inventário.

## Fora do alcance por enquanto

- Duração de programas, mapa de arquitetura da NET, veículos com ficha própria e equipe do Exec ou do Lawman
  são anotações de texto.
- Efeitos do fogo supressivo e do tiro mirado em partes do corpo aparecem como dica; a mesa aplica.
- A biblioteca não importa os inimigos do livro prontos: o mestre cria pelo bloco de inimigo.
- Nada foi conferido no navegador, num Android ou com o livro importado no Supabase real.
