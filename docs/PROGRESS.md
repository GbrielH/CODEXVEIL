# Progresso do Codexveil

## 2027-01-02 — Saldo de PM particular e correções da verificação clicando

- **Saldo de PM:** saiu da ficha e foi para uma tabela própria, que só o dono da ficha e o mestre da campanha leem. Colega de mesa não recebe
  mais o número pela ficha, pela API, pelas versões nem em tempo real. Os saldos existentes foram levados iguais. Quem estiver com o app
  antigo vê zero e continua salvando a ficha, mas precisa atualizar para gastar PM.
- **Troca de corpo:** a tela diz que só o mestre faz a troca e que PM gasto em perícia física no outro corpo não volta. Decisão do Gabriel em
  2027-01-02: o comportamento fica como está.
- **Rascunho de D&D:** "Descartar" apagava, mas a tela não ficava sabendo. Agora o aviso some na hora e não volta.
- **Busca de magia:** o texto da criação de D&D não diz mais "em inglês"; a busca aceita os dois idiomas, no site e no app.
- **Cyberdeck:** o nome do modelo aparece inteiro, com os slots explicados fora do campo.
- **Configurações da campanha:** o nome do efeito de capa não fica mais por cima de outro texto.
- **Banco:** `20270103100000_cp_ip_private.sql`.

### Verificações

- **Testes:** 1731 sem falha (482 do banco). Lint e tipos sem erro. Build do site e pacote Android (Hermes) gerados; a base nativa não mudou.
- **Clicando no site, contas descartáveis:** rascunho de D&D descartado com um clique e sem voltar ao recarregar; 60 PM concedidos, 20 gastos e
  histórico; ficha solta avisando, desfazendo e entrando na campanha; troca de corpo, ida e volta com tudo restaurado e sem controle para o
  jogador; busca de magia em português; nome do cyberdeck inteiro e Configurações sem texto sobreposto em 1360 e 360 px.
- **Saldo de PM com uma terceira conta:** a colega de mesa abriu a ficha compartilhada e não recebeu o saldo nas telas, nas respostas de rede, no
  tempo real nem em consulta direta ao banco. As 44 fichas reais foram comparadas antes e depois da migração: nada mudou além da retirada do campo.
- **Clicando no app em localhost (390 px):** o dono vê o saldo, gasta 300 PM exatos e o valor persiste; a colega não vê.
- **Não testado clicando:** conceder PM pelo app, Android de verdade e o app antigo aberto durante a atualização (só teste automático).

## 2027-01-01 — Cyberpunk RED: correções da verificação clicando

- **Deck em uso:** a escolha se perdia porque o valor da lista era lido tarde demais. Agora troca, recalcula os slots e os programas
  instalados, e mostra a confirmação ou o motivo da recusa.
- **Trocar de corpo:** botão com explicação na tela do mestre, com a troca e a volta. O jogador não vê o controle.
- **Armas com imagem** na criação, no mercado e na ficha: 29 desenhos próprios no site e no app, e quatro capturas oficiais do Cyberpunk
  2077 só no site, com o aviso da CD PROJEKT RED. O gerador de imagens recusou armas, por isso os desenhos são vetoriais.
- **Compra:** todo item mostra "Você ganha" e "Você perde" em separado antes de debitar, também na criação.
- **Textos:** termos em inglês da criação explicados na tela, busca de magia com exemplos em português, "Corpo inteiro" sem corte e
  Configurações da campanha usando a largura da tela.
- **Ficha fora de campanha:** o aviso de aumento sem PM aparece na hora, com o botão de desfazer na própria ficha.
- **PM:** o mestre concede por um botão visível em Jogo, mesmo sem sessão aberta. O histórico guarda também os gastos, com valor negativo.
- **Banco:** `20270102100000_cp_unpaid_progress.sql`, aplicada em 2027-01-01.

### Verificações

- **Testes:** 1714 sem falha (471 do banco). Lint e tipos sem erro. Build do site e pacote Android (Hermes) gerados; a base nativa não mudou.
- **Clicando no site, contas descartáveis:** deck de 7 para 5 slots, programas excedentes em reserva, recarregar e voltar; troca de corpo
  encontrada pelo mestre, ida e volta com tudo restaurado, sem controle nem dado para o jogador; compra de Espingarda, Pistola Média e
  blindagem pesada com imagem, ganhos, perdas e valor exato; 60 PM concedidos, 20 gastos e histórico; ficha solta avisando, desfazendo e
  entrando na campanha; termos da criação; larguras de 1360 e 360 px.
- **Clicando no app em localhost (390 px):** mercado com o desenho da arma, compra com ganhos e perdas, painel de troca de corpo e Conceder PM
  na tela do mestre, e nada disso na tela do jogador.
- **Não testado clicando:** concessão de PM pelo app, os outros 27 desenhos de arma dentro das telas (conferidos numa folha única) e
  Android de verdade.

## 2026-12-31 — Arma que sumia, trava de PM no banco e roteiros que faltavam

- **Arma que sumia (Cyberpunk):** a falta de munição não apaga nada. Três falhas podiam tirar a arma da ficha ou da tela, e foram corrigidas:
  comprar ou recarregar com outra tela aberta gravava a lista antiga por cima; remover com a lista desatualizada podia apagar a arma errada;
  e o Muse, ao mandar só um pedaço da ficha, esvaziava as listas que não mandou. Não dá para saber qual delas aconteceu no relato original.
  A arma escolhida para atacar também não se perde mais ao trocar de aba.
- **PM:** o banco recusa que o jogador suba perícia ou papel sem gastar o valor exato. Mestre, criação, NPC e troca de corpo seguem livres.
  Ficha fora de campanha pode ser editada à vontade, mas o aumento sem PM precisa ser desfeito antes de entrar numa mesa.
- **Banco:** `20270101100000_cp_skill_guard.sql`.

### Verificações

- **Testes:** 1668 sem falha (464 do banco). Lint e tipos sem erro. Build do site e pacote Android (Hermes) gerados; a base nativa não mudou.
- **Clicando no site, contas descartáveis:** estabilizar (−2 abaixo da metade dos PV, DV 13 e 15, Ação gasta); troca de corpo e volta, sem
  dado do corpo na rede do jogador; livro reimportado, com falha forçada no meio e a cópia anterior intacta; busca de livros pela API, sem
  texto do mestre nem número de Humanidade para o jogador.
- **Não verificado clicando:** duas telas abertas comprando ao mesmo tempo (só teste automático) e Android de verdade.

## 2026-12-29 (manhã) — Acampamento de O Som das Seis, segunda rodada do Cyberpunk RED e reimportação de livro

- **Acampamento (O Som das Seis), pedido do Diego:** mapa com o ACAMPAMENTO no centro e doze áreas. Clicar numa área mostra a ficha dela, o
  que a reforma traz e quanto falta de cada material. Com tudo reunido dá para concluir, e a área ganha a aura vermelha. O mestre edita
  textos e materiais, abre ou fecha a edição para os jogadores e pode desfazer. No desenho original dois nós não tinham nome: foram lidos
  como Horta e Poço. Mapas, Enfermaria, Vigia e Capela não tinham ficha e começam sem materiais, para o mestre preencher.
- **Cyberpunk, ficha:** o bloco de papel ficou só com o que é do papel; equipe, reforços, contatos e veículos da família foram para "Lore do
  personagem". A moradia é escolhida entre os tipos do livro, com o custo por mês. Anotações saíram da aba Personagem.
- **Contatos:** aba do jogador. O mestre libera cada pessoa pela Biblioteca, com uma linha pública, para todos ou para alguns. O que não foi
  liberado não aparece nem pelo nome. Jogadores repassam contatos entre si.
- **PM (Pontos de Melhoria):** só o mestre concede, em Evolução, para um, alguns ou todos, com motivo e histórico. O banco recusa aumento
  feito pelo jogador e só aceita gasto igual ao custo da evolução.
- **Aba Jogo:** sem "Próximo teste" e sem testes rápidos; as rolagens da sessão ficam no fim; a tabela de DV aparece só para o mestre; as
  lesões críticas têm texto curto. Arma sem munição continua na ficha, marcada como vazia. Quatro armas têm captura oficial do Cyberpunk
  2077, só no site e com o aviso da CD PROJEKT RED: Malorian Arms 3516, Espingarda, SMG e Arma Branca Pesada.
- **Guia rápido:** a tabela de corpo a corpo foi conferida no livro. O cartão "Defesa" saiu, e o conteúdo foi para tiros e corpo a corpo.
- **Já estava certo:** limite de gravemente ferido abaixo da metade dos PV, DV 10/13/15 de estabilizar e penalidade de armadura em REF, DES e
  MOV ao vestir e tirar.
- **Corrigido:** o −2 vale em todos os testes e ataques; estabilizar gasta a Ação; a compra mostra o que o item dá e o que ele cobra antes de
  debitar; o custo de Humanidade de cada cromo não chega mais ao navegador do jogador, nem pelo livro, pela API ou pelo Tomo; a troca de
  corpo só aparece para o mestre.
- **Falha da rodada anterior corrigida:** mexer no dinheiro de um personagem pelo mestre podia zerar a perda de Humanidade dos implantes.
- **Reimportar livro:** a cópia antiga só sai quando a nova entra inteira. Uma falha no meio não muda nada.
- **Banco:** `20261231200000_som_das_seis_camp.sql`, `20261231300000_book_reimport.sql` e `20261231400000_cp_contacts_ip.sql`.

### Verificações

- **Testes:** 1.639 sem falha: 730 de regras, 450 do banco, 228 do site, 133 de domínio, 43 de interface, 19 de validação e 36 do app. Lint e
  tipos sem erro. Build do site e do app para o navegador.
- **Clicando no site, contas descartáveis:** acampamento em 360 px e no computador (marcar, concluir, aura, mestre vendo ao vivo, desfazer;
  quem é de fora não vê); contato liberado a uma pessoa, escondido das outras, repassado e retirado; PM concedidos a todos com motivo;
  compra da Espingarda com efeitos e restrições antes de cobrar; imagem da arma; aba Jogo do jogador e do mestre; API e tráfego da página
  do jogador sem número de Humanidade.
- **No app em localhost:** acampamento, ficha, Contatos e Evolução.
- **Dados reais:** antes da migração, as 46 fichas de Cyberpunk foram conferidas: nenhuma com corpo trocado, PM ou custo fora do lugar.
- **Não verificado clicando:** estabilizar, troca de corpo, reimportar livro e a busca de livros pela API (só testes automáticos); Android de
  verdade.

## 2026-12-29 — Cyberpunk RED: Net, Sistemas, Humanidade, edinhos, inventário e veículos

- **Net:** as nove habilidades de Interface, REZ, ATK, DEF, Ativar, os programas e a evolução por posto têm explicação curta. O deck vem do
  catálogo e define os slots. Programa repetido pede confirmação antes de cobrar. As duas cópias de Sword de um Netrunner novo vêm do
  pacote inicial do livro (p. 103), não de erro.
- **Sistemas:** aba nova na Biblioteca do mestre, com andares, ramos, senhas, arquivos, nós de controle, Black ICE e demônios escolhidos em
  lista com busca. O Black ICE tem ficha própria. O jogador não vê, nem pela API.
- **Humanidade:** o teto segue o livro (cada implante que tira Humanidade baixa 2; borgware, 4). O mestre vê cada parcela e pode definir a
  máxima à mão, com motivo, e voltar ao cálculo.
- **Edinhos:** entrada e saída pedem descrição; o histórico mostra valor, data e saldo. O mestre envia e retira na aba Jogo.
- **Inventário:** o livro não tem limite de carga, e a tela diz isso. Categorias recolhíveis, nome vindo do catálogo e "Item à mão" em
  formulário. Corrigida a compra que ficava parada em Equipamento, no site, por falta da janela de confirmação.
- **Personagem:** seções começam fechadas, e o papel mostra só os seus campos.
- **Veículos:** 6 dos 14 modelos ganharam captura oficial do Cyberpunk 2077, só no site, com o aviso da CD PROJEKT RED. O catálogo já tinha
  todos os 14 modelos do livro. Detalhes em `CYBERPUNK_RED.md`.
- **Banco e API:** `20261231100000_cp_net_systems_money.sql`; rotas de sistemas e de edinhos em `API.md`.

### Verificações

- **Testes:** 681 de regras, 222 do site, 133 de domínio, 43 de interface, 19 de validação, 34 do app e os 111 do banco que tocam no que
  mudou. Lint e tipos sem erro. Build do site e do app para o navegador.
- **Clicando no site, contas descartáveis:** aba Net, gasto com descrição, formulário do item, sistema com Black ICE, envio e retirada pelo
  mestre, máxima manual, e jogador sem acesso à máxima, ao custo do implante e aos sistemas (página e API).
- **Não verificado:** estas telas no app, Android de verdade e a ficha real do Kalleb.

## 2026-12-27 (noite) — Defesa, engenhocas, guia do sistema, pré-requisitos e livros na API

Cinco prompts do Gabriel, mais a verificação do app em localhost, numa publicação só.

- **Defesa (Tormenta20):** a conta sai dos poderes ativos a cada leitura, no site, no app e na API, e "como somou" mostra a origem de
  cada parcela. Couraceiro usa Inteligência no lugar da Destreza sem armadura pesada. Com armadura pesada nenhum atributo entra, como
  no livro; a exceção é Blindagem (Int) e Armadura Brilhante (Car). O monstro do Conjurar Monstro usa a Defesa e os Reflexos do
  personagem. A penalidade de Defesa de várias condições passou a valer só a maior, como no livro.
- **Engenhocas:** descrição livre no cartão, resumo com os números da mesa, texto completo recolhido e o limite com a origem
  ("4 de 5: Inteligência 5"; Manutenção Eficiente soma 3). Na API, `GET/POST/PATCH/DELETE /personagens/:id/engenhocas`.
- **Guia rápido:** "Guia do sistema" virou a aba principal, com os sete sistemas, busca e índice por assunto. "Como usar o Codexveil"
  ficou na segunda aba. Também abre fora da campanha, em `/guia`, antes de criar o personagem.
- **Pré-requisitos ao subir de nível:** a tela mostra só o que falta. No Tormenta20, 35 requisitos estavam errados ou presos no
  meio do texto por uma quebra de linha do PDF ("Pré- -requisitos"), e por isso Mestre Alquimista aparecia livre. Também foram
  corrigidos talentos de D&D, papel novo no Cyberpunk, mutações da Assimilação, manobras do Som das Seis e medidores do Triangle.
- **Livros na API:** `GET /livros`, `/livros/busca`, `/regras/:sistema`, `/regras/:sistema/:chave` e `/regras/:sistema/guia`, com a
  permissão nova `livros`. Chaves antigas continuam fazendo tudo o que já faziam.
- **Biblioteca:** a foto do cartão volta a abrir em tela cheia no site. A auditoria de 2026-12-26 tinha tirado. No app, agora também.
- **App:** o login no navegador não trava mais com duas abas abertas. A verificação em localhost corrigiu também anotação de NPC
  que se perdia, item ocultado que não sumia para o jogador, prévia do Quadro e aviso de sem conexão.
- **Spotify:** passo a passo para cada jogador conectar a conta, no site e no app.
- **Revisão final:** no app, liberar a cópia de um cartão com revelação restrita prometia "só os escolhidos" e mostrava a todos; o aviso agora
  diz a verdade. Usar uma engenhoca com a tela velha não apaga mais a descrição escrita em outro aparelho. Compra no Cyberpunk não
  desfaz mais mudança feita no inventário enquanto a confirmação estava aberta. Couraceiro conta como proficiência para os poderes
  que pedem armadura pesada.
- **Livros atualizados para quem já importou:** regra do Gabriel. Quem já enviou um livro, mesmo num arquivo antigo, recebe sozinho
  o conteúdo novo quando sai um arquivo melhor: textos, tabelas e entradas que faltavam. Quem nunca enviou continua precisando enviar
  a primeira vez. Antes, só correções de leitura e erratas chegavam. Nada é removido, as fichas não mudam e cada pessoa pode voltar a
  versão. Detalhes em `ARCHITECTURE.md`.
- **Cyberpunk, espaços do membro cibernético:** as coberturas (Realskinn, Supercromo, Plástico) exigem o membro, mas não ocupam
  espaço (p. 116). A conta já estava certa, mas a tela misturava tudo e "2/4" com quatro itens parecia erro. Agora cada opção
  diz quanto ocupa, e o que não ocupa vem num grupo à parte. Site e app.
- **Cyberpunk, prompt da imagem:** conferido que as cibernéticas iniciais entram no texto, nas dez funções. Só ficam de fora as que não
  aparecem no corpo; o Lawman começa apenas com duas dessas.
- **App, campanha e Painel redesenhados:** dentro da campanha há uma barra fixa: Início, Ficha, Jogo, Mapa e Mais para o jogador;
  Início, Jogo, Mapa, Quadro e Mais para o mestre. Em tela larga ela vira uma lateral. O Início mostra a sessão em andamento, o
  personagem com a vida e os companheiros; o resto fica em três grupos (Na sessão, Consultar, Guardar). O Painel mostra a sessão da
  vez, o que espera a pessoa, a agenda e quatro atalhos, sem repetir as listas de Campanhas e Personagens.
- **Livros, falha de segurança fechada:** a primeira versão da regra, no ar por algumas horas em 2026-12-27 e só com o Tormenta20,
  deixava um jogador copiar o que lê na mesa e receber o livro inteiro. Agora é preciso já ter a parte do mestre. Nenhum uso indevido
  foi encontrado.
- **App, texto não salvo:** sair pela barra, pela seta, pelo Voltar do Android ou trocando de aba no Jogo avisa antes de descartar o
  que foi escrito, com uma confirmação só. Vale também para iniciativa digitada, troca de uma anotação por outra e notas da Assimilação.
- **Biblioteca, "Mostrar aos jogadores":** cada foto, mapa, item, NPC e criatura da pasta tem o botão no próprio cartão, com
  "Escondida" ou "Jogadores veem", e a pasta tem "Mostrar todas" e "Esconder todas". Site e app. Usa a visibilidade e as Revelações
  que já existiam, sem migração. NPC e criatura vão só com o cartão público, sem ficha, atributos ou segredos; o mapa vai inteiro, sem
  névoa, e o texto avisa. Imagem que já era só para alguns jogadores continua assim. O jogador vê fotos e mapas em Revelações.
- **App, efeito de crítico:** já aparecia, com defeitos. Corrigidos: letra e nome cortados, texto que faltava para quem rolava no
  navegador, "Desligados" ignorado, posição errada com a tela deitada e dois críticos seguidos juntos.
- **Efeito de capa por sistema:** cada campanha ganha sozinha o efeito do próprio sistema, com desenho próprio: runas arcanas (D&D),
  tempestade rubra (Tormenta20), mutação (Assimilação), anomalia (Triangle Agency), velas e símbolos (Ordem Paranormal 2), sol e
  poeira (O Som das Seis) e glitch (Cyberpunk), agora bem visível. O mestre troca ou escolhe "Sem efeito" em Configurações. No
  celular, com os efeitos em "Automático", o desenho fica parado; em "Todos", ele se mexe.
- **Banco:** `20261230100000_api_scope_livros.sql`, `20261230110000_book_editions.sql`,
  `20261230120000_campaign_aura_none.sql` e `20261230130000_book_edition_proof.sql`.

### Verificações

- **Testes:** 1.496 sem falha: 646 de regras, 408 do banco, 213 do site, 133 de domínio, 43 de interface, 19 de validação e 34 do app. Lint e tipos sem erro. Build do site e pacote Android (Hermes) gerados. O fingerprint nativo é o mesmo:
  não precisa de APK novo.
- **Site compilado, contas descartáveis:** ficha copiada do Gambiarra (o livro também) subindo do nível 3 ao 4 com Couraceiro: a Defesa
  vai de 13 a 17 sem recarregar, o golem acompanha, "4 de 5" aparece e Mestre Alquimista fica bloqueado com o que falta. Tirar a
  armadura muda a Defesa na hora. Descrição salva, e a tela velha não a apaga. Foto da Biblioteca em tela cheia. Guia dos sete
  sistemas como jogador: busca por defesa, teste e turno, também em 390 px.
- **App em localhost:** subir de nível, golem, guia dos sete sistemas, foto da Biblioteca, revelação que some quando o mestre oculta
  (8 s), aviso de sem conexão, anotação de NPC e passos do Spotify.
- **Publicação:** o site subiu no primeiro envio (`bd7293c`), mas o lint do GitHub recusou quatro conversões de tipo que só o
  computador local exige (`.expo/types/router.d.ts` não existe lá), e o app esperou a correção. Para conferir como no GitHub, rode o
  lint do app sem esse arquivo.
- **"Mostrar aos jogadores", clicando:** no site, como mestre e como jogador: foto, mapa, criatura e NPC começam escondidos, um toque
  mostra, o jogador vê a foto sem o título nem a nota do mestre, esconder some, e "Mostrar todas" e "Esconder todas" funcionam. No
  app em localhost, mostrar e esconder como mestre.
- **Texto não salvo no app:** a barra avisa, continuar mantém o rascunho, sair não pergunta de novo, e sem texto não há aviso. A seta,
  o Voltar do Android e a troca de aba não foram clicados.
- **API com chave descartável:** "Conjurar Monstro" devolve PV, deslocamento, atributos e ordens; "Pacote de Baterias" não existe em
  nenhum livro importado; o jogador não lista nem abre ameaça (404); chave antiga segue lendo as engenhocas.
- **Pré-requisito do "Pacote de Baterias":** não há como dizer, porque o poder não está no livro. Os vizinhos: Autômato exige só Engenhoqueiro;
  Manutenção Eficiente, Engenhoqueiro e Inventor 5.
- **Não verificado:** a ficha real do Gambiarra clicando na conta do Gabriel e a chave real dele (a conferência foi numa cópia), Android
  de verdade, Safari, microfone e Spotify tocando com duas contas.

## 2026-12-27 — Veículos por quarto iguais ao livro

- **Compra por quarto:** o Iate cobra no mínimo 4 quartos (200.000eb), e a Lancha com Cabine e o Aerozep, 2 (60.000eb). A loja deixa
  escolher mais, com preço e lugares ao lado, e anota os quartos no veículo. Site, app, criação de ficha e API. Quem já tem um desses
  veículos fica como está.
- **App:** toda compra com preço pede confirmação, com o que você tem e o que sobra, como no site.
- **Call no computador:** saiu a área preta que sobrava embaixo do vídeo.
- **Decisões registradas:** na transferência de corpo, TECH fica com o jogador e a Humanidade volta cheia. Já era assim.

### Verificações

- Lint, tipos e build do site sem erro. 961 testes fora do banco: 548 de regras, 205 do site, 133 de domínio, 39 de interface, 19 de
  validação e 17 do app. O banco não mudou, e o CI repete os 375 testes dele. O fingerprint nativo é o mesmo: não precisa de APK.
- **Cliques no site compilado, com conta descartável:** Iate a 200.000eb e desligado com 199.999eb; compra com 5 quartos por 250.000eb,
  com confirmação, desconto e anotação certos; Lancha com Cabine e Aerozep a 60.000eb; Lancha comum igual a antes. A API cobra o
  mínimo e recusa menos.
- **Não verificado:** a loja num Android de verdade.

## 2026-12-26 (auditoria) — Site inteiro revisto, app no nível do site e app no navegador

Prompt "Auditoria completa do site + mobile/localhost + Habblaud". O que depende do Gabriel está em `PENDENCIAS.md`.

- **Global:** a tela aparece na hora, sem "Abrindo o grimório" por cima do que já carregou. O banner da campanha é baixo nas
  abas internas, os termos são explicados na própria tela e formulários longos têm o botão de salvar sempre à vista.
- **Conta e telas gerais:** página inicial com os sete sistemas, Perfil com "Conectar Spotify", Muse sem código técnico, busca de
  auras, amigos com busca e confirmação ao remover, Call com prévia de microfone e câmera, guia do Modo Festa e motivo do
  erro de entrada. Comunidade saiu do menu até ficar pronta.
- **Campanhas:** busca, filtro e ordem na lista, guia para escolher o sistema, configurações agrupadas e turno sem relógio parado.
- **Jogo, Sessão, Quadro e Mapa:** "Só o mapa", mesma sessão nas telas, "Mais ações" visível no Quadro, confirmação que mostra o que
  será liberado e Guia rápido também para o jogador.
- **Biblioteca e livros:** formulário de criar só depois do toque, contagem por grupo, livros em páginas e termos em português.
- **Fichas:** no Tormenta20, engenhocas, protótipo, dinheiro no inventário e a origem de cada bônus. No Cyberpunk, a compra e a
  terapia mostram o preço e o saldo antes. Lista de personagens com busca. Triangle e Ordem com passos numerados.
- **Gambiarra (Tormenta20):** a tela, a API e o Tomo já liam a mesma ficha, e os números do auditor não existem no banco. Eram reais e
  foram corrigidos: a ficha aberta não se atualizava e o Tomo perdia os atributos quando a história era longa.
- **App:** jogo do mestre, Quadro nativo, Biblioteca editável, mapa do mestre com névoa e clima, Momentos, Convites, Configurações,
  Meus livros, Spotify, chave do Muse, aviso de sem conexão e crítico para a mesa toda. Abre no navegador:
  [`APP_NO_NAVEGADOR.md`](APP_NO_NAVEGADOR.md). Só na web: ficha completa de criatura, mover e apagar cards do Quadro, regras da
  campanha e importar livro; cada tela explica.
- **Privacidade:** o jogador não recebe mais token coberto pela névoa, contagem de conteúdo oculto dos livros nem o custo de
  Humanidade por implante na tela. Ele também não descobre nem aumenta a própria Humanidade salvando números. Mostrar um mapa
  não revela mais NPC oculto. Na Call, a transcrição só escuta com o microfone ligado, e uma queda não religa o microfone.
- **Perda de dado corrigida:** salvar "Dados do mestre" apagava a ficha do inimigo fora do D&D; o dado personalizado sumia ao desfazer;
  ficha antiga podia sobrescrever a nova.
- **Site no celular (390 e 360 px):** Início, Painel, Amigos e Mapa passavam da largura da tela e "Meus dados" ficava fora da barra de baixo.
  As grades agora têm limite de largura, e a barra tem quatro destinos e o botão "Mais".
- **Banco:** `20261229030000`, `20261229050000`, `20261229051000`, `20261229060000` e `20261229061000`. A última só entra depois do
  site novo no ar.

### Verificações

- `pnpm check`, em partes: lint e typecheck sem erro e 1.332 testes, sendo 544 de regras, 375 do banco, 205 do site, 133 de domínio,
  39 de interface, 19 de validação e 17 do app (os primeiros dele, agora dentro do `pnpm check`). Build do site e pacote Android
  (Hermes) passaram. O fingerprint nativo não mudou: não precisa de APK novo, e o `versao.json` fica como está.
- **API pela HTTP:** 16 de 16 no teste ao vivo.
- **Cliques no site compilado, com contas descartáveis:** mestre e jogador em Jogo, Sessão, Quadro, Mapa e Dados; liberar, confirmar,
  cancelar e copiar um bloco; token coberto pela névoa e token oculto ausentes da resposta do jogador; engenhoca do Tormenta20
  em duas abas; "Dados do mestre" sem apagar o inimigo. Em 390 px, 32 telas por conta, sem conteúdo cortado.
- **Revisão final:** barrou a publicação porque liberar a cópia de um card trocava o texto da Revelação original. Corrigido no site,
  na API e no app, com teste.
- **Publicação (2026-12-27):** commit `f4aeaca`. O CI repetiu o `pnpm check` inteiro e passou, a Vercel publicou e a atualização do app
  saiu no runtime `1c5d1f3e` (grupo `e01d2cf5`). As cinco migrações estão aplicadas; `20261229061000` entrou depois do site novo, e as
  222 contagens dos 38 livros conferem com as de antes.
- **Cliques em produção:** token sob a névoa, "Dados do mestre", barra de baixo do celular e Call com duas contas: a prévia aparece, os
  dois entram, e o microfone desligado continua desligado depois de uma queda da internet. Contas de teste apagadas; os dados
  reais ficaram idênticos.
- **Não verificado:** Android de verdade, Safari, microfone físico e Spotify com duas contas Premium.

## 2026-12-23 (veículos) — Imagem, placa e visual do dono

Prompt "Veículos com imagem, placa e ficha". Os itens 1 a 5 e 8 estão feitos, com uma ressalva no 1: as imagens são arte
própria, e não oficiais, até o Gabriel decidir. Os itens 6 e 7 seguem em `PENDENCIAS.md`.

- **Imagem de cada modelo:** a loja mostra o desenho do veículo à esquerda, e tocar amplia. O mesmo desenho aparece na ficha
  quando o dono não enviou foto. Site e app.
- **Nome fixo:** o nome é o do modelo. O apelido é um campo separado e opcional. "Veículo à mão" pede o nome uma vez, ao
  criar.
- **Placa:** sorteada na compra ou na criação e gravada no veículo. "Trocar a placa" mostra o custo antes, desconta do
  dinheiro, sorteia outra e guarda a antiga no histórico. Sem dinheiro, recusa e nada muda.
- **Visual do dono:** cor, emblema da corporação ou gangue, ou descaracterizado. Os números não mudam.
- **Passar para:** o bloco do rodapé saiu; um botão abre a lista de fichas. As regras são as mesmas, sem custo.
- **API:** lê e troca a placa, muda apelido e visual, e recusa mudar o nome, dizendo para usar o apelido.
- **Banco:** `20261228100000`. O gatilho devolve os campos novos que o app antigo apagaria e impede que a placa mude sem a
  troca paga. Nenhuma ficha é alterada pela migração.

### Verificações

- `pnpm check`, em partes: lint e typecheck sem erro e 1.241 testes, sendo 536 de regras, 364 do banco, 156 do site, 127 de
  domínio, 39 de interface e 19 de validação. Build do site passou. O fingerprint nativo não mudou: não precisa de APK novo.
- **API pela HTTP:** 16 de 16 no teste ao vivo, com a migração aplicada.
- **Revisão final:** achou que regravar a ficha inteira pela API, com as notas reescritas, trocaria a placa de um veículo antigo.
  Corrigido antes de publicar, com teste.

- **Clicando de verdade** (site compilado aqui, Supabase de produção, contas `[TESTE]`), 66 verificações: loja 20, placa 12, nome
  e visual 12, transferência 14 (mestre para jogador e jogador para jogador), só leitura e tela de 360 px 8. Algumas falharam
  antes por erro do próprio teste (seletor e estado que sobrou de uma execução interrompida); corrigido o teste, passaram.
- **Dados reais:** os 15 veículos que já existiam ficaram idênticos depois da migração, e as 15 placas das notas são reconhecidas.

- **Sem verificar:** o app num Android de verdade, Safari e microfone.

### Publicação

- Migração `20261228100000` aplicada em 2026-12-23. Commit `3f4bab6`: CI 51281532270 verde, site no ar e atualização do app (OTA)
  publicada, compatível com o APK atual.
- **Refeito na produção:** os cinco roteiros de clique, 66 de 66. Contas de teste apagadas.

**Próximo passo exato:** Gabriel decide as imagens dos veículos e o preço da placa, segue o roteiro de aparelho e responde às
duas decisões da transferência de corpo, em `PENDENCIAS.md`.

## 2026-12-22 (tarde) — Música na Call, Quadro ao vivo, vídeo no Quadro e crítico por sistema

Prompt "22-12-v3", de 17 itens. Os itens 4 a 16 estão feitos; o que depende do Gabriel está em `PENDENCIAS.md`.

- **Quadro ao vivo:** o que outra pessoa ou a API muda aparece sem recarregar, mesmo com o mestre editando. O zoom anda
  mais por giro da roda e segue o cursor.
- **Imagem no grid:** botão direito → "Colocar no grid e mostrar aos jogadores". Também pela API.
- **Voltar:** depois de um botão de ramificação, "Voltar" leva ao bloco ou quadro anterior, na mesma posição e no mesmo
  zoom. Vale para vários pulos seguidos.
- **Vídeo no Quadro:** botão ao lado do PDF, com progresso e cancelar. O card fica só com o mestre e toca para todos pelo
  botão ou pelo botão direito. Apagar o card apaga o arquivo. Também pela API.
- **Quadro e Biblioteca:** o painel não diz mais "sem roteiro" quando há cards, e excluir uma ficha pela Biblioteca
  continua na Biblioteca.
- **Música na Call:** cada pessoa conecta o próprio Spotify Premium, e o mestre toca a caixinha para todos que conectaram.
  "Copiar" continua como reserva. Também pela API. Só funciona depois de ligar o Spotify, em `DEPLOY.md`.
- **Sessão extra:** selo "Extra", sem número e fora da contagem, na tela e na API.
- **Muse:** botão para adicionar a permissão de imagens à chave atual, sem trocar a chave.
- **Dados:** o número só aparece quando o dado para. Crítico e falha seguem o dado de acerto do sistema (d20, ou d10 no
  Cyberpunk RED), nunca o de dano, no mural, na mesa, na ficha e no app. A margem da arma (19–20)
  dispara o efeito para quem rolou, no site e no app; o mural e os outros da mesa ainda só reconhecem o 20.
- **Clima do mapa:** neve, névoa e cinzas entram e saem aos poucos. Só no site: o app não desenha clima.
- **Banco:** `20261226100000`, `20261226110000` e `20261227100000`, aplicadas no projeto CODEXVEIL depois do dry-run.
  `notify-session` publicada de novo.

### Verificações

- As 20 tarefas do `pnpm check` passaram no código final, rodadas em partes: 1.214 testes, sendo 522 de regras, 356 do
  banco, 151 do site, 127 de domínio, 39 de interface e 19 de validação. `pnpm build` passou.
- **API pela HTTP:** 15 de 15 no teste ao vivo. Sem R2 neste PC, o trecho do vídeo só confere a recusa clara; o envio
  de verdade foi conferido na produção.

- **Clicando de verdade** (site compilado aqui, Supabase de produção, contas `[TESTE]`), durante a rodada: Quadro ao vivo,
  zoom e grid 14 de 14; clima 6 de 6; Voltar 12 de 12; crítico por sistema 9 de 9. O vídeo no Quadro passou 15 de 15 com um
  MP4 de verdade, mas com o armazenamento simulado. A música passou 14 de 14 com um Spotify simulado.

- **Repetido no build final:** Voltar 12 de 12, vídeo 15 de 15, crítico 14 de 14 (com o Solo que ignora a falha e a faixa
  cobrindo a janela inteira). O número novo nunca apareceu antes de o dado parar. Neste PC, rolagens antigas reaparecem ao
  abrir a página: o relógio dele está 104 s atrás do banco e o site local mede a hora pelo próprio PC.

- **Corrigido na revisão final:** o salvamento automático podia apagar o que o Muse acabou de gravar, se o mestre saísse do
  quadro naquele instante. Reproduzido clicando antes da correção e refeito depois: ficam os dois cartões.
- **Sem verificar:** o app num Android (telas novas só no lint e no typecheck), Safari, microfone e o Spotify com contas
  reais.

### Publicação

- Commit `8a9843a`: CI 51181451620 verde, site no ar e atualização do app (OTA) publicada.
- **Vídeo de verdade na produção**, pelo R2: Biblioteca 6 de 6 e Quadro 14 de 14. O caso de vídeo da API ao vivo também
  passou.
- **Refeito na produção:** Voltar 12 de 12, crítico do Cyberpunk 8 de 8, dados 3 de 3 e a corrida do salvamento automático
  2 de 2. Um passo do Voltar falhou na primeira vez porque o teste esperou pouco; com mais espera, passou.
- Contas e arquivos de teste apagados. As fichas e os quadros reais que mudaram no período foram editados pelo Muse e por
  uso na tela, não pelos testes.

**Próximo passo exato:** Gabriel adiciona a permissão de imagens à chave do Muse, decide se liga o Spotify, segue o roteiro de
aparelho e responde às duas decisões da transferência de corpo, em `PENDENCIAS.md`.

## 2026-12-22 — PDF no Quadro, grupos com itens e paridade do app

Prompt "21-12-madrugada". Os itens 4 a 11 estão feitos; 1, 2 e 3 dependem do Gabriel (ver `PENDENCIAS.md`).

- **App:** o mestre transfere o corpo (antes e depois, histórico e desfazer) e cria lore do mestre.
- **Biblioteca:** NPCs, Inimigos e Itens usam os mesmos grupos e subgrupos. Cada filtro mostra só o seu tipo e "Todos"
  mostra tudo. Os grupos começam fechados e o que o mestre abre fica aberto durante a sessão. Site e app.
- **NPC ↔ inimigo:** pela tela e pela API, em ficha completa e básica, sem recriar e sem perder grupo ou retrato.
- **PDF no Quadro:** até 20 MB. O botão direito libera ou oculta. O jogador abre em Sessão e na Biblioteca. Apagar
  o card apaga o arquivo. Também pela API.
- **Glitch:** o boneco se deforma mais a cada faixa e, na última, não volta ao normal. O painel do topo segue limpo e
  os títulos das abas falham sem perder a leitura. Efeitos leves param o movimento; desligados, fica só o corpo.
- **Textos:** excluir não mostra mais NEXT_REDIRECT, "Some a permissão" virou "Adicione a permissão", e
  `GET /personagens/:id/corpo` responde a quem pode ler a ficha.
- **Banco:** `20261225100000`, aplicada no projeto CODEXVEIL depois do dry-run. `cleanup-orphans` publicada de novo.

### Verificações

- As 20 tarefas do `pnpm check` passaram, rodadas em partes: 1.164 testes, sendo 522 de regras, 346 do banco, 120 do
  site, 118 de domínio, 39 de interface e 19 de validação. `pnpm build` passou.
- **API pela HTTP:** 14 de 14 no teste ao vivo, com um caso novo para PDF, NPC ↔ inimigo, grupos com itens e corpo.
- **Clicando de verdade** (site compilado aqui, Supabase de produção, contas `[TESTE]`): 14 de 14 na Biblioteca, 13 de 13
  no PDF (recusa de arquivo grande e falso, jogador sem ver nada enquanto oculto, liberar, ocultar, apagar) e a
  transferência de corpo com desfazer.
- **Glitch no site:** conferido por imagem nas faixas 0 a 6, com efeitos completos, leves e desligados.
- **CORS do R2:** testado de novo na produção em 2026-12-22; o navegador ainda é recusado.
- **Sem verificar:** as telas novas do app num Android (passaram só no lint e no typecheck), Safari e microfone.

- **Publicação (commit `c47790b`):** CI 51114140172 verde, Vercel no ar e OTA com runtime `1c5d1f3e…`, o mesmo do APK
  versionCode 4. Na produção, os cliques da Biblioteca (14 de 14), do PDF (13 de 13) e o glitch passaram de novo.
- **Limpeza:** contas, campanha, fichas e arquivos de teste apagados. As 7 campanhas e as 44 fichas reais que existiam
  no começo têm a mesma assinatura; 13 NPCs novos foram criados por uma conta real durante a rodada.

**Próximo passo exato:** Gabriel cola o CORS do R2, segue o roteiro de aparelho e responde às duas decisões da
transferência de corpo, em `PENDENCIAS.md`.

## 2026-12-21 (madrugada) — Transferência de corpo, veículos, lore e subgrupos

Prompt "21-12-noite". Os itens 1 e 4 a 13 estão feitos; 2 e 3 dependem do Gabriel (ver `PENDENCIAS.md`).

- **Transferência de corpo (Cyberpunk, só o mestre, no site e na API):** ficha → aba Personagem. O jogador fica com a
  própria ficha e passa a ter o corpo de uma ficha completa da Biblioteca. A tela mostra antes e depois, guarda o
  histórico e desfaz. Regras em [`CYBERPUNK_RED.md`](CYBERPUNK_RED.md#transferência-de-corpo-receptáculo).
- **Veículos (site, app e API):** aba própria na ficha, compra pelo mercado com desconto do dinheiro, veículo à mão,
  foto e "Passar para" (mestre: NPC ou jogador; jogador: alguém do grupo), sem mexer em dinheiro. Veículos que
  estavam no inventário aparecem na aba sozinhos.
- **Lore e segredos do mestre:** seção em Anotações. O banco só entrega a mestres; o jogador não recebe nem o título.
  Sessão não publicada também não mostra o nome.
- **Sessão:** o botão "Roteiro" abre o Quadro com o roteiro ao lado, pronto para revelar.
- **Biblioteca:** subgrupos (um nível), arrastar o card entre grupo e subgrupo, também fechados. A ficha completa abre
  dentro da campanha, com a aba Biblioteca ativa.
- **Música no Quadro:** caixinha com nome e link; "Copiar" leva `m!p <link ou nome>` para o Discord. Não toca nada.
- **Glitch:** saiu do painel fixo do topo, no site e no app. (Corrigido em 2026-12-22: aqui dizia que saiu também do
  boneco, mas ele continuou.)
- **Banco:** `20261224100000`, aplicada no projeto CODEXVEIL depois do dry-run.

### Verificações

- 20 de 20 tarefas do `pnpm check` passaram, rodadas em partes: 1.148 testes, sendo 522 de regras, 332 do banco, 118
  de domínio, 118 do site, 39 de interface e 19 de validação. Lint com avisos e nenhum erro. `pnpm build` passou.
- **API pela HTTP:** 13 de 13 no teste ao vivo, com um caso novo para corpo, veículos, foto, subgrupo, música e lore.
- **Clicando de verdade** (site compilado aqui, Supabase de produção, contas `[TESTE]`): comprar veículo, pôr foto,
  NPC → jogador, transferir e desfazer o corpo, subgrupo criado, card arrastado para subgrupo aberto e fechado e de
  volta, ficha aberta pela Biblioteca, lore invisível ao jogador em cinco páginas, botão Roteiro e copiar música.
- **Dados reais:** campanhas e fichas idênticas antes e depois da migração.
- **Jogador → jogador:** clicado na tela com um segundo jogador de teste; a foto acompanhou o veículo e o dinheiro não mudou.
- **CORS do R2:** testado de novo na produção; o navegador ainda é recusado antes de enviar.
- **Sem verificar:** as telas do app num Android (a aba Veículos passou só no lint e no typecheck).

- **Publicação (commit `f91f1de`):** CI 50930258034 verde, Vercel no ar e OTA com runtime `1c5d1f3e…`, o mesmo do APK
  versionCode 4. Na produção, clicados: comprar veículo, foto, NPC → jogador, transferir e desfazer o corpo, botão
  Roteiro e a música salva no Quadro.
- **Limpeza:** contas, campanha, fichas e fotos de teste apagadas; dados reais com a mesma assinatura.

**Próximo passo exato:** Gabriel cola o CORS do R2, envia um vídeo curto e segue o roteiro de aparelho em
`PENDENCIAS.md`.

## 2026-12-21 (noite) — Quadro para narrar, Biblioteca, permissão na chave e ícone do app

- **Quadro com tela própria:** aba Quadro da campanha (só o mestre), aberta na sessão em andamento. O canvas de
  um lado e, do outro, o roteiro (ler e liberar), o editor dos blocos ou o elenco; trocar o painel não mexe
  no quadro. Tem "Tela cheia". Os endereços antigos (`/quadros` e `editar?aba=quadro`) levam para lá.
- **Card de personagem no Quadro:** botão Personagem, busca na Biblioteca, card com foto, nome e "Abrir ficha".
  O botão direito libera ou oculta na Biblioteca dos jogadores. **O nome escrito num texto não põe mais
  ninguém no elenco**: conta o card, o bloco de personagem do roteiro e a estrela à mão. O elenco é só do mestre.
- **Bloquear:** botão direito → Bloquear (um ou vários). O bloco não arrasta, não muda de tamanho e não some
  com Delete; arrastar por cima move o quadro. Um cadeado pequeno marca.
- **Quem fala:** o balão pode ser ligado a um NPC ou inimigo e mostra a foto e o nome para o mestre. O jogador
  recebe só o nome escrito e a fala.
- **Biblioteca:** arrastar o cartão muda de grupo, inclusive para grupo recolhido, e o "Mover para" saiu do menu
  dos três pontinhos ("Selecionar várias" continua, para celular e teclado). A busca filtra ao digitar, sem
  ligar para acento, sem Enter e sem recarregar. Livros, criaturas e itens do SRD também filtram ao digitar.
- **Chave do Muse:** "Adicionar permissão" soma permissões a uma chave ativa, sem trocar a chave. A tela avisa
  quando falta a de imagens.
- **Dado do mestre:** Configurações da campanha. Vale nas rolagens dele naquela mesa, no site e no app.
- **Aura do Cyberpunk:** só um contorno fino e, de vez em quando, poucos pixels falhados. Saíram as linhas
  de varredura e a luz azul que subia da borda.
- **Vídeo recusado pelo armazenamento:** a tela mostra o passo a passo do CORS e copia o texto pronto.
- **App:** ícone com o símbolo novo, ícone monocromático (Android 13+) e correções do Expo SDK 57. Pede APK novo.
- **Livro importado:** "Arma a Distancia Embutida" aparece como "Arma à Distância Embutida" (só exibição);
  no catálogo do Cyberpunk, também Micro Vídeo, Boêmio e Ásia Pop.
- **Quadro mais seguro:** uma gravação por vez, e sair da tela logo depois de mexer grava o que faltava.
- **API:** `character`, quem fala e `locked` nos itens do quadro; liberar e ocultar item; o elenco devolve
  `anexado`, `no_roteiro` e `no_quadro` (o campo `citado` saiu).
- **Banco:** `20261223100000` (dado do mestre e permissão na chave), aplicada no projeto do Codexveil depois do
  dry-run, com autorização.

### Verificações

- `pnpm check`: 20 de 20 tarefas (lint com avisos e nenhum erro), 1.131 testes passando: 515 de regras, 323 do
  banco, 118 de domínio, 117 do site, 39 de interface e 19 de validação. `pnpm build` passou. Na primeira vez o
  processo dos testes do banco caiu porque o build rodava junto; sozinho, passou.
- **Clicando de verdade** (site compilado aqui, Supabase de produção, contas e campanha `[TESTE]`): Quadro (aba,
  roteiro ao lado, editor no painel sem remontar o quadro, tela cheia, card, liberar e ver na Biblioteca do
  jogador, bloquear, arrastar por cima, Delete, desbloquear, fala ligada, elenco, gravar ao sair, endereços
  antigos), Biblioteca (busca sem Enter e sem pedir página, arrastar para grupo aberto e recolhido), Livros
  (busca sem Enter, foco no lugar), dado do mestre nas telas do mestre e do jogador, permissão somada à mesma
  chave e aura no card e na capa.
- **API pela HTTP:** 12 de 12 no teste ao vivo, com um caso novo para card, quem fala, elenco, liberar e ocultar.
- **Som da cutscene:** com o som barrado pelo navegador, o vídeo toca mudo, aparece "Tocar para ligar o som" e o
  toque liga o som sem perder a posição. Bloqueio real no Chrome 159 e no Firefox 162; no WebKit 27.2 (motor do
  Safari) o bloqueio foi simulado, porque a versão de teste não bloqueia sozinha. Falta um Safari de verdade.
- `expo install --check`: em dia.
- **Sem verificar:** qualquer coisa num Android de verdade (nenhum aparelho ligado aqui), os efeitos de voz com
  microfone e as listas de criaturas e itens do SRD do D&D na tela (usa o mesmo filtro dos Livros).

- **Publicação (commit `89e07d2`):** CI 50919176841 verde, OTA publicado e Vercel no ar. Na produção, a aba Quadro
  e a busca da Biblioteca funcionaram. O envio de vídeo pelo navegador **ainda é recusado** pelo CORS do R2, e a
  tela mostrou o passo a passo.
- **APK:** versionCode 4, build `aed691fd`, runtime `1c5d1f3e…`, igual ao do OTA. O `versao.json` já aponta para ele,
  e o app antigo passa a pedir a troca. O APK não foi instalado em nenhum aparelho aqui.
- **Limpeza:** as contas e a campanha de teste foram apagadas; as campanhas e fichas reais ficaram idênticas (mesma
  assinatura antes e depois).

**Próximo passo exato:** Gabriel cola o CORS do R2 e envia um vídeo curto; todos instalam o APK novo.

## 2026-12-21 (tarde) — Cutscene, Biblioteca, NPC completo, cromo e ferimento

- **Cutscene em vídeo (Cloudflare R2):** Biblioteca → Vídeos. O mestre arrasta ou escolhe o arquivo
  (MP4 H.264 ou WebM, até 500 MB; 10 GB no total, com o uso da campanha à vista), que vai do navegador
  direto ao bucket privado por endereço assinado, com progresso, cancelar e erros em português. "Tocar
  para todos" abre o vídeo em tela cheia, no mesmo ponto, em qualquer aba da campanha e no app. O
  mestre pausa, continua e encerra para a mesa; o jogador fecha só para si e reabre; no fim, cada um
  volta para onde estava. Som bloqueado pelo navegador vira "Tocar para ligar o som".
- **Humanidade fora dos dados do jogador:** os números saíram da ficha para `character_secrets`, que o
  jogador não lê. A página dele leva só a faixa e a Empatia que ele já vê.
- **Quadro e roteiro:** bloco "Fala de NPC (balão)"; botões de ramificação que levam a outro bloco ou a
  um cartão do Quadro; "NPCs e inimigos desta sessão" (citados no texto ou postos à mão).
- **Biblioteca:** grupos de NPCs e inimigos (menu, arrastar ou selecionar vários), aba Personalizada com
  pastas para ficha, item, mapa, imagem e anotação, zoom do retrato, marcar como morto, trocar NPC ↔
  Inimigo na ficha completa. Voltar da ficha de um NPC cai na Biblioteca daquela campanha.
- **NPC de ficha completa acima dos limites:** STAT até 14, perícia e posto até 10, sem gastar dinheiro,
  direto na criação (tela e API), só para o mestre. A validação do jogador não mudou.
- **Cromo:** classe médica separada e selada; "Slots 0/4" em amarelo que abre os espaços e compra só o que
  cabe; mercado dentro da aba Cromo, por região; mestre põe e tira cromo de NPC pronto (tela e API);
  auditoria dos 96 (em `CYBERPUNK_RED.md`); glitch progressivo no boneco; excluir personagem só em Evolução.
- **Ferimento em toda rolagem:** −2 ou −4 com a conta aberta, e deslocamento reduzido. No mapa, o rastro
  fica vermelho ao passar do limite atual ("4,5 m de 2 m · passou do deslocamento").
- **Guia rápido** do Cyberpunk RED com nove cartões e busca, site e app. O **Tomo** consulta os livros
  importados para responder sobre Cyberpunk RED e O Som das Seis, sem segredo do mestre nem número de
  Humanidade. A abertura do site aparece só no primeiro acesso.
- **Mapa e Jogo:** escolha obrigatória de com ou sem grid, com prévia; mapa em primeiro na aba Mapa;
  painel de Sanidade compacto; "Rolagens desta sessão" com as 5 últimas e Limpar.
- **D&D 5e:** uma frase no topo de cada etapa da criação. **O Som das Seis no app:** rolagens da ficha vão
  ao mural e a imagem do token troca pelo app.
- **Dependências:** `pnpm audit` foi de 42 avisos para nenhum, com o `fingerprint` do app igual (o OTA
  continua chegando). Detalhes em [`DEPLOY.md`](DEPLOY.md).
- **API do Muse:** vídeos, pastas e grupos, estado do NPC, cromo, elenco da sessão, ramificações e balão.
  `showGrid` passou a ser obrigatório ao criar mapa, e o `PATCH` de personagem devolve só versão e data.
- **Banco:** `20261222100000` (Humanidade à parte) e `20261222110000` (pastas, vídeos, ramificações),
  aplicadas no projeto do Codexveil depois do dry-run e de cópia de segurança das 16 fichas.

### Falhas achadas clicando e corrigidas

- O nome do personagem sumia nas gavetas Grupo e Sanidade da aba Jogo em tela estreita.
- A caixinha de dados cobria botões da ficha; agora fica recolhida até alguém rolar.
- Com o relógio do aparelho errado, rolagens antigas rolavam de novo ao abrir a página.
- Rolar várias vezes seguidas quebrava o 3D e atrasava o resultado.
- NPC sem dinheiro travava a loja de cromo do mestre; agora ela já abre sem cobrar.
- A borracha do mapa só aceitava clique; agora também apaga arrastando. A etiqueta de distância não corta
  mais na borda.
- O mapa do corpo contava a opção de dentro do braço como outro braço.
- A API devolvia a Humanidade ao jogador na resposta de salvar a ficha.

### Verificações

- `pnpm check` (1.130 testes, tipos e lint) e `pnpm build` (site e pacote Android/Hermes).
- No Chrome, com cliques de verdade no site compilado, um mestre e um jogador descartáveis: cutscene
  sincronizada (de 0,06 a 0,44 s de diferença; pausada, no mesmo quadro), balão de fala, voltar para a
  Biblioteca, NPC acima dos limites, ferimento na rolagem, slots, Personalizada, Guia rápido, mapa com e sem
  grid, borracha, zoom, tela cheia, crítico só na aba em foco, aura, anéis, pendência clicável e barra lateral.
  O vídeo dessa bateria veio do próprio navegador, porque as chaves do R2 só existem na produção.
- API e dados da página do jogador conferidos ao vivo: nenhum número de Humanidade chega a ele.
- Publicado em `98920c2`: CI 50848720382 verde e OTA `be1a2c3d-7f86-413a-96ac-84f1778e9748`.
- Na produção, com a mesma mesa descartável:
  - R2: gravação com o endereço assinado, prévia, cutscene nos dois (0,08 s de diferença), pausa no mesmo
    quadro, encerrar e apagar (o arquivo passa a responder 404). **O envio pelo navegador foi recusado**: o
    bucket está sem CORS ([`PENDENCIAS.md`](PENDENCIAS.md)). No teste, o arquivo foi gravado por fora dele.
  - Call com duas pessoas e fala gravada no lugar do microfone: seis efeitos de voz medidos no som que chega
    ao jogador, "Ouvir antes de usar" mudo para a mesa, e nenhum controle de mestre na página do jogador.
  - Transcrição: falas do mestre e do jogador reconhecidas pelo Chrome, lidas em ordem pela chave do mestre;
    a chave do jogador recebeu 403.
  - Tomo: respondeu com dados do livro importado para os dois e não entregou o capítulo do mestre ao jogador.
  - API e dados da página do jogador: 16 de 16 testes ao vivo.
- Contas, campanha, imagens e vídeo de teste apagados e conferidos.

## 2026-12-21 — Sessão, Call, API completa, visual, outros sistemas e vincular personagem

- **Vincular personagem existente:** o botão em Grupo → "Adicionar personagem existente" agora vincula
  de verdade (antes só abria a ficha). Confirmação na tela, o personagem aparece no Grupo e em "Meu
  personagem", e dá para desvincular, no site e no app. Lógica em `apps/web/src/lib/character-link.ts`,
  usada também pela API (`POST` e `DELETE /personagens/:id/vincular`).
- **Sessão e Quadro:** botão direito (toque longo ou botão no app) libera e oculta bloco, imagem e NPC
  sem trocar de tela, com confirmação para o que não está marcado. O mestre vê o roteiro inteiro
  sempre; o jogador vê uma lista na ordem em que foi liberado (`session_blocks.revealed_at`). O zoom do
  Quadro e do mapa não rola mais a página.
- **Mapa:** borracha com nome para cada ferramenta de pintar; tela cheia de verdade; abre enquadrado.
- **Crítico:** animação e som só na aba em foco; nas outras o efeito é descartado, sem fila. O mural
  continua igual.
- **Call:** tudo em português, com erro de permissão explicado. Dez efeitos de voz só para o mestre,
  processados no navegador dele, com prévia e volta à voz normal.
- **Cyberpunk RED:** card fixo que acompanha a rolagem; lado do membro na compra e bloqueio de
  duplicata; apelidos no mercado ("acelerador" acha o Sandevistan); ajuste de Humanidade na hora.
- **API do Muse:** envio de imagem, combate completo, transcrição, Humanidade escondida da chave do
  jogador, chave mostrada uma vez só e lista sempre em dia. Guia em [`API.md`](API.md).
- **Visual:** símbolo novo do Codexveil e um para cada sistema, em SVG (`packages/ui/src/symbols.ts`);
  barra lateral que recolhe sem pulo e lembra o estado; auras de campanha por sistema, escolhidas pelo
  mestre; Taverna refeita (Tomo, Campanhas e Amigos); anéis do Tomo em órbita contínua.
- **Tomo:** conhece os sete sistemas e as telas atuais (`lib/tomo-knowledge.ts`), ainda no Gemini.
  Três falhas achadas e corrigidas no caminho: ele recebia a Humanidade secreta quando o jogador
  perguntava, montava ficha de criatura de D&D em qualquer sistema e só criava personagem em três.
- **Abas iguais no site e no app** nos sete sistemas (`packages/rpg-systems/src/sheet-tabs.ts`), na
  campanha e na ficha pessoal. No D&D, "Ajustes" foi para dentro de Personagem.
- **O Som das Seis:** Jogo na frente, retrato em Personagem; bolinhas e "Ajustes do teste" salvam com
  aviso; bônus de ataque com a conta ao lado. No app entraram o texto completo das habilidades, usos por
  sessão, cobertura, mira, item de defesa, Porre, Mãos ao Alto, Teste de Sorte, armas (comprar,
  modificar, consertar), reputação e crimes.
- **D&D 5e:** CA, CD de magia e proficiência no topo da ficha, com "O que são CA, CD e proficiência?";
  salvaguardas na aba Jogo do app, um toque rola.
- **Ordem 2:** exemplo de ficha preenchida, na criação e na aba Ficha (personagem inventada, marcada
  como ilustração e não como regra).
- **Pendência clicável** nos assistentes de página única (Ordem 2, Som das Seis e Triangle), site e app.
- **Next.js 16.4.6** (era 16.4.1), a versão que corrige a vulnerabilidade avisada. Sem mudança de
  código. O aviso do `next dev` mandava rodar um comando próprio e perguntar algo ao usuário: não foi
  seguido; a troca foi feita pelo `pnpm`.
- **Banco:** migrações `20261221100000` (ordem de liberação), `20261221110000` (vincular pela API),
  `20261221120000` (imagens e combate pela API) e `20261221130000` (aura da campanha), todas aplicadas
  no projeto do Codexveil depois do dry-run.

### Verificações

- `pnpm check`: 20 de 20 tarefas, com 1.073 testes (52 ao vivo pulados aqui e rodados à parte).
  `pnpm build`: web e pacote Android (Hermes) gerados.
- **Ao vivo, com o Supabase real e contas temporárias:** banco 36/36; API pela HTTP 11/11 (imagem,
  combate inteiro, transcrição, vincular e desvincular como jogador convidado, Humanidade escondida);
  visão do jogador 5/5 (`apps/web/src/lib/player-view.live.test.ts`).
- **Visão do jogador com segunda conta:** o teste entra no site com a sessão de um jogador e lê o que
  cada página entrega. Confirmado: trecho oculto e nota do mestre não chegam ao navegador; os trechos
  aparecem na ordem em que foram liberados; a Biblioteca
  traz só o NPC liberado, sem o segredo; token oculto não chega; o jogador move o próprio token e não
  move os outros; rolagem secreta do mestre não aparece e a rolagem da ficha vai ao mural; sem painel
  de Sanidade e sem número de Humanidade na tela.
- **Limpeza conferida no banco:** 0 contas, campanhas, personagens e chaves de teste. As campanhas e os
  personagens reais seguem lá.
- **Não verificado:** nenhum clique em navegador nem no Android; a voz da Call com microfone; a página da
  Call com a conta de jogador; a névoa do mapa desenhada na tela. Lista em
  [`PENDENCIAS.md`](PENDENCIAS.md).

## 2026-12-20 (noite) — API do Muse

- **O que é:** chave pessoal para o Muse (ou outro agente) agir na conta do dono pela HTTP em
  `/api/v1`. A chave faz o que o dono faria clicando, nada além. Guia em [`API.md`](API.md);
  segurança em [`SECURITY.md`](SECURITY.md#api-do-muse-2026-12-20).
- **Tela:** Perfil → "Conectar o Muse" (`/perfil/muse`): assistente de 5 passos (permissões, nome e
  validade, chave mostrada uma vez, texto pronto para o Muse, testar conexão) e lista de chaves com
  uso, validade, revogar com confirmação e o registro das ações. App: cartão no Perfil que abre a
  página no site (gerar e revogar ficam só no site).
- **Banco:** migração `20261220120000_muse_api.sql` (aplicada): `api_keys` e `api_audit` com RLS só do
  dono pela sessão normal; uso, bilhetes e idempotência em `private`; o gancho `api_pre_request`
  troca a requisição com bilhete para o papel do dono e confere a permissão por tabela e método.
- **Site:** `apps/web/src/lib/api/` (erros, paginação, autenticação, tabela de rotas, idempotência,
  auditoria) e `app/api/v1/[...rota]/route.ts`. A criação de personagem saiu das ações de cada
  sistema para `lib/character-create/` e é usada pela tela e pela API (mesma validação, mesmos livros
  exigidos).
- **Decisões:** sem OpenAPI nesta rodada (o `API.md` traz cada rota com exemplo; gerar OpenAPI pediria
  descrever os 7 formatos de ficha à mão e mantê-los em dia). Imagens respondem 501 (o Storage não
  passa pelo gancho). Combate só leitura. Ficha de outro jogador sem a Humanidade do Cyberpunk; a do
  próprio dono vem inteira (item 14 do pedido; ver o ponto em aberto em PENDENCIAS).
- **Testes:** chave e tradução de erros (`api-keys.test.ts`, 4); rotas, erros e paginação no site
  (`api.test.ts`, 13); gancho no PGlite (`test/rls/muse-api.test.ts`, 6: bilhete, troca de papel,
  anônimo sem cabeçalho, permissão por chave, hash ilegível, revogação na hora, auditoria);
  invariante de funções públicas com as 4 exceções da API.
- **Teste ao vivo do banco** (Supabase real): 36/36 em 4 arquivos, 11 deles da API (`muse-api`):
  chaves, bilhete, fluxo completo, chave só de leitura recusada ao escrever, chave sem acesso às
  chaves, jogador, isolamento com 404, auditoria, idempotência, chave vencida e revogada, limite.
- **Teste ao vivo pela HTTP** (`apps/web/src/lib/api/api.live.test.ts`, site local `next dev` com o
  Supabase real): 6/6 — campanha, roteiro (liberar e ocultar), NPC liberado, mapa com token e névoa,
  combate vazio, personagem criado pelo miolo do assistente, editado e apagado (ficha com tipo errado
  recusada com 422), auditoria, revogação valendo na hora. Na primeira execução o caso "ficha
  inválida" usava `{ lixo: true }` e foi aceito: o esquema da ficha de Assimilação ignora campo
  desconhecido e completa com o padrão, como na tela; a expectativa do teste é que estava errada.
- **Limpeza conferida no banco** depois dos dois: 0 contas `codexveil-*@example.com`, 0 campanhas
  `[TESTE] Muse`, 0 personagens de teste, 0 chaves, 0 linhas de auditoria, 0 bilhetes, 0 respostas
  guardadas. Dados reais conferidos (Dilúvio Sangrento, O Trem para Lugar Nenhum, Gambiarra, ASTOLFO).
  O personagem `TESTE-VERIFICACAO-20261220-CYBERPUNK` e a campanha
  `TESTE Cyberpunk — campanha com 3 jogadores` **já não existem** no banco: os testes só apagam pelo
  id do que criaram ou pelas contas temporárias, então foram removidos fora deles (provavelmente pela
  tela, já que a conta tem um personagem e uma campanha de Cyberpunk novos desta tarde). Nada foi
  recriado.
- **Não verificado:** a tela `/perfil/muse` e o cartão do app não foram clicados (sem navegador nem
  Android aqui); o "Testar conexão" do assistente foi coberto só pela rota `whoami` no teste HTTP.

## 2026-12-20 (tarde) — Teste completo: ficha, abas fundidas e mercado de cromo

- **Ficha do Cyberpunk:** STATs clicáveis e com nome em português no card fixo; perícias com a conta
  parte a parte; "Próximo teste" alinhado; cartão para toda cibernética com uso; rolagem secreta do
  mestre pela ficha; histórico de rolagens; Sorte separada; dados em 1,8 s; lesão avulsa com os 5 PV.
- **Mercado e cirurgia:** checagem na compra (base, espaço, repetidas, uma speedware por vez, EMP 0),
  instalação incluída e remoção com DV, tempo e membro clonado; lado do membro; busca com plural,
  sinônimos e grupo; prompt de foto em toda peça visível. Lógica em `cyberpunk-red/market.ts`.
- **Mestre:** painel de sanidade na aba Jogo com ajuste por motivo e histórico; vê custo e perigo na
  compra. Jogador continua sem número de Humanidade.
- **Campanha:** Jogo + Mesa do mestre e Sessão + Sessões fundidas (os endereços antigos redirecionam);
  Revelações dentro de Sessão; nova ordem de abas no site e no app; NPC de ficha completa liberável na
  Biblioteca (migração `20261220100000_npc_sheet_release.sql`, aplicada); confirmação antes de pôr um
  segundo token do mesmo personagem; selo "Só você" nas anotações.
- **Outros:** busca em Meus livros; "Voltar à versão" fora da tela.
- **Fora desta rodada:** sidebar, símbolos, auras, Taverna, Tomo, Call, Som das Seis, abas dos outros
  sistemas, D&D no app, exemplo do Ordem 2 (itens 19–22, 24–27, 31–34 em PENDENCIAS).

## Verificações das duas rodadas da noite (2026-12-20)

- `pnpm check`: 20/20 — rpg-systems 471, banco 294 (+36 ao vivo pulados), domain 116, web 65 (+6 ao vivo pulados), ui 37,
  validation 19; lint e tipos sem erro. `pnpm build`: 2/2 (web e Android/Hermes).
- `supabase db push --dry-run` mostrou só `20261220100000` e `20261220120000`, no projeto
  `ityfhobhpjzhlkgvjhfb`; antes de aplicar, a migração da API rodou numa transação desfeita com
  conferências; depois de aplicar, o `authenticator` tem `pgrst.db_pre_request=public.api_pre_request`.
- Durante o teste, o `next dev` parou uma vez para recomendar atualizar o Next.js (aviso de
  vulnerabilidade) e gerou um `apps/web/AGENTS.md`; o arquivo foi apagado e a atualização não foi
  feita nesta rodada (ver PROXIMOS_PASSOS).

## 2026-12-20 — Rodada de jogabilidade (Cyberpunk RED, app e correções)

- **Ficha do Cyberpunk (site e app):** card fixo com STATs atuais, dinheiro, PV, SP, Sorte,
  Iniciativa com a conta e "como você se sente" (Humanidade em número só para o mestre); glitch só no
  card, por faixa, respeitando os efeitos do perfil; aba Personagem em cartões recolhíveis lembrados
  por personagem; Evolução aberta pelos Pontos de Melhoria; foto (e token no site) na ficha; cartão de
  speedware na aba Jogo (Sandevistan liga/desliga e conta rodadas; Kerenzikov sempre ligado); terapia
  que desconta 500/1.000eb e recusa sem dinheiro; ajuste manual da Humanidade atual e máxima pelo
  mestre, com motivo e registro. Perícias do site em colunas, sem vãos.
- **App:** procura atualização ao abrir e ao voltar ao app e oferece reiniciar (o aparelho do teste
  estava no pacote de 19/12: por isso o avatar antigo e a região "Moda"); Taverna no topo das telas
  internas, flutuando só nas abas principais; tema do Cyberpunk em `ListRow`, `Segmented` e textos,
  sem piscar em fantasia ao abrir a campanha.
- **Correções:** Chip de Memória duplicado (o de equipamento vira "avulso"); "Sdispositivo"; link
  para Meus livros no corpo da criação do Tormenta20; "nível" fora dos textos gerais de novo
  personagem; origem, idioma e Lifepath coerentes na criação, na ficha e no servidor; bordas do mapa
  do corpo; linha do mestre com −4 de borgware; faixas de Humanidade para EMP baixa; doc do par.
  Furtividade do Colossal: nenhum livro importado traz o número (busca no banco), segue sem ajuste.
- **Imagens:** as 6 que faltavam; 96 de 96 cyberwares do livro com imagem (conferido no banco).
- **Teste ao vivo:** "cena e anotações" corrigido (anotações só individuais; o banco recusa `gm` e
  `members`); limpeza que não engole erro, apaga a campanha antes das contas e confere no fim;
  `noteSchema` só aceita `author`.
- **Verificações:** `pnpm check` 20/20 (rpg-systems 460, banco 284 + 25 ao vivo pulados, domain 116,
  web 52, ui 37, validation 19; lint sem erros), com o app sem `.expo/types`; `pnpm build` 2/2 (web e
  Android/Hermes). Teste ao vivo: 25/25 em 3 arquivos contra o Supabase real; depois, 0 contas
  `codexveil-live-*`, 0 campanhas `[TESTE]`, 0 salas de teste, e o personagem
  `TESTE-VERIFICACAO-20261220-CYBERPUNK` mantido. Sem migração (o registro de ajustes da Humanidade
  fica dentro da ficha).
- **Não verificado:** nada foi clicado no navegador nem num Android; o glitch, o card fixo, a Taverna
  no topo e a atualização automática do app precisam de conferência do responsável.

## 2026-12-20 — Imagens de cromo e foto do personagem (Cyberpunk RED)

- **Imagens:** 90 dos 96 cyberwares do livro importado com arte própria (pacote
  `codexveil-cromos-completo`), no site em `public/cyberpunk/cromos/<chave>.webp`; o app busca do
  site, com a miniatura da categoria enquanto carrega ou sem internet. Aparecem na aba Cromo e nas
  lojas da ficha e da criação. Os 6 itens sem imagem, as 6 imagens sem item e os nomes casados pelo
  sentido estão em [`CYBERPUNK_RED.md`](CYBERPUNK_RED.md).
- **Foto do personagem:** prompt padrão do Cyberpunk (aba Personagem e fim da criação) com os
  implantes visíveis; prompt rápido para pôr (ao instalar) ou tirar (ao remover) um cromo visível da
  foto atual, com copiar e a imagem do implante. Cromo interno ou neural não gera prompt. Site e app.
- **Testes:** 4 novos no pacote (sem prompt para cromo interno, pôr e tirar, prompt padrão sem
  Humanidade) e 1 no site (cada chave tem o arquivo e não sobra arquivo).
- **Verificações:** `pnpm check` 20/20 (rpg-systems 452, banco 284 + 25 ao vivo pulados, domain 116,
  web 52, ui 37, validation 19), com o app sem `.expo/types`; `pnpm build` 2/2 (web e
  Android/Hermes). Sem migração e sem mudança no banco: o teste ao vivo não foi rodado nesta rodada.
- **Não verificado:** as telas no navegador e num Android, e o carregamento das imagens do site no
  app (depende do site publicado).

## 2026-12-20 — Refino do Cyberpunk e check-up dos sistemas

- **Cyberpunk RED:** origem e idioma em listas fechadas (fichas antigas mantêm o texto); Lifepath sem
  "Em branco", com "Rolar o que falta" e perguntas sem resposta respondidas pela ficha; aba Cromo nova
  (avatar original, rótulos com linhas até a região, miniaturas por categoria, "Tudo", contagem
  explicada); ficha nas mesmas 7 abas no site e no app (`CP_SHEET_TABS`), cabeçalho enxuto, terapia e
  testes rápidos na aba Jogo, mercado fechado até abrir; "nível" fora do personagem; faixas de
  Humanidade recalibradas com folga de 20 (personagem novo sem sintoma; tabela antes e depois em
  [`CYBERPUNK_RED.md`](CYBERPUNK_RED.md)); mapa do corpo corrigido, com testes.
- **App:** tema próprio do Cyberpunk nas 9 telas da campanha (tipografia, cartões, linha neon,
  Biblioteca com Contatos/Inimigos/Equipamento).
- **Tormenta20:** Furtividade por tamanho (Minúsculo +5, Pequeno +2, Grande −2, Enorme −5), pelo texto
  de tamanho do livro importado. A Defesa do golem Grande já estava certa: o −1 vem da Destreza da
  raça; tamanho não muda a Defesa. Link para Meus livros e "atributo = modificador" nos dois.
- **Check-up dos sistemas:** `help.ts` em Tormenta20, Triangle Agency, Ordem 2, Som das Seis,
  Assimilação e D&D 5e, lido pelo site e pelo app. Som das Seis no app com a mesma criação do site
  (descrições antes de escolher, loja, arma e montaria, `sdsApplyCart`); Triangle com ARC, GQ e
  Qualidades explicadas; Ordem 2 com passo a passo, descrição das perícias e RA; Som das Seis com
  Bêbada igual nos dois, Juíza definida e ranking das mãos no Duelo; Assimilação com aptidões, Cabo de
  Guerra e legenda dos símbolos; D&D 5e com atributos, modificador e salvaguarda. Seletor de sistema
  com descrição no site (`SYSTEM_DESCRIPTIONS`, a mesma do app).
- **Verificações:** `pnpm check` 20/20 (rpg-systems 448, banco 284 + 25 ao vivo pulados, domain 116,
  web 51, ui 37, validation 19), com lint e tipos do app sem `.expo/types`, como no CI; `pnpm build`
  2/2 (web e Android/Hermes).
- **Ao vivo:** 24/25. Passaram `party` e `character-images`. Em `supabase.live.test.ts` falhou 1 teste
  que esta rodada não toca (o pacote do banco e as migrações não mudaram): "cena e anotações" está
  desatualizado em relação ao esquema (a nota criada fere `campaign_notes_individual`) e numa das
  execuções a inclusão na cena foi recusada pela RLS sem se repetir depois. Como o teste para no meio,
  a campanha não é apagada e o mestre de teste ficava no banco: as 4 campanhas e 4 contas que sobraram
  das minhas execuções foram apagadas à mão, e a contagem final deu 0 contas, campanhas, personagens,
  arquivos e perfis de teste.
- **Não verificado:** as telas no navegador e num Android.

## 2026-12-19 — Cyberpunk para iniciantes, cromo no corpo, Humanidade oculta e fotos no Som das Seis

- **Cyberpunk RED para iniciantes:** textos de ajuda com palavras próprias num lugar só
  (`packages/rpg-systems/src/cyberpunk-red/help.ts`), lidos pelo site e pelo app. Assistente reescrito
  nos dois: glossário, método recomendado, papel explicado, STATs com nome, escala, sugestão por papel e
  o que geram; perícias com descrição e total rolado; habilidade do papel explicada com anotações
  guiadas; equipamento com eurodólares, dano, munição, essenciais e alertas; Lifepath em grupos com
  sorteio por campo; revisão com resumo e contas. Ficha com termos do combate, conta do ataque e da
  Iniciativa e motivo dos botões travados. Detalhes em [`CYBERPUNK_RED.md`](CYBERPUNK_RED.md).
- **Erro corrigido:** a habilidade do Solo contava pontos e mostrava níveis; Deflexão 1 + Reação 1 +
  Ponto fraco 1 (4 pontos pelos custos) travava em "falta distribuir". Agora a tela escolhe níveis, a
  validação usa a mesma conta (`abilityBudget`) e há contador.
- **Aba Chrome:** silhueta original com o cromo por região, tocar mostra o que é e o estado.
- **Humanidade oculta do jogador** no site e no app: frases por faixa no lugar dos números; rolagens de
  Humanidade do jogador ficam fora do mural; o mestre da campanha vê números, custo por peça e Perder e
  Recuperar.
- **Som das Seis:** foto da personagem na criação e na ficha (aba Retrato no site; topo da ficha no app)
  e foto da montaria na aba Montaria e bolsa, com trocar e remover. Usa o mesmo armazenamento, limites e
  permissões do retrato dos outros sistemas (o `PortraitCard` do site ganhou o modo de outra imagem).
  Excluir o personagem apaga a pasta inteira de imagens dele. Sem migração.
- **Testes:** 10 novos de ajuda do Cyberpunk (incluindo a conta da habilidade); 4 ao vivo de fotos
  (`character-images.live.test.ts`: enviar, ler, estranho sem leitura, envio e troca, trocar, remover,
  excluir com limpeza): 4/4. Limpeza conferida no banco: 0 contas, perfis e personagens de teste e 0
  arquivos de personagem sem dono.
- **Verificações:** `pnpm check` 20/20 (rpg-systems 441, banco 284 + 25 ao vivo pulados, domain 116,
  web 51, ui 37, validation 19); `pnpm build` 2/2 (web e Android/Hermes); lint e tipos do app também
  sem `.expo/types`, como no CI.
- **Não verificado:** as telas no navegador e num Android; a leitura da foto da montaria pelo mestre e
  pelo grupo (vale pela política de leitura já existente, não foi testada ao vivo).

## 2026-12-19 — CI da main, ajustes do Modo Festa, tema Cyberpunk e Golem

- **CI da main:** a run 50354310545 (`d8a2767`) falhou no lint do app: `as Href` em
  `apps/mobile/src/app/(app)/(tabs)/index.tsx` é desnecessário no CI, que não tem os tipos de rota
  gerados em `.expo/types` (ficam fora do git). A rota foi para uma constante `partyHref`; o lint
  passou também com `.expo/types` fora do lugar, como no CI.
- **Modo Festa:**
  - o botão "Começar" diz por que está travado (falta 1 jogador pelo código ou herói);
  - a sala encerrada pode ser apagada pelo mestre no site e no app (`party_delete_room`);
  - a cena escrita antes de começar volta depois de recarregar;
  - a sala "TESTE Modo Festa — apagar", da conta do responsável e encerrada, foi apagada.
- **Abertura do site:** aparece só na primeira visita do navegador e respeita o efeito "leve" ou
  "reduzido" do perfil.
- **Excluir campanha:** o aviso agora reflete o resultado real (antes, um duplo clique ou o retorno da
  exclusão podia mostrar "sem permissão" com a campanha já apagada).
- **Cyberpunk RED:** tipografia e cartões próprios nas telas da campanha no site; a Biblioteca fala
  "Inimigo" e "item, implante ou chip". STATs com nome e explicação, linhas do modelo do papel e o
  texto da habilidade do papel vindo do livro importado (site e app).
- **Golem desperto:** a etapa de Origem some para a raça (o livro importado diz "Você não tem direito
  a escolher uma origem, mas recebe um poder geral a sua escolha"). O −1 na Defesa **não é regra**: o
  livro importado diz só "Grande. Destreza –1.", e o tamanho no Tormenta20 mexe em Furtividade e
  manobras, não na Defesa.
- **Banco:** `20261219100000_party_delete_room.sql`, aplicada depois do dry-run que listou só ela.
- **Testes:** 11 no PGlite do Modo Festa e 10 ao vivo (`party.live.test.ts`), incluindo apagar sala,
  mestre sozinho e excluir campanha. Limpeza conferida: 0 contas, perfis, salas e campanhas de teste.
- **Verificações:** `pnpm check` 20/20 (rpg-systems 431, banco 284 + 21 ao vivo pulados, domain 116,
  web 51, ui 37, validation 19) e `pnpm build` 2/2 (web e Android/Hermes).
- **Não verificado:** as telas no navegador e num Android.

## 2026-12-18 — Modo Festa

- **RPG de grupo rápido:** o mestre cria a sala no site e conduz pela tela grande; os jogadores entram
  pelo app com um código de 5 caracteres, escolhem um de 8 heróis originais, escrevem a ação, votam
  na melhor e veem o d20, os PV e os pontos ao vivo. Site também serve de reserva para o jogador.
- **Loop no servidor:** lobby → cena → escrevendo → votando → revelando → resultado, com empate
  decidido pelo mestre, ação ofensiva ocultável e combate com 8 cartas (4 de apoio, 4 de defesa).
- **Banco:** `20261218100000_party_mode.sql`, com 5 tabelas só de leitura pela RLS e 20 funções que
  conferem papel, fase e prazo. Ação e voto alheios só aparecem na revelação.
- **Testes:** 10 no PGlite (dois usuários pela API, prazo, empate, ocultação, combate, sala encerrada
  e 8 jogadores em 4 rodadas), 4 das regras e 7 ao vivo contra o Supabase real (`party.live.test.ts`):
  8 jogadores, dois usuários pela API direta, Realtime, empate, combate e sala encerrada. Passaram
  todos; as 10 contas temporárias foram apagadas e a consulta depois mostrou 0 contas de teste e 0 salas.
- **Migração aplicada** em produção em 2026-12-18, depois do dry-run que listou só ela: 5 tabelas, 20
  funções e `party_rooms` no Realtime.
- **Não verificado:** a partida com contas reais no navegador e num Android.
- **Verificações:** `pnpm check` 20/20 (domain 116, banco 283 + 18 ao vivo pulados, rpg-systems 428,
  web 51, ui 37, validation 19) e `pnpm build` 2/2 (web e Android/Hermes). O dry-run listou só a
  migração desta rodada, no projeto CODEXVEIL.
- Regras, cartas e números em [`MODO_FESTA.md`](MODO_FESTA.md).

## 2026-12-17 — Cyberpunk RED

- **Sétimo sistema**, no site e no app: criação nos três métodos do livro, ficha (Jogo, Perícias, Chrome, NET,
  Equipamento e Evolução), regras de campanha, inimigos, leitor do livro e tema neon próprio.
- **Nada do livro no repositório:** o extrator `scripts/books/cyberpunk_red.py` gera o pacote a partir do
  PDF e cada pessoa importa o seu. Sem o livro, a criação não abre.
- **Pacote gerado e conferido:** 945 entradas aceitas pelo leitor. Com ele, os 10 papéis montam ficha válida
  nos três métodos e os 377 itens da loja são comprados sem erro (ensaio local, fora do repositório).
- **Mesmo código de mesa nas duas telas** (`play.ts`): teste, ataque, munição, lesão, loja e terapia.
- **Banco:** `20261217100000_cyberpunk_red.sql` registra o sistema e os tipos de entrada; o capítulo do
  mestre só é lido por mestres, com teste. O dry-run listou só ela.
- **Verificações:** `pnpm check` 20/20 (rpg-systems 428, banco 273 + 11 ao vivo pulados, domain 112,
  web 51, ui 37, validation 19) e `pnpm build` 2/2 (web e Android/Hermes).
- **Não verificado:** telas no navegador e num Android, e o livro importado no Supabase real.
- Regras da casa e limites em [`CYBERPUNK_RED.md`](CYBERPUNK_RED.md).

## 2026-12-17 — Moreau e Kallyanach: escolhas da raça

- **Mesma causa do Golem desperto:** os exemplares importados de Ameaças de Arton não traziam as opções
  de forma estruturada. O leitor do Tormenta20 (versão 3) as monta a partir do texto do próprio livro;
  cada exemplar se corrige sozinho na próxima visita do dono.
- **Moreau:** 12 heranças, cada uma com atributo, deslocamento e tamanho próprios, mais +1 em dois
  atributos. As habilidades de herança que estavam soltas na raça saíram da lista geral.
- **Kallyanach:** +2 em um atributo ou +1 em dois, e duas das seis bênçãos.
- **Ficha (site e app):** o cartão que troca as escolhas do Golem agora serve a qualquer raça com opções
  no livro, inclusive as que pedem mais de uma.
- **Bônus automáticos:** Escamas Elementais (+2 na Defesa), Crocodilo (+1 na Defesa, +2 em
  Furtividade) e as perícias fixas das heranças da Coruja, Serpente, Coelho, Gato, Leão e Morcego.
- **Continuam só como texto:** armas naturais, magias concedidas, voo e escalada, reduções de dano e as
  duas perícias à escolha da Raposa.
- **Ensaio** com cópias de leitura dos dois exemplares reais: 12 heranças, 2 bônus e 6 bênçãos nos dois.
- **Verificações:** `pnpm check` 20/20 (rpg-systems 396) e `pnpm build` 2/2 (web e Android/Hermes).
- **Não verificado:** as telas no navegador e num Android, e a atualização do livro no Supabase real.
- Sem migração. Nenhuma ficha em produção usa essas raças.

## 2026-12-16 — Golem desperto: chassi, fonte de energia e tamanho

- **Causa:** não foi regressão da rodada de 2026-12-10 (`cb07838`). O assistente sempre soube pedir as
  escolhas, mas elas vêm do livro, e nenhum dos dois exemplares de Ameaças de Arton em produção as
  tinha. Num, o arquivo foi gerado antes de o campo existir; no outro, o leitor da época não conhecia
  o campo e o descartou na importação. O teste antigo passava porque usava um livro fictício já com as
  opções.
- **Correção no leitor** (`tormenta20/books/golem.ts`): as opções são montadas a partir da regra que já
  está no texto do livro importado pela pessoa. O leitor do Tormenta20 passou para a versão 2, então
  cada livro se corrige sozinho na próxima visita do dono, sem reimportar. É o primeiro uso real da
  atualização automática.
- **Criação (site e app):** pede chassi, fonte e tamanho (e o elemento, na fonte Elemental) e bloqueia
  as combinações proibidas. Essa parte já existia e agora recebe as opções.
- **Ficha (site e app):** cartão novo que mostra e troca as escolhas. Antes de confirmar, mostra o que
  muda em atributos, Defesa, deslocamento, tamanho e PV. Trocar devolve os bônus da opção anterior.
- **Fonte Sagrada:** a regra está no livro. A ficha pede uma magia divina de 1º círculo, com Sabedoria.
- **Continuam só como texto na ficha:** imunidades, reduções de dano, o jato da fonte Vapor, a cópia de
  habilidades do chassi de Espelhos e o desconto de 1 PM ao reaprender a magia da fonte Sagrada.
- **Aviso de atualização sem ruído:** entradas que só ganhariam um campo novo vazio não contam mais
  como corrigidas.
- **Ensaio com os livros reais**, copiados por leitura para um banco em memória e apagados depois: nos
  dois exemplares de Ameaças de Arton só o Golem desperto mudou (8 chassis, 4 fontes, 3 tamanhos), e
  voltar a versão restaurou o conteúdo exato. Os três exemplares do livro básico não mudaram.
- **`cleanup-orphans`:** versão 4 no ar. Um teste novo exclui uma conta e confirma que só os arquivos
  dela viram órfãos; os da conta ativa ficam, mesmo antigos. Em produção ainda não há nenhum arquivo
  original guardado, então a função não tem o que apagar.
- **Teste ao vivo do responsável (site, 16/12):** Meus livros carregou com 11 livros na versão 1 e um
  Golem desperto de teste nasceu com 20/20 PV. O "Golem sem vida" não se reproduziu nessa conta; a
  causa continua não confirmada.
- **Verificações:** `pnpm check` 20/20 (rpg-systems 391, banco 271 + 11 ao vivo pulados, domain 112,
  web 51, ui 36, validation 19) e `pnpm build` 2/2 (web e Android/Hermes).
- **Não verificado:** as telas no navegador e num Android, e a atualização do livro no Supabase real.
- Sem migração e sem mudança nativa. Nenhuma ficha foi alterada; não há fichas de Golem desperto em
  produção.

Próximo passo exato: abrir o site com a conta dona de Ameaças de Arton, ver o aviso de livro
atualizado, criar um Golem desperto de teste (tentando Carne com Vapor), conferir os números e apagar.

## 2026-12-16 — Livros atualizados sem reimportar e brecha de escrita corrigida

- **O que mudou:** o livro importado guarda o arquivo original na área privada da conta, é
  reprocessado quando o leitor do sistema melhora e recebe erratas só com dados, sem texto do livro.
  Há histórico e volta de versão em Meus livros. Vale para D&D, Tormenta20, Assimilação, Triangle
  Agency e Ordem 2. Desenho em
  [`ARCHITECTURE.md`](ARCHITECTURE.md#atualização-automática-dos-livros-2026-12-16).
- **Brecha de segurança corrigida antes da publicação:** livros idênticos dividem o mesmo conteúdo no
  banco, e o dono da cópia guardada tinha permissão de escrita direta nela. Uma pessoa podia, pela
  API, mudar o que outra lia. Agora o cliente só envia entradas durante a importação do próprio
  livro; não altera, não apaga e não reabre um livro pronto. As mudanças passam pelas funções do
  banco, que separam o conteúdo antes. O teste com duas pessoas (`book-dedupe.test.ts`) falha sem a
  correção e passa com ela. Não foi investigado se a brecha chegou a ser usada.
- **Produção:** em 2026-12-16 o dry-run listou só `20261216100000_book_updates.sql`, aplicada no projeto
  CODEXVEIL antes do código. Contagem e hash de 36 livros, 16.351 entradas, 17 fichas e 11 campanhas
  ficaram iguais antes e depois. As permissões novas foram conferidas no banco real, só por leitura.
- **Verificações:** `pnpm check` 20/20 (rpg-systems 377, banco 269 + 11 ao vivo pulados, domain 112,
  web 51, ui 36, validation 19) e `pnpm build` 2/2 (web e Android/Hermes). Antes de juntar com o
  `main` atual, os pacotes locais de t20-jda, phb-2014, xgte e tcoe passaram num banco em memória:
  reprocessar não mudou nada, e a volta restaurou o conteúdo exato.
- **Nada muda sozinho nos livros já importados por enquanto:** todos estão na versão 1 do leitor, que
  é a atual, e nenhuma errata foi publicada.
- **Golem com 1 PV:** a causa provável é o leitor gravar 1 PV quando a vida falta no arquivo. **Não
  está confirmada nem resolvida.** Nos pacotes locais os Golems têm a vida certa. Se Gabriel ainda vir
  o erro, é preciso investigar o arquivo importado por essa pessoa.
- **Não verificado:** importar, atualizar e voltar versão no navegador, no Supabase real (Storage e
  limites de tempo) e num Android.
- **Função `cleanup-orphans`:** publicada em 2026-12-16 (versão 4). A chamada em modo "Só contar"
  respondeu sem erro, com 0 arquivos órfãos nos dois buckets. A remoção de um arquivo de
  `book-sources` ainda não foi exercitada em produção.

Próximo passo exato: importar um livro de teste no site com duas contas, conferir Meus livros e
apagar o teste.

## 2026-12-11 — Reteste do Som das Seis e duelo, loja e montaria no app (B1)

- **Banner de faroeste em todas as telas:** o cabeçalho da campanha não recebia o sistema (o
  `systemId` tinha ido só para o ramo com capa enviada). Agora o pôr do sol aparece no cabeçalho,
  na prévia da capa em Configurações, na prévia ao criar a campanha e no cartão do app
  (`CampaignScene`), além do cartão e do painel do site.
- **Dano do Revólver:** conferido na tabela de armas do livro (p. 36): Revólver 1d6 perto e longe.
  O pacote, o assistente (que copia `weapon.damage` do pacote), a ficha, a bolsa e o app mostram
  1d6. Não achei "2d6" para o Revólver em nenhuma tela; na mesma tabela, a linha de baixo é a
  Escopeta (2d6 perto / 1d6 longe). As 14 armas do pacote batem com o livro (preço, munição,
  recarga e dano). Um teste fixa a tabela do livro.
- **B1 no app:**
  - aba **Duelo** com o poker Texas Hold'em: cartas do oponente, da mesa e as suas; Cartas de Sina
    trocáveis; puxar a quarta e a quinta, revelar, resultado com as mãos, correr do duelo;
  - **loja** na bolsa: busca pelo nome, preço e "Comprar" desligado quando falta dinheiro;
  - **montar a montaria:** ter ou não, nome e tipo, Potência e Vigor (até 3 pontos) e rolar a vida
    (1d6+6 por Vigor).
  - As regras saíram do site para o pacote e valem nos dois: `buyShopItem`, `addEquipment`,
    `sdsShopItems`, `setMountPoints`, `rollMountLife`, `startDuel`, `swapDuelCard` e
    `advanceDuel`. A aba Fronteira continua só no site.
- Sem migração e sem mudança nativa: vai por atualização automática.
- Verificações: `pnpm check` 20/20 (rpg-systems 374, banco 258 + 11 pulados, domain 112, web 51,
  ui 36, validation 19) e `pnpm build` 2/2 (web e Android/Hermes). Nada visto no navegador nem num Android.

Próximo passo exato: teste num Android real com o roteiro de `PENDENCIAS.md` (com o responsável).

## 2026-12-11 — Correções do teste ao vivo de O Som das Seis, mapa do mestre e APK antigo

- **Excluir personagem:** a ficha do Som das Seis ganhou o cartão "Excluir personagem" (site e
  app), com a mesma confirmação dos outros sistemas. No app, o cartão também passou a existir nas
  fichas de Assimilação, Ordem 2 e Triangle (antes só D&D e Tormenta20 tinham).
- **Personagem de teste apagado:** "TESTE SOM SEIS apagar" (Som das Seis, nível 1) foi apagado
  direto no banco de produção em 2026-12-11, depois de conferir que era da conta do responsável,
  sem campanha e criado às 13:55 UTC do mesmo dia. Nada mais foi mexido.
- **Bolsa:** lista as armas (as mesmas do Combate, com dano e tambor) e os itens, lendo da ficha,
  sem copiar (`sdsPossessions`). Site e app.
- **Compras acima do dinheiro:** no assistente do site, uma compra que passaria dos $150 não entra
  e aparece o aviso na hora (`sdsCartChangeAllowed`); na loja da ficha, o botão "Comprar" fica
  desligado quando falta dinheiro (`sdsCanAfford`). No app não há loja (vem na Parte B).
- **Rolagem de PV:** já era pendência do assistente quando Físico ≥ 1 ("Role 1d6+2 de PV…") e
  bloqueava o botão; com Físico 0 o PV é fixo (6) e não há rolagem. Ganhou teste.
- **Carta de Sina:** "Refazer: {último teste}" refaz o mesmo teste (antecedente, alvo e Forçar)
  e mostra o resultado; "Reduzir 1d6 do meu dano" devolve o valor ao PV
  (`fateReduceDamage`); "Para uma companheira" gasta a carta e mostra o valor. Site e app.
- **Banner de faroeste:** campanhas do Som das Seis sem capa ganham uma cena própria (pôr do sol,
  mesas do deserto, poeira, cactos e cerca de madeira), gerada pelo nome
  (`frontierSceneSvg` em `packages/ui/src/scene.ts`), no banner, no cartão e no painel. O crédito
  deixou de repetir o nome do sistema.
- **Origem dos bônus:** a criação (site) e o cabeçalho da ficha (site e app) mostram a composição,
  por exemplo "Iniciativa 3 = 1 base + Coragem 1 + Paranoid 1" (`sdsDerivedBreakdown`).
- **Bêbada no site:** o −1 nos testes de Antecedente agora vale no site como já valia no app.
- **Troca de mapa numa segunda aba (B2):** causa achada no código. A tela do mapa do jogador segue
  o mapa ativo ao vivo; a do mestre fica no mapa escolhido, e a lista dela só era relida por ações
  da própria aba. Numa segunda aba do mestre a troca nunca aparecia. Agora, quando o mapa da tela
  deixa de ser o ativo por ação de outra aba ou aparelho, a lista é relida e a tela passa ao novo
  mapa ativo. Não conferido no navegador.
- **APK antigo:** o APK atual (versionCode 3, build `5101c342`, runtime `266cb7cf…`) tem o mesmo
  runtime das atualizações publicadas hoje, conferido com `eas build:list` e `eas update:list`.
  Para a próxima mudança nativa, o site publica `/app/versao.json` com o runtime do APK atual; o
  app compara com o seu e, se for outro, pede para baixar o APK novo (com o link do build).
- Sem migração e sem mudança nativa: vai por atualização automática.
- Verificações: `pnpm check` 20/20 sem cache (rpg-systems 369, banco 258 + 11 pulados, domain 112,
  web 51, ui 36, validation 19) e `pnpm build` 2/2 (web e Android/Hermes). Nada visto no navegador nem num Android.

Próximo passo exato: Parte B1 (duelo, loja e montaria do Som das Seis no app), depois o teste num
Android real com o roteiro de `PENDENCIAS.md`.

## 2026-12-11 — Efeitos do jogador no app (fase 4 do "APK liso")

- **Momentos da mesa no app** (`components/campaign/table-moments.tsx`), montados uma vez na raiz do
  app, para jogadores em campanha ativa: valem nas telas da campanha e na ficha de um personagem
  dela.
  - "Sua vez!" quando o turno chega ao personagem; troca de cena com o nome do mapa.
  - Capítulo da sessão com "Anteriormente…" quando o mestre começa uma sessão.
  - Revelação nova do mestre, com imagem e atalho para Revelações.
  - Aviso de personagem caído com o lembrete de regra do sistema (agora também em O Som das Seis).
  - Borda vermelha pulsando com PV crítico (até 25%).
- **Ampulheta do turno** no resumo do turno do app: barra que esvazia em 1 minuto e o tempo
  corrido.
- **Dano e cura flutuantes** na barra de vida do app (`ui/health-bar.tsx`): ficha D&D, Tormenta20,
  O Som das Seis e o grupo da campanha.
- **Interruptor de efeitos no Perfil do app** (Automático, Todos, Leves, Desligados), o mesmo campo
  do site. No celular, Automático vale como Leves. Desligados ou "reduzir movimento" do Android:
  os avisos aparecem parados, sem dano flutuante e sem pulsar.
- **Regras puras em um só lugar:** `isHpCritical`, `startedChapter` e `effectsLevelFor` saíram do
  site para `packages/domain/src/table-moments.ts`; o site reexporta (os testes do site seguem
  passando).
- **Correção que já existia:** em O Som das Seis, o PV mora na ficha e a trilha de vida não
  acompanhava, então o grupo, o mestre e os avisos de "caiu" e PV crítico viam o valor da criação.
  Agora a ficha (site e app) espelha o PV na trilha `hp` ao salvar (`mirrorHealthResource`).
- Sem migração e sem mudança nativa: vai por atualização automática do app.
- Verificações: `pnpm check` 20/20 (rpg-systems 362, banco 258 + 11 pulados, domain 112, web 51,
  ui 34, validation 19) e `pnpm build` 2/2 (web e Android/Hermes). Nada visto num Android nem no navegador.
- Não reproduzido: a troca de mapa que não chegava numa segunda aba; precisa de duas contas.

Próximo passo exato: fase 5, teste num Android real com duas contas, sistema a sistema (com o
responsável).

## 2026-12-11 — Fichas do app em paridade (fase 3 do "APK liso")

- **O Som das Seis no app, com abas:**
  - **Jogo:** PV, rolagem da morte, Fortunate Son (uma vez no combate), descanso no mato e na cama,
    testes com alvo e Forçar, ataques gastando a munição do tambor, recarga, confirmação de crítico
    e de falha crítica com as tabelas, e "Fim do combate" (renova usos e rola a quebra das armas
    modificadas e do item de defesa).
  - **Sina:** puxar Carta de Sina (máx. 2 por sessão), usar para refazer teste ou reduzir 1d6 de
    dano, e "Fim da sessão".
  - **Evolução:** as 5 perguntas de XP mais as extras da campanha, subir de nível com o XP por
    nível da campanha, gastar o ponto de atributo (Físico rola 1d6+2 de PV) e aprender a habilidade
    nova (com manobra quando repetível).
  - **Montaria e bolsa:** vida, Fidelidade 0–4 com os efeitos, gastar e receber dinheiro, anotar e
    tirar itens.
  - **Ficha:** habilidades, Tormento, reputação, recompensa, crimes e duelos fugidos.
  - Tudo usa as regras do pacote `som-das-seis`; nenhuma regra foi duplicada no app. Ficam no site:
    duelo de poker, catálogo de compras com preços e montar a montaria.
- **Assimilação no app:** o equipamento passou a ser editável (`equipment-editor.tsx`): escolher um
  dos 9 pacotes iniciais, anotar e tirar itens com Escassez 0–6, marcar Artefato e a origem, com os
  avisos do teto de Escassez da campanha (`assimilacaoStartingEquipmentIssues`).
- **Triangle no app:** selo fixo "CAOS +N" na última rolagem (Tempo e Burnout já existiam).
- **Ordem 2:** selo fixo "PAVOR N" no app. As três fases do turno aparecem para o jogador no app, e
  o Dado de Pavor de cada agente que o jogador pode ver chega a ele no site e no app (o resumo do
  turno agora carrega o grupo pela RLS, ao vivo).
- Sem migração e sem mudança nativa: vai por atualização automática do app. Sem testes novos: as
  telas só chamam regras do pacote que já têm testes.
- Verificações: `pnpm check` 20/20 (rpg-systems 362, banco 258 + 11 pulados, domain 112, web 51,
  ui 34, validation 19) e `pnpm build` 2/2 (web e Android/Hermes). Nada visto no navegador nem num Android.

Próximo passo exato: fase 4 (efeitos do jogador no app com o interruptor de efeitos; troca de mapa
ao vivo, a reproduzir com duas contas).

## 2026-12-11 — App para a sessão presencial (fase 2 do "APK liso")

- **Criar campanha pelo app com escolha de sistema:** os 6 sistemas aparecem para escolher. D&D
  mantém o editor de regras da mesa; nos outros, a campanha nasce com as regras padrão do sistema
  (`defaultCampaignRules()`), ajustáveis depois no site. O Som das Seis mostra o aviso de
  consentimento e o crédito a Ramon Mineiro.
- **Convite:** quem entra numa campanha nova pelo convite no app vai direto para a criação de
  personagem dessa campanha, e o assistente segue o sistema dela. Quem já era membro continua indo
  para a campanha.
- **Dados por sistema (site e app):** o painel nasce no dado do sistema e as perícias tocadas
  montam "1dX+bônus" com o dado certo: d20 no D&D e no Tormenta20, 6d4 no Triangle e d6 em O Som
  das Seis. Ordem 2 e Assimilação rolam conjuntos que a ficha monta; o painel começa no d6 em vez
  de um d20 que eles não usam. Em O Som das Seis, o painel lista os Antecedentes (e, no site, os
  Atributos) com os pontos da ficha. Regra única em `systemDiceDefaults`
  (`packages/rpg-systems/src/skill-bonuses.ts`); teste `skill-bonuses.test.ts`: 2 casos.
- Sem migração e sem mudança nativa: vai por atualização automática do app.
- Verificações: `pnpm check` 20/20 (rpg-systems 362, banco 258 + 11 pulados, domain 112, web 51,
  ui 34, validation 19) e `pnpm build` 2/2 (web e Android/Hermes). Nada visto no navegador nem num Android.

Próximo passo exato: fase 3 (paridade das fichas no app: O Som das Seis completo, equipamento
editável no Assimilação, selos e fases do Triangle e do Ordem 2, Dado de Pavor chegando ao
jogador).

## 2026-12-11 — O Som das Seis publicado (com o app)

- Sexto sistema: módulo `packages/rpg-systems/src/som-das-seis` (dados do livro sob CC BY-SA 4.0,
  crédito a Ramon Mineiro), assistente de criação, ficha web com abas (testes, combate com tambor
  do revólver, Cartas de Sina, habilidades, montaria e bolsa, XP e reputação, duelo de poker), aba
  Fronteira da Juíza e O Trem das Onze. Detalhes e regras da casa em
  [`SOM_DAS_SEIS.md`](SOM_DAS_SEIS.md).
- App Android: criação (atributos, PV 1d6+2 por Físico, Antecedentes 4 + Intelecto ou 5 conforme a
  campanha, máximo 2 no 1º nível, 2 habilidades com manobra, Tormento d6 × d6) e ficha para jogar
  (PV, bêbado, testes de Antecedente com alvo e Forçar a Rolagem, testes de Atributo, ataques com
  dano das armas e desarmado, leitura de habilidades, Cartas de Sina, equipamento e montaria).
  Compras, armas com munição, montaria, Cartas de Sina para puxar, duelo e subida de nível
  continuam no site. Arquivos: `apps/mobile/src/components/som-das-seis/`.
- App Android, Triangle Agency: o assistente do app gravava Relacionamentos e Habilidades Anômalas
  com nome vazio (a ficha depois não abriria). Agora as linhas sem nome saem e contam como
  pendência antes do envio, com o aviso de obrigatório, como no site.
- Site: tema de faroeste no banner das campanhas de O Som das Seis.
- Migração `20261210130000_som_das_seis.sql`: o dry-run listou só ela; aplicada no projeto
  CODEXVEIL em 2026-12-11.
- Verificações: `pnpm check --force` 20/20 (rpg-systems 360 testes, banco 258 aprovados e 11 ao
  vivo pulados, domain 112, web 51, ui 34, validation 19) e `pnpm build` 2/2 (web e
  Android/Hermes). Nada foi conferido no navegador nem num Android.

Próximo passo exato: conferir no navegador e no Android o assistente e a ficha; depois, a fase 2
do pedido de "APK liso" (criar campanha pelo app com escolha de sistema, convite levando ao
assistente certo, dados nascendo no dado do sistema).

## 2026-11-19 — Quinze auras recentes inativadas

- Deus do Sol, Tarrasque, Sans, Hollow Knight, Doutor Destino, Zoro, Buraco Negro, Fullmetal
  Alchemist, Tung Tung Tung Sahur, Homem-Aranha, Akatsuki, Hisoka, Valorant, League of Legends e
  Mario Bros. permanecem visíveis no seletor, apagadas, desabilitadas e marcadas como “Em breve”.
- A lista ativa compartilhada impede novas seleções e concessões. A migração
  `20261119100000_inactivate_recent_dice_auras.sql` removeu essas auras dos dados padrão, dados
  salvos e concessões existentes, e passou a recusá-las no banco inclusive para criadores.
- O dry-run listou somente essa migração; ela foi aplicada no projeto CODEXVEIL.
- Verificações: `pnpm check` passou nas 20 tarefas (banco: 256 testes aprovados e 11 testes ao
  vivo pulados; warnings preexistentes no lint); `pnpm build` passou nas 2 tarefas (web e
  Android/Hermes); `git diff --check` passou. A primeira execução de `pnpm check` foi bloqueada
  pelo sandbox do Windows ao varrer o perfil; a repetição autorizada passou.

Próximo passo exato: recriar esses quinze temas antes de removê-los da lista “Em breve”.

## 2026-11-17 — Revisão cinematográfica das auras

- Auditoria visual e de código comparou as auras recentes com Olho Cósmico, Cthulhu, Glitch,
  Tarrasque e Deus do Sol. O defeito confirmado era estrutural: quatro assets novos eram fundos
  opacos e as cenas dependiam principalmente de zoom sobre uma imagem pronta.
- Akatsuki, Hisoka, Valorant e League ganharam novos recortes PNG com transparência real. As artes
  anteriores foram preservadas e os novos arquivos usam o sufixo `-v2`.
- Homem-Aranha, Akatsuki, Hisoka, Valorant, League e Mario foram reconstruídos como animações em
  atos: cenário, entrada do personagem, preparação do golpe, impacto e dissipação são camadas
  independentes executadas no canvas.
- Deus do Sol, Tarrasque, Sans, Hollow Knight, Doutor Destino, Zoro, Buraco Negro, Fullmetal e
  Tung Tung Tung Sahur preservam a base anterior, mas agora recebem ações adicionais realmente
  animadas, como golpes, projéteis, escudos, cortes e ondas de choque.
- O desenho sonoro dos seis temas novos foi sincronizado com os novos marcos temporais; frequências
  aleatórias na sequência Akatsuki foram substituídas por uma progressão determinística.
- Verificações desta revisão: `pnpm check` passou nas 20 tarefas (banco: 256 testes aprovados e 11
  testes ao vivo pulados); `pnpm build` passou nas 2 tarefas (web e Android/Hermes); typecheck web
  e `git diff --check` passaram. A inspeção no navegador não pôde ser executada porque o host de
  automação visual estava indisponível.
- Publicação: revisão enviada a `origin/main` no commit `1f3f1c1`; o push acionou Vercel, CI e OTA.

Próximo passo exato: conferir as quinze animações em “Meus dados” na produção e ajustar qualquer
problema visual encontrado.

## 2026-11-17 — Seis novas auras temáticas

- **Homem-Aranha:** crítico com balanço, teias e sentido de perigo; falha-meme dos dois heróis
  apontando um para o outro e presos na própria teia.
- **Akatsuki:** lua vermelha, corvos, genjutsu e ondas gravitacionais; falha com a máscara espiral
  tonta depois de tropeçar na capa.
- **Hisoka:** cartas cortantes e fios elásticos de aura; falha com castelo de cartas desabando e o
  texto preso no chiclete.
- **Valorant:** ataque aéreo com cinco lâminas e detonação; falha por flash própria e desarme
  perdido em `0.01`.
- **League of Legends:** Barão, Nexus e disputa de objetivo; falha em que o objetivo fica com um
  ponto de vida e é roubado.
- **Mario Bros.:** cena original em canvas com blocos, cano, moedas e estrela; falha-meme com
  carapaça azul antes da bandeira.
- As cinco artes raster ficam em `apps/web/public/efeitos/auras/`; Mario usa apenas canvas para
  evitar um asset incompleto após a geração ter sido recusada.
- Banco: `20261117110000_dice_auras_six_more.sql` amplia as duas constraints de aura sem alterar
  as regras de criador/concessão. O dry-run listou somente essa migração, que foi aplicada no
  projeto CODEXVEIL.
- Verificações: `pnpm check` passou nas 20 tarefas (banco: 256 testes aprovados e 11 testes ao vivo
  pulados); `pnpm build` passou nas 2 tarefas (web e Android/Hermes); typecheck web e
  `git diff --check` passaram. A primeira execução de check/build foi bloqueada pelas permissões
  do sandbox do Windows e a repetição autorizada passou.
- Inspeção visual: não executada; as cenas e os sons ainda precisam ser conferidos em “Meus
  dados” depois da publicação.
- Publicação: commit `260a0fb` enviado a `origin/main`; o push acionou Vercel, CI e OTA.

Próximo passo exato: conferir as doze cenas e seus sons em “Meus dados” na produção.

## 2026-11-17 — Auras com arte gerada e tema Sans

- **Deus do Sol:** Gear 5 em primeiro plano, com arte transparente gerada para o projeto,
  entrada elástica, fumaça branca, tambores e texto quicando.
- **Tarrasque:** criatura completa, com anatomia, carapaça e chifres legíveis, entrando em carga
  sobre o cenário de lava, tremores e ondas do urro.
- **Sans:** ossos e magia azul no dado; crítico com arena escura, ossos, olho aceso e disparo de
  energia; falha-meme em que ele dorme e deixa a tentativa passar. O áudio é uma composição
  chiptune original de batalha, sem copiar a melodia de uma música existente.
- **Hollow Knight:** duelo do Cavaleiro contra Nightmare King Grimm no crítico; máscara vazia e
  silenciosa após a Radiância na falha.
- **Doutor Destino:** trono, runas verdes e tecnologia arcana no crítico; Doombot de lata dando
  curto e perdendo a máscara na falha.
- **Zoro:** Santoryu com três cortes e Haki do Rei no crítico; na falha, perde-se com o mapa de
  cabeça para baixo e sai pelo lado errado.
- **Buraco Negro:** disco de acreção, lente gravitacional e estrelas engolidas no crítico; na
  falha, um microburaco negro só consegue roubar uma bolacha antes de evaporar.
- **Fullmetal Alchemist:** transmutação dourada, automail, mãos e lanças de pedra no crítico; na
  falha, a troca equivalente produz uma estátua minúscula ao lado de uma régua.
- **Tung Tung Tung Sahur:** três pancadas de bastão com “TUNG!” e ondas de choque crescentes no
  crítico; na falha, acorda atrasado, quebra o bastão e bate numa panela minúscula.
- Assets: `public/efeitos/auras/deus-do-sol.png`, `tarrasque.png`, `sans.png`,
  `hollow-knight.png`, `doutor-destino.png`, `zoro.png`, `fullmetal.png` e
  `tung-tung-sahur.png`.
- Banco: migração `20261117100000_dice_aura_sans.sql` conferida em dry-run (era a única pendente)
  e aplicada no projeto CODEXVEIL.
- Verificações: `pnpm check` concluiu as 20 tarefas (banco: 256 testes aprovados e 11 testes ao
  vivo pulados); `pnpm build` passou nas 2 tarefas (web e Android); typecheck web e
  `git diff --check` passaram.
- Inspeção visual: não executada. O helper nativo da skill de controle do Windows estava
  indisponível mesmo após reinicialização; as cenas e os sons precisam ser vistos em “Meus
  dados” depois da publicação.

Próximo passo exato: conferir as novas cenas e sons em “Meus dados” na produção.

> Documento de retomada. Última atualização: **2026-12-10 (Habilidades Anômalas do Triangle obrigatórias).**

**2026-12-10 (Habilidades Anômalas do Triangle obrigatórias):**

- Reteste ao vivo de `a1aa10e`: os Relacionamentos obrigatórios funcionaram (texto, asteriscos, pendência antes do envio e criação com os 3 nomes). O teste achou o mesmo problema nas Habilidades Anômalas: sem nome, o botão habilitava e o envio falhava com "anomalousAbilities 1: nome está vazio…".
- Correção: as Habilidades Anômalas sem nome agora são tratadas como as linhas em branco dos Relacionamentos (descartadas antes da conferência, no assistente e no servidor). A pendência "Registre as 3 Habilidades Anômalas." aparece antes do envio, os nomes têm asterisco, a seção diz que é obrigatório e o erro do servidor diz "Habilidade Anômala N". Teste novo em `sheet-errors.test.ts` (6 casos no arquivo). Só essas duas listas começam com linhas em branco no assistente.
- Verificações: `pnpm check` 20/20 e `pnpm build` 2/2. Não testado no navegador depois da correção.

**2026-12-10 (relacionamentos do Triangle obrigatórios):**

- Reteste ao vivo de `0602860`: sair na aba Jogo com combate, campanhas mestradas em "Novo personagem" e selos fixos de pavor e Caos funcionaram. O agente Triangle sem relacionamentos travou com "Ainda há pendências: Registre os 3 Relacionamentos.", contradizendo o texto "Opcional" posto na rodada anterior.
- Correção: o texto estava errado. A regra de criação (`creationIssues`) exige 3 Relacionamentos. O assistente agora diz que dar nome aos 3 é obrigatório, marca os campos com asterisco e confere as pendências já sem as linhas em branco, então o aviso aparece antes do envio e o botão fica bloqueado. Teste novo em `sheet-errors.test.ts` (5 casos no arquivo).
- Verificações: `pnpm check` 20/20 e `pnpm build` 2/2. Não testado no navegador depois da correção.

**2026-12-10 (correções do reteste ao vivo):**

- Reteste do responsável em produção (`f88a27a`): pavor, Caos, ampulheta em barra, temas e exclusão de personagem funcionaram no navegador.
- **Sair na aba Jogo com combate ao vivo dava "Algo deu errado":** causa encontrada no código. O botão encerrava a sessão no navegador e depois chamava uma ação do servidor; sem os cookies, essa ação ia para a página atual, que é privada, e o proxy a redirecionava para o login, quebrando a ação. Agora a saída é só no navegador: fecha os canais ao vivo, encerra a sessão e recarrega a página inicial do zero (`lib/sign-out.ts`; a ação `signOutAction` saiu). Teste `sign-out.test.ts`: 2 casos (ordem das etapas e saída mesmo com a rede falhando). Falta repetir no navegador.
- **Triangle exigia os 3 relacionamentos sem avisar:** o assistente começa com 3 linhas em branco e a ficha exige nome em cada relacionamento. Agora linhas sem nome são descartadas no servidor, e o assistente diz que os relacionamentos são opcionais na criação. Ordem 2, Triangle e Assimilação passaram a dizer qual campo falhou ("Confira Relacionamento 2: nome…") em vez de só "dados inválidos" (`lib/sheet-errors.ts`; teste: 4 casos).
- **Campanha recém-criada fora de "Numa campanha":** não era cache. A lista só mostra campanhas em que a pessoa é jogadora; a campanha de teste era mestrada pela própria conta. Agora as campanhas mestradas aparecem abaixo, com atalho para criar um NPC com ficha completa (`lib/new-character-campaigns.ts`; teste: 2 casos).
- **Troca de mapa numa segunda aba:** não reproduzido (sem navegador nesta rodada). A página do mapa assina `session_maps` da campanha e recarrega ao voltar para a aba. Pendente de reprodução com duas abas e com duas contas.
- **Selos fixos:** o último teste do Ordem 2 mostra "PAVOR N" quando o pavor anulou dados, e a última rolagem do Triangle mostra "CAOS +N", para quem chegou depois da animação.
- **Teste dos efeitos de jogador (pendente):** capítulo, troca de cena e PV crítico só aparecem para jogadores. Procedimento: (1) uma conta descartável com e-mail acessível cria uma campanha e convida a conta do responsável; (2) o responsável entra como jogador, cria um personagem e abre qualquer aba da campanha; (3) o mestre publica uma sessão com resumo, cria outra e muda para "Em andamento" → capítulo com "Anteriormente…"; (4) o mestre troca o mapa ativo → névoa com o nome do mapa; (5) o mestre baixa o PV do personagem para até 25% → borda vermelha pulsando; (6) apagar a campanha e a conta descartável.
- **Conta descartável:** `teste.mestre.descartavel@gmail.com` está no Auth de produção, sem confirmação, sem personagens e sem campanhas (consulta só de leitura). Apagada do Auth de produção a pedido do responsável.
- Verificações: `pnpm check` 20/20 (web 49 testes) e `pnpm build` 2/2. Nada testado no navegador depois destas correções.

**2026-12-10 (reteste ao vivo dos efeitos e correções):**

- Teste ao vivo do responsável (produção, commit `c9055e4`): fogueira funcionou; ampulheta e temas parciais; pavor (Ordem 2) e selo de Caos (Triangle) não apareceram; capítulo, troca de cena e PV crítico sem verificar (precisam de uma conta de jogador; esses três só aparecem para jogadores, não para o mestre).
- Pavor e Caos: o código chama os efeitos no lugar certo e usa o mesmo mecanismo da fogueira, que funcionou. A causa mais provável é o teste ter começado antes de a Vercel terminar a publicação (commit às 14:34, teste a partir das 14:39); não deu para confirmar o horário da publicação, porque a CLI da Vercel está sem login. Falta retestar.
- Ampulheta: o ícone antigo era pequeno demais para se ver esvaziar. Agora é uma barra que esvazia em 1 minuto, com o ícone virando a cada 15 s. O contador continua mostrando o tempo corrido.
- Temas: os fundos ficaram mais fortes e o banner ganhou a cor do sistema na borda e no brilho (Ordem 2 dessaturado, Assimilação esverdeado), porque Tormenta20, Ordem 2 e Assimilação usavam o mesmo banner.
- Bug novo corrigido: as fichas de Ordem 2 e Triangle Agency não tinham "Excluir personagem". Agora o dono vê o cartão de exclusão abaixo da ficha (`character-sheet.tsx`). D&D, Tormenta20 e Assimilação já tinham.
- Limpeza a pedido do responsável: "TESTE Agente Pavor" (Ordem 2) e "TESTE Agente Caos" (Triangle), sem campanha, apagados direto no banco de produção.
- Troca de cena numa segunda aba do mesmo usuário só apareceu ao recarregar: não reproduzido. A página do mapa já assina `session_maps` ao vivo e recarrega ao voltar para a aba; falta repetir o teste com uma conta de jogador.
- Verificações: `pnpm check` 20/20 e `pnpm build` 2/2. Nada visto no navegador depois destas correções.

**2026-12-10 (imersão da mesa, só visual):**

- **PV crítico:** com o próprio personagem acima de 0 e até 25% do PV máximo, a borda da tela pulsa em vermelho, em qualquer aba da campanha (`lib/table-moments.ts` `isHpCritical`).
- **Capítulo da sessão:** quando o mestre muda uma sessão publicada para "Em andamento", o jogador vê "Capítulo N", o título e, em "Anteriormente…", o resumo da última sessão que tem resumo (`startedChapter`). Sessão não publicada não abre o capítulo, porque o jogador não a enxerga.
- **Troca de cena:** quando o mestre troca o mapa ativo, a tela escurece com névoa e mostra o nome do mapa por cerca de 3 s.
- **Ampulheta do turno:** no quadro de turno, uma ampulheta esvazia em 1 minuto e o tempo corrido aparece ("1:12 neste turno"). É só lembrete: o tempo é contado no navegador de quem vê e nada acontece quando acaba.
- **Dado de Pavor (Ordem 2):** quando o pavor anula algum dado do teste, a tela pisca, distorce e escurece com "PAVOR N".
- **Caos (Triangle Agency):** cada rolagem que gera Caos mostra o selo vermelho "CAOS +N — A AGÊNCIA AGRADECE" no canto.
- **Descanso (D&D):** descanso curto ou longo mostra uma fogueira com brasas subindo.
- **Temas por sistema:** cada campanha ganha um fundo próprio atrás das páginas: dourado (D&D), vermelho (Tormenta20), linhas de estática e vermelho escuro (Ordem 2), faixa vermelha corporativa (Triangle) e manchas orgânicas (Assimilação). As cores do texto não mudam.
- **Preferência de efeitos:** com "Leves" (padrão no celular) os efeitos ficam curtos e sem partículas, tremor ou chamas dançando; com "Desligados" ou "reduzir movimento" no sistema os efeitos de tela (pavor, Caos, fogueira) não aparecem e o resto fica parado.
- Arquivos: `components/effects/screen-fx.ts`, `components/campaigns/table-moments.tsx`, `components/campaigns/turn-status.tsx`, estilos no fim de `app/globals.css`, `data-system` no layout da campanha. Teste `lib/table-moments.test.ts`: 7 casos.
- Sem migração, sem mudança nativa, sem regra, cálculo ou permissão nova. O app não mudou.
- Verificações: `pnpm check` 20/20 (web 41 testes) e `pnpm build` 2/2. Nada visto no navegador nem no Android.
- Ficou para depois: som ambiente e música (precisam de arquivos de áudio e mudo por jogador), reações rápidas (precisam de canal ao vivo novo), prévia de área de efeito e rastro de movimento no mapa, dano flutuante sobre o token, noite e amanhecer (precisam de migração), mapa vivo, diário da campanha, molduras por classe, carta de loot, NPC com expressão, apresentação do jogador e modo teatro do mestre, e o resumo pelo Tomo (o capítulo usa o resumo que o mestre escreveu).

**2026-12-10 (2ª rodada de pendências, sem commit):**

Fontes: pacotes importados na pasta de trabalho local (`t20-ameacas.book.json`, `triangle-agency.book.json`, `assimilacao-rpg.book.json`) e o texto dos playtests do Ordem 2. Quando a internet divergiu do pacote, valeu o pacote.

- **Golem (Tormenta20).**
  - O pacote de Ameaças de Arton (p. 134) confirma as proibições: Carne não pode ter fonte Elemental de água ou fogo nem Vapor; Gelo Eterno não pode ter Elemental de fogo nem Vapor. O assistente bloqueia todas, com a mensagem (`t20GolemComboError`).
  - O pacote tem uma quarta fonte, Sagrada, que a wiki não lista.
  - O elemento da fonte Elemental não vem estruturado no pacote. Virou a escolha "Elemento da fonte" no assistente, para o Golem básico e para o desperto com fonte Elemental.
  - "Propósito de Criação" agora pede o poder geral no assistente, no site e no app. A ficha grava a habilidade e o poder com os mesmos rótulos que fecham a escolha pendente.
  - Teste `golem-choices.test.ts`: 5 casos, com todas as combinações de chassi × fonte × elemento.
  - Fichas antigas não foram alteradas.
- **Triangle Agency** (Manual do Agente de Campo, p. 33–39 e 123).
  - O Caos da jogada é um por dado sem 3 mais um por Burnout, e pode passar de 6. O "Caos 8" do teste estava certo.
  - Triscendência são três 3s antes de qualquer ajuste: sucesso sem Caos, mesmo com Burnout. Antes o código marcava a Triscendência e deixava o resultado como falha; corrigido.
  - Três 3s formados com GQs não são Triscendência, mas não geram Caos (já era assim).
  - A ficha explica de onde veio o Caos da jogada.
  - Tempo: 30 unidades na carreira. Gastar marca uma caixa do medidor e rasura a última caixa vazia dos outros dois. Agora há botões no site e no app, com o saldo, e o gasto para em 30.
  - O teto de GQ por Qualidade é 9, como o esquema já tinha.
  - Não existe Reserva de Caos acumulada da campanha; ficou como pendência, porque exige uma coluna nova.
  - Testes em `rules.test.ts`: +4.
- **Ordem 2.**
  - O Beta cita o patamar na tabela de lesões (p. 22: +1 por patamar acima de iniciante), mas nenhum dos playtests diz qual nível corresponde a qual patamar. O campo fica, a tela diz que o mestre define, e nenhuma tabela foi inventada.
  - Combate em fases: a Mesa do mestre mostra as três fases e o botão "Próxima fase" (depois de corpo a corpo vem uma nova rodada), com o Dado de Pavor de cada agente. Os jogadores veem a mesma fase no resumo do turno, ao vivo. Migração `20261210120000_encounter_phase.sql` (aplicada em produção); teste de RLS: o mestre muda a fase, o jogador vê e não muda, fase 3 é recusada. Teste de `ordem2NextPhase`.
  - Equilíbrio, fechaduras e ajuda continuam só no motor.
  - A Beta 1.1 depende do PDF que você vai mandar.
- **Assimilação** (livro base, p. 90 e 94). A ficha ganhou a aba Equipamento, com:
  - os nove pacotes iniciais;
  - os itens com nível de Escassez de 0 a 6;
  - a origem de cada item (pacote, extra da criação ou obtido em jogo);
  - o aviso quando os extras passam de três comuns ou um Artefato, ou do teto de Escassez da campanha.

  No app o equipamento só aparece para leitura. O teto não bloqueia: é um aviso, porque o livro deixa o mestre substituir os itens. Teste `equipment.test.ts`: 2 casos.

- **Duelismo (D&D):** o ataque ganhou o campo Empunhadura (uma mão, duas mãos, outra arma na outra mão), no site e no app. O +2 só vale numa mão e sem outra arma. Testes: espada longa com duas mãos não ganha o bônus; numa mão com escudo, ganha. Ataques antigos ficam como "uma mão".
- **Contagens de livros:** a causa foi confirmada no banco de produção, com uma consulta só de leitura.
  - A aba Livros da campanha "O Trem para Lugar Nenhum" usa os exemplares do dono da campanha, importados de uma versão anterior: o Livro do Jogador tem 350 magias gravadas e o Manual dos Monstros, 428 monstros.
  - "Meus livros" mostra o exemplar de quem vê, da versão atual, com 363 e 429.
  - Não é duplicata nem filtro. A tela agora diz a diferença exata ("13 magias a menos") e que o dono precisa reimportar o livro.
  - Teste `book-counts.test.ts`: 2 casos.
- **Link da sessão:** não foi reproduzido, porque não houve navegador. A rota está correta. Hipótese: a página da sessão é pesada, e o carregador da campanha não aparece ao ir da lista para a sessão. Acrescentei `sessoes/[sessionId]/loading.tsx`. Falta confirmar no navegador.
- **Exaustão:** ficou no cliente, documentada no código (`takeCharacterRest`). Mover para o RPC faria um app ainda sem a atualização baixar dois níveis num descanso.
- **Perfil:** salvar o perfil não volta mais a densidade para o padrão, e também não apaga a arte e o som próprios das auras, que eram apagados antes (`mergeProfilePreferences`; teste: 2 casos).
- **Verificações:** `pnpm check` 20/20 (rpg-systems 328, banco 258 + 11 pulados, domain 112, ui 34, web 34, validation 19) e `pnpm build` 2/2. Nada visto no navegador nem no Android.

**2026-12-10 (efeitos visuais e itens da verificação):**

- Preferência "Efeitos visuais" no Perfil, com quatro opções: Automático (todos no computador, leves no celular, abaixo de 640 px), Todos, Leves (sem clima no mapa nem faíscas) e Desligados. O "reduzir movimento" do sistema continua desligando tudo. A preferência já existia no esquema (`preferences.motion`), mas não tinha seletor, e salvar o perfil a voltava para o padrão. Agora fica no `<html data-motion>` e numa cópia no navegador, que a abertura lê antes de carregar (`apps/web/src/lib/motion.ts`, teste `motion.test.ts`: 3 casos).
- Dano e cura: o número sobe da barra de vida (vermelho no dano, verde na cura) e a barra pisca. Vale na barra compartilhada (ficha D&D, grupo da campanha, rastreador de combate, painel do mestre) e na barra de PV da ficha do Tormenta20 (`components/characters/hp-change.tsx`). Abrir a ficha não mostra número.
- P0.5 no app: editar a Constituição na ficha Tormenta20 do celular ajusta o PV máximo da ficha e da trilha de PV, pela mesma regra do site (`t20HitPointsAfterConstitution`).
- Golems antigos com deslocamento 3 m: sem reparo automático, porque mexeria em fichas reais. Correção manual em "Ajustar números".
- P1.8 Exaustão: conferido que o site e o app já baixam 1 nível no descanso longo (o cliente chama o RPC e depois ajusta a condição). A operação não é atômica; ficou como está.
- Sem migração e sem mudança nativa.
- Verificações: `pnpm check` 20/20 e `pnpm build` 2/2. Nada visto no navegador nem no Android.

**2026-12-09 (abertura cinematográfica):**

- Ao abrir o site, uma abertura de cerca de 5,6 s: faixas de cinema, brasas subindo, círculo mágico com runas desenhado na tela, um d20 que cai e crava 20, clarão com onda de choque e o título CODEXVEIL letra a letra com o lema "Toda lenda começa com uma rolagem".
- Aparece uma vez por sessão do navegador (`sessionStorage`); um script no `<head>` a esconde antes da pintura quando já foi vista ou quando o sistema pede movimento reduzido, sem piscar.
- Pular: botão "Pular abertura", clique em qualquer lugar, Esc, Enter ou Espaço.
- Arquivos: `apps/web/src/components/brand/cinematic-intro.tsx`, estilos `cinema-*` em `globals.css`, montada no `app/layout.tsx`.
- Verificações: `pnpm check` 20/20 e `pnpm build` 2/2. Abertura não vista no navegador.

**2026-12-09 (efeitos da mesa):**

- Turno: o anel do token da vez pulsa e solta uma onda no mapa; o jogador vê "Sua vez!" em qualquer aba da campanha.
- Condições no token: Invisível translúcido, Envenenado esverdeado, Caído deitado, Paralisado/Atordoado/Petrificado acinzentados, Inconsciente apagado, Amedrontado tremendo, Concentrado pulsando.
- Clima: o mestre escolhe Chuva, Tempestade (com relâmpagos), Neve, Neblina ou Cinzas no mapa. Nova coluna `session_maps.weather` (migração `20261209100000_map_weather.sql`, aplicada em produção depois do dry-run). Teste de RLS: o mestre altera, o jogador vê e não altera, valor inválido é recusado.
- Revelações: quando o mestre revela algo, o pergaminho se desenrola para o jogador, com imagem e texto.
- Personagem caído (0 PV): a tela escurece, o coração bate e aparece o lembrete da regra do sistema.
- Subida de nível (D&D e T20): clarão dourado, faíscas e o resumo do que ganhou.
- Movimento reduzido no sistema desliga as animações; o clima some nesse caso.
- Fora do escopo: o app (mapa e ficha do celular) ainda não tem esses efeitos.
- Verificações: `pnpm check` 20/20 (web +2 testes, mapa +1 RLS) e `pnpm build` 2/2. Efeitos não vistos no navegador.

**2026-12-09 (continuação da auditoria, sem commit):**

- P1.1: a Especialização entra na subida de nível como escolha guiada, no site e no app. Vale para ladino 1/6, bardo 2/9, patrulheiro 2/9 e mago 2 (Estudioso, perícias restritas). As opções são as perícias com proficiência, inclusive a que o multiclasse acabou de dar.
- P1.3: a Revisão do assistente T20 mostra um resumo calculado pela mesma função da criação: PV, PM, Defesa (com a composição), deslocamento, dinheiro e equipamento. Os passos de poderes e de magias já existiam e aparecem conforme a classe.
- P1.4, Golem desperto (Ameaças de Arton):
  - só o chassi de Ferro dá +2 na Defesa e penalidade −2; o chassi fica gravado como variante ("Chassi: Ferro");
  - o deslocamento não é reduzido por armadura pesada quando o texto do chassi diz isso;
  - Carne e Gelo Eterno recusam a fonte Vapor.
- Ainda pendentes: escolher o elemento da fonte Elemental, que o pacote não estrutura; e o XP do T20, que continua só informativo.
- Verificações: `pnpm check` 20/20 (D&D level-up 23 testes, T20 57) e `pnpm build` 2/2. Nada testado no navegador nem no Android.

**2026-12-08 (auditoria de produção — correções, sem commit):**

- **Corrigido, com teste:**
  - D&D 5e: deslocamento por linhagem (Elfo da Floresta 10,5 m na criação e na ficha); subida de nível aplica os capstones do 20º nível de Bárbaro e Monge (com PV retroativo da CON) e as resistências do Monge 14 e do Ladino 15; Resiliência Dracônica só na Feitiçaria Dracônica; Iniciado em Magia não repete a lista na subida; Dríade traduzida e pés cúbicos convertidos (teste contra inglês residual).
  - Tormenta20: o PV máximo acompanha a CON editada (Δ × nível, com aviso); o deslocamento do Golem não perde 3 m com armadura pesada (texto do livro); penalidade de armadura −2 do Chassi do Golem; composição da Defesa visível na ficha.
  - Ordem 2: o mural mostra o mesmo total da ficha (3 maiores depois do pavor); PV/PD 20/12 exigem os valores da ficha pronta ou confirmação.
  - Assimilação: no máximo duas Origens no teste; Saúde 0 com penalidade 2.
  - Tomo: lista de ações que exigem campanha conferida contra o executor.
- **Corrigido sem teste automatizado (não há teste de DOM no site):**
  - "Começar combate" e "Passar o turno": a iniciativa grava sem ligar o `busy`, e as ações esperam a gravação.
  - Sair pelo painel: a sessão é encerrada primeiro no navegador.
  - Tela de erro só promete o código quando ele existe.
  - Resistência com falha automática mostra "Falha" em vez de rolar; Duelismo com a exigência no lembrete.
  - Duplicata de perícia avisada no passo; `loading.tsx` nas abas da campanha; selos da home; biblioteca do Ordem 2.
  - Cartão do Tomo explica antes quando precisa de campanha; aviso de que a ficha fora da campanha não rola no mural.
  - Livros da campanha avisam quando o exemplar é do dono; prompt do Tomo cita os cinco sistemas; menu "Comunidade (em breve)".
- **Não procede, conferido na fonte:**
  - P0.3: o SRD 5.2 recupera todos os dados de vida no descanso longo (metade era a regra de 2014).
  - P0.4: a Defesa 20 já inclui as Escamas; a Brunea é pesada e não soma a Destreza (teste de regressão).
  - `/design` dá 404 em produção de propósito (`notFound()`).
- **Sem correção:** P1.1 (Especialização na subida), P1.3, P1.4 (chassis do Golem desperto e XP), P1.5 (Triangle Agency, depende do livro), P1.6, P1.7 (inventário e Escassez), P2.8 (não reproduzido no código).
- **Verificações:** `pnpm check` 20/20 (rpg-systems 308, banco 256 + 11 ao vivo pulados, web 27, domain 112, ui 34, validation 17); `pnpm build` 2/2. Nada testado no navegador nem no Android.

**2026-11-16 (auras novas):** seis temas: Cerejeira, Fênix, Kitsune, Espelho Partido, Aurora Boreal e Horda Zumbi. Cada um tem partículas no dado, cena de crítico, falha cômica, som e ícone. A migração `20261116130000_dice_auras_six.sql` foi aplicada em produção depois do dry-run. `pnpm check` passou nas 20 tarefas; falta ver no navegador.

**2026-11-16 (auras):** Tarrasque e Deus do Sol (Gear 5) refeitos no crítico; corrigida a falha do Vazio Roxo, que mostrava dois "CRÍTICO!" em vez de um cortado ao meio. Typecheck e lint passaram; falta conferir no navegador.

**2026-11-03**. Para retomar o trabalho em andamento, veja primeiro a seção "Continuidade" de [`PROXIMOS_PASSOS.md`](PROXIMOS_PASSOS.md#continuidade-parada-em-2026-10-19-retomar-em-outra-máquina).

> O que falta em relação ao prompt inicial está em [`PENDENCIAS.md`](PENDENCIAS.md).

## Estado atual

**2026-11-12 (Ordem Paranormal RPG 2):** novo sistema `ordem2`, a partir dos dois PDFs dos playtests (Alpha e Beta). O que foi feito:

- **Regras no código:** motor de testes (dois dados, passos, críticos, pavor, RA/RB, dano, lesões, traumas, equilíbrio, fechaduras, relações e armadura).
- **Ficha e criação:** no site e no app, com PV, PD e armadura em trilhas e rolagens no mural da mesa.
- **Livros:** dois pacotes privados com tudo que há nos PDFs: regras, 10 ferramentas, 4 missões em 10 cenas, 70 pontos de interesse estruturados, 3 criaturas com ficha e arte, 4 mapas e 13 imagens.
- **Banco:** bucket privado `book-assets` para as imagens do livro.
- **Missões:** o botão "Usar esta missão na campanha" monta a sessão com o roteiro, as criaturas e os mapas.

Verificações: `pnpm check` passou nas 20 tarefas (rpg-systems com 295 testes, sendo 19 novos do Ordem; banco com 251 aprovados e 11 ao vivo pulados, incluindo 5 novos de RLS do Ordem; web com 26). `pnpm build` passou nas 2 tarefas. Os pacotes validam sem nenhum problema.

Falta:

- a migração `20261112120000_ordem2.sql` já foi aplicada em produção e os dois livros já estão na conta do responsável, com as 13 imagens; Meus livros ganhou o botão **Baixar JSON**;
- testar no navegador e no Android a ficha, a criação, a importação com imagens e a montagem de uma missão.

Detalhes e limitações em [`ORDEM2.md`](ORDEM2.md).

**2026-11-12 (mesinha de dados):** a caixinha flutuante "Dados da mesa" não aparece mais nas abas Jogo e Dados do site, que já têm a mesa grande e o mural (`DiceProvider` ganhou `tray={false}`). Nas demais telas (ficha, mapa, Mesa do mestre) ela continua. Verificado com `pnpm check` e `pnpm build`; falta conferir no navegador.

**2026-11-11 (central Jogo):** criada a aba `Jogo` da campanha no site,
para mestre e jogadores, compondo o mapa existente, rolador, dado 3D, mural, iniciativa, resumo de
recursos/condições e painéis recolhíveis de sessão e atalhos do mestre. Larguras e painéis ficam no
`localStorage` por campanha; em telas menores a grade vira uma coluna sem rolagem horizontal. No
app, exclusivamente para jogadores, a central reúne turno, resumo do personagem, rolador e mural,
com atalhos para mapa e ficha; o mapa continua na tela dedicada para preservar gestos, zoom e tela
cheia. Assimilação recebe atalho para cartas/eventos; os demais sistemas omitem esse bloco. Sem
migração e sem mudança nativa. `pnpm check` passou nas 20/20 tarefas com o Vitest limitado a um
worker após o PGlite esgotar memória na primeira execução paralela: banco 246 aprovados e 11 ao vivo
pulados; web 26 aprovados (5 novos de seleção de blocos). `pnpm build` passou nas
2/2 tarefas (Next.js e export Android/Hermes); a primeira tentativa foi bloqueada pelo sandbox e a
repetição autorizada passou. Revisão (Claude): a iniciativa do site passou a usar o `TurnStatus` ao vivo (antes era uma foto do
carregamento da página) e o `GameWorkspace` só grava larguras depois de ler o layout salvo, com
`localStorage` protegido por try/catch. Ainda falta teste manual no navegador/Android com mestre e jogador.
Próximo passo exato: validar redimensionamento/recolhimento, mapa, rolagens secretas, iniciativa e
visibilidade dos quatro sistemas.

**2026-11-03 (importação do Triangle Agency):** corrigida a migração para permitir no banco os
tipos próprios do pacote (`arc_anomaly`, `arc_reality`, `arc_competency`, `anomalous_ability`,
`requisition` e `locked_document`). O arquivo real foi conferido: 446 entradas, zero tipos
inválidos, zero duplicatas e maior entrada com 5.188 bytes. Database: 241 testes aprovados e 11 ao
vivo pulados; lint e typecheck do pacote passaram. O dry-run continua listando somente
`20261103150000_triangle_agency.sql`; nada foi aplicado em produção. Próximo passo exato: aplicar
a migração quando o responsável pedir a publicação e então importar o pacote novamente.

**2026-11-03 (Triangle Agency):** quarto sistema completo, modelado diretamente do livro e sem
reaproveitar regras dos demais. Motor próprio de 6d4/GQs/Burnout/Caos/Triscendência/Estabilidade,
ARC, Méritos, Pontas Soltas, Tempo, conflitos, Requisições, Relatório de Missão e Anomalias do
Diretor; criação e ficha no site e app; regras de campanha; leitor/importador do livro. O pacote
privado externo foi gerado a partir das 308 páginas: 446 entradas, 1.186.885 bytes e zero chaves
duplicadas. `pnpm check` passou nas 20/20 tarefas: 699 testes aprovados, 11 testes ao vivo
pulados e 3 avisos de lint preexistentes. `pnpm build` passou nas 2/2 tarefas (Next.js e export
Android/Hermes); a primeira tentativa foi bloqueada pelo sandbox ao executar o Hermes e a repetição
com a permissão necessária passou. O dry-run listou somente a migração
`20261103150000_triangle_agency.sql`, ainda não aplicada em produção. Sem teste manual. Próximo
passo exato: testar criação, rolagem, gasto/recarga de GQs e leitura do livro com uma campanha no
navegador e no Android; depois, quando o responsável pedir a publicação, aplicar a migração e
fazer commit/push.

**2026-11-03 (calls encerradas):** transcrições ficam 24 h para download em "Calls encerradas" e
são apagadas depois (ao listar/abrir a sala e de hora em hora pelo workflow `cleanup-orphans`).
Migração `20261103110000_call_transcript_retention` aplicada em produção; Edge Function
`cleanup-orphans` publicada. `pnpm check` e `pnpm build` passaram. Sem teste manual.

**2026-11-03 (retenção de transcrições):** o site lista calls encerradas nas últimas 24 h e gera o
`.txt` no navegador; a sala encerrada mostra o mesmo download e aviso. A migração
`20261103110000_call_transcript_retention.sql` cria a limpeza idempotente das falas, preserva salas
e Melhores Momentos e distingue sessão sem falas de sessão expirada. A limpeza oportunista roda ao
listar/abrir calls e ao ler transcrição de sessão; o código da Edge Function/workflow agenda o modo
de transcrições a cada hora sem executar a limpeza de Storage. PGlite: database 240 aprovados e 11
ao vivo pulados; typecheck web passou. O dry-run informou remoto em dia, e `migration list`
confirmou `20261103100000` e `20261103110000` já registradas no remoto, embora esta rodada não tenha
executado `db push` sem `--dry-run`. O agendamento só entra em vigor após publicar a Edge Function
e o workflow. App ficou pendente porque exportar/compartilhar arquivo exigiria dependência nativa e
novo APK. Ainda faltam `pnpm check`, `pnpm build` e teste manual com duas contas.

**2026-11-03 (minutos e duração da call):** criada a migração
`20261103100000_call_presence_usage.sql` com sessões de presença, heartbeat de 60 s, fechamento
pelo último sinal/fim da sala/limite de 6 h e a RPC agregada `call_usage_month()` no fuso de São
Paulo. O site mostra ao mestre a barra mensal, câmeras ativas e cronômetro; jogadores do site/app
veem somente o aviso a partir de 95%, e o app continua sem controles de mestre. O limite vem da
variável somente de servidor `LIVEKIT_MONTHLY_MINUTES` (padrão 5000), sem expor chaves LiveKit.
Dry-run listou somente essa migração e nada foi aplicado em produção. Testes focados: domain
112/112; database 239 aprovados e 11 ao vivo pulados; typecheck web/mobile passou. `pnpm check`
passou nas 20/20 tarefas, com 688 testes aprovados, 11 ao vivo pulados e 3 avisos de lint
preexistentes. `pnpm build` passou nas 2/2 tarefas (Next.js e export Android/Hermes). As primeiras
execuções foram bloqueadas pelo sandbox no resolvedor do ESLint e no Hermes; as repetições com a
permissão necessária passaram. Ainda falta o teste manual com duas contas/aparelhos.

**2026-11-03 (call/transcrição):** o dono continua sendo o único que liga/desliga no site; todos
os participantes aprovados passam a transcrever automaticamente a própria voz pelo Realtime, com
pausa individual. Navegador e app reiniciam sessões encerradas/erros temporários com backoff; a
mensagem Android de `network` deixou de afirmar incorretamente que não há internet. Site e app têm
**Reduzir ruído** ligado por padrão, via restrições JS WebRTC. Sem migração e sem mudança nativa.
Teste focado: domain 110/110; database 238 aprovados e 11 ao vivo pulados; typecheck web/mobile
passou. `pnpm check`: 20/20 tarefas e 685 testes aprovados, com 11 testes ao vivo pulados e 3
avisos de lint preexistentes; `pnpm build`: 2/2 tarefas (Next.js e export Android) aprovadas. A
primeira execução de cada comando foi bloqueada pelo sandbox (`EPERM` no resolvedor do ESLint e
execução negada do Hermes); as repetições fora do sandbox passaram. Próximo passo exato: testar
com duas contas/aparelhos a captura das duas vozes, pausa, desligamento, retomada e ruído.

**2026-11-02 (noite, taverna):** correção das não lidas da taverna no app (marca pelo horário da
última mensagem e comparação por data). `pnpm check` passou; sem teste no aparelho. Erro no
Painel/Personagens do app em investigação.

**2026-11-02 (noite, agenda):** votação de datas da campanha (site e app). Migração
`20261102160000_campaign_schedule_polls` conferida com `--dry-run` e aplicada em produção. Teste
PGlite `schedule-polls.test.ts` (1 caso: propor, votar, estranho recusado, confirmar e gravar a
data da sessão). `pnpm check` e `pnpm build` passaram. Sem teste manual.

**2026-11-02 (noite, NPC rápido):** gerador de NPC na biblioteca (domínio `npc-generator`, 3
testes), salvar como registro só do mestre e mandar o nome para a call. Sem migração. Sem teste
manual no navegador.

**2026-11-02 (noite, mapa e call):** fases 1–3 do pacote do mapa (iniciativa no mapa, condições
nos tokens, luz e escuridão) e encerramento automático de call esquecida. Migrações
`20261102135500_call_idle_close`, `20261102140000_map_token_conditions` e
`20261102150000_map_lighting` conferidas com `--dry-run` e aplicadas em produção. `pnpm check` e
`pnpm build` passaram; testes: domain 105, rpg-systems 265, validation 17, ui 34, database 237
(11 ao vivo pulados). Sem teste manual no navegador/celular.

**2026-11-02 (call do app e Storage do mapa):** a call do app ficou estritamente para jogadores:
entrar por convite/código/link, microfone, câmera, sair e pausar a própria transcrição; criação,
sala de espera e controle da gravação ficam no site do mestre. No mapa, apagar mapa/camada/token e
trocar ou remover imagem própria de token agora aguarda o banco e só remove do Storage quando o
caminho não está referenciado por outro mapa, camada ou token; uploads não vinculados também são
limpos. Não houve mudança de esquema nem dependência/configuração nativa. `pnpm check` passou nas
20 tarefas, com 669 testes aprovados e 11 testes ao vivo pulados; `pnpm build` passou nas 2 tarefas
(Next.js e exportação Android do Expo). Permanecem 3 avisos de lint preexistentes, sem erros. Não
houve teste manual no aparelho ou no navegador.

**2026-11-02 (confirmações):** o responsável confirmou a troca da chave do LiveKit, o teste do
mapa com masmorra importada, o Assimilação, o roteiro manual e os dados 3D no app. Firebase foi
descartado. Falta só o teste da call com duas contas.

**2026-11-02 (noite, call):** call exige campanha (gatilho no banco, site e app) e o mestre tem
botões opcionais de "quem está falando" (NPCs e Narração) que mudam o nome nas falas transcritas.
Teste PGlite `calls.test.ts`: 14 de 14. Migração `20261102130000_call_campaign_speaker.sql`
conferida com `supabase db push --dry-run` e aplicada em produção.

**2026-11-02 (noite, mapa):** menu de botão direito (Editar/Apagar) para anotações e salas
numeradas, mantendo número público e legenda secreta pareados; renomear mapa; painel "Novo mapa"
recolhível. Depois: menu do botão direito corrigido (o arrasto capturava o ponteiro) e mapas
separados por sessão; arrastar o fundo com Mover rola o mapa. Verificado com `eslint` e `tsc` do web, `pnpm check` e `pnpm build`; sem teste
manual no navegador.

**2026-11-02 (gravações, mapas e próximo APK):** a auditoria de `.upsert()`, `.update()` e
`.insert()` encontrou e corrigiu o `saveCardDeck`, que repetia chaves sem `GRANT UPDATE`; relatório
em [`AUDITORIA_GRAVACOES_2026-11-02.md`](AUDITORIA_GRAVACOES_2026-11-02.md). O mapa do site agora
tem oito ícones SVG (inclusive secretos), cinco texturas compactas e gerador próprio de masmorra
por semente/tamanho; o app renderiza ícones e texturas. O Tomo do app ganhou ditado com fallback
seguro para APK antigo. `expo-doctor` passou 21/21 depois de alinhar três patches do SDK; fingerprint
Android local preparado: `25c309628a10712c7d7e692cb90398c97749e5b6`. **Nenhum `eas build` foi
executado.** Verificações finais e commit desta rodada serão registrados antes da publicação.

**2026-11-02 (call pronta para Preview):** aplicadas no CODEXVEIL as migrações
`20261102110000_call_security_hardening.sql` e `20261102120000_highlight_generation_lock.sql`. A
auditoria restringiu convidados/recusados, protegeu vínculos de sessão e corrigiu o dono real no app.
Melhores Momentos agora aceita uma geração por sessão (lock atômico; abandono expira em 3 minutos),
responde 409 em concorrência e preserva cartões de IA com imagem ou edição. A geração anterior também
é preservada se a gravação nova falhar. `CALLS_ENABLED=1` permanece somente em Preview; Production e
app continuam desligados. Verificações: `pnpm db:types -- --check` em dia; dry-run listou somente as
duas migrações; `pnpm check` passou (20/20, 661 testes passando e 11 ao vivo pulados); `pnpm build`
passou (2/2: Next.js e export Android); duas advertências antigas de lint, nenhum erro. **Não testado
ao vivo:** LiveKit, transcrição real, Gemini e upload. Próximo passo exato: conferir as três variáveis
LiveKit em Preview; se existirem, publicar a Preview e executar o roteiro documentado.

**2026-10-23 (assistente de IA):** card no menu do site, rota `/api/assistente` com streaming e
Gemini 3.1 Flash-Lite com personalidade de Mestre, sem limite por pessoa (a migração
`20261023120000` ficou sem uso). `pnpm check` 20/20 e `pnpm build`.
**Não verificado:** uma resposta real, pois falta a `GEMINI_API_KEY` na Vercel; sem ela o card
fica oculto.

**2026-10-21 (grade da sessão):** grade implementada conforme [`GRID.md`](GRID.md), passos 1 a 6:
tamanho obrigatório das criaturas, banco do mapa (migrações `20261021100000`, `20261021100100` e
`20261021110000` aplicadas), mapa no site (mestre monta; jogador vê e move o próprio token),
névoa de guerra, paredes e linha de visão opcional, e a tela "Mapa" no app (só jogador; tocar no
token e depois no destino; vai por OTA). Testes: `pnpm check` 20/20 (banco 147 testes, com 4 da
grade e 1 do porte; domínio com testes de geometria) e `pnpm build`. O tabuleiro do site foi
renderizado no Chrome headless com dados de exemplo. **Não verificado:** uso real com duas contas
(envio da imagem, arrastar, tempo real) no navegador e no aparelho. Próximo passo: essa
verificação e, depois, o Behind the Magic.

**2026-10-20 (cor dos dados):** cor obrigatória para rolar, mestre primeiro, cores únicas e nome do
personagem na cor do dono (site e app). Migração `20261020170000_dice_color_required.sql`
aplicada. `pnpm check` 20/20. Sem teste visual.

**2026-10-20 (dados 3D):** o site mostra as rolagens numa caixinha 3D no canto, com cor por
jogador (migração `20261020160000_dice_colors.sql` aplicada). `pnpm check` 20/20. Sem teste
visual no navegador nesta rodada. Próximo passo: grade da sessão (aguardando o escopo).

As fases de 1 a 7 do plano estão implementadas. O MVP está **publicado**: site em
<https://codexveil.vercel.app>, backend no projeto Supabase `CODEXVEIL` e APK gerado pelo EAS
(veja [`PROXIMOS_PASSOS.md`](PROXIMOS_PASSOS.md)). A API foi validada ao vivo por um teste de
integração (11/11 em 2026-10-17). A fase 8 continua parcial: o SMTP próprio (Brevo) foi ligado em 2026-10-18,
com os templates em português, mas falta confirmar a entrega e o fluxo pelo app; faltam também o
uso real no navegador e no aparelho com duas contas, os testes ponta a ponta e as auditorias.

**Em 2026-10-17:** criação de personagens guiada pelas regras do SRD 5.2.1 na web e no app,
regras de criação definidas pelo mestre em cada campanha, mestres impedidos de criar
personagens nas próprias campanhas, "olho" nos campos de senha, remoção da foto de perfil,
redução das imagens antes do envio e correção do tempo real no navegador e no app. A migração
`20261016130000_character_creation_rules.sql` está **aplicada em produção** e o código foi
enviado ao `main`. O app tem um APK novo com essas mudanças (o fingerprint nativo mudou; link no
README). O site recebeu essas mudanças com o deploy automático, ligado na rodada seguinte.

**Em 2026-10-17, segunda rodada:** condições com as regras do SRD 5.2.1
(efeitos aplicados na ficha, duração em rodadas que diminui no fim do turno, contagem
automática no combate e botão "Passar rodada"; Exaustão cai 1 nível no descanso longo), listas
com a identidade visual e busca no site e no app, confirmações do app no visual do Codexveil,
crônica do personagem em pergaminho legível, área logada na largura toda da tela e a correção
de um defeito antigo que espremia os nomes das perícias. A migração
`20261017120000_condition_durations.sql` foi **aplicada em produção** e testada de ponta a ponta;
o GitHub foi ligado à Vercel e ao Expo pelo responsável, e o push desta rodada é o primeiro
publicado automaticamente. A resposta sobre
o conteúdo de D&D (o que do SRD está no sistema e o que não pode estar) está em
[`PENDENCIAS.md`](PENDENCIAS.md#cobertura-do-conteúdo-de-dd-srd-521).

**Em 2026-10-17, terceira rodada:** biblioteca com **itens da campanha** (criados pelo mestre
ou copiados do SRD e entregues aos personagens), **Bestiário SRD** (330 monstros e animais) e
**Itens mágicos SRD** (258) para copiar à campanha, botão de **ocultar/liberar** direto nas
listas, **detalhes ao passar o mouse** em magias, ataques e habilidades (no app, ao tocar), com
dano, resistência, área e círculo maior tirados do texto do SRD; lista de condições do jogador
limitada às que o personagem pode se aplicar (o mestre vê todas); **rolagem de dados** no
servidor com mural ao vivo do mestre e rolagens secretas; **turnos** com modos (combate,
exploração, investigação, interação social), ordem pela iniciativa ou definida pelo mestre,
participantes ocultos, ação/ação bônus/movimento/reação e a vez visível aos jogadores;
**aviso de sessão agendada** por notificação no app (falta o Firebase, veja o próximo passo); e
o app passou a fazer o que o site faz (mesa do mestre, sessões e roteiro, biblioteca, SRD,
convites, anotações, configurações, cadastro de habilidades, classes/níveis e recursos). As
migrações `20261017140000` a `20261017140300` foram **aplicadas em produção** e a Edge Function
`notify-session` foi publicada. Análise de espaço do Supabase em
[`ARMAZENAMENTO.md`](ARMAZENAMENTO.md).

| Fase                                                                            | Situação                                                                              |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1. Fundação (monorepo, TS, lint, testes, design system, apps)                   | Concluída                                                                             |
| 2. Backend e autenticação (migrações, RLS, Auth)                                | Concluída e validada ao vivo; e-mails em português dependem do SMTP                   |
| 3. Campanhas, convites, participantes e papéis                                  | Concluída                                                                             |
| 4. Fichas (D&D 5e: atributos, perícias, combate, inventário, magias e evolução) | Concluída                                                                             |
| 5. Mesa do mestre (grupo, cena, NPCs e monstros, combate)                       | Concluída (web)                                                                       |
| 6. Editor de sessões por blocos com conteúdo privado                            | Concluída (web; leitura no mobile)                                                    |
| 7. Mobile (Expo)                                                                | Concluída para os fluxos prioritários; APK gerado pelo EAS, falta testar num aparelho |
| 8. Qualidade e preparação para uso                                              | Parcial (veja [`PENDENCIAS.md`](PENDENCIAS.md))                                       |

## O que foi implementado

### Web (`apps/web`, Next.js 16, App Router)

| Área              | Rotas                                                                                                                            |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Público           | `/` (apresentação), `/licencas`, `/design` (vitrine do design system)                                                            |
| Autenticação      | `/entrar`, `/cadastro`, `/recuperar-senha`, `/redefinir-senha`, `/auth/confirmar`, `/auth/erro`                                  |
| Painel            | `/painel`: campanhas em andamento, próximas sessões, convites pendentes, seus personagens                                        |
| Campanhas         | `/campanhas`, `/campanhas/nova`, `/campanhas/[id]` (visão geral e participantes)                                                 |
| Campanha (mestre) | `.../convites`, `.../configuracoes` (configurações, arquivar, excluir), `.../mesa`                                               |
| Conteúdo          | `.../sessoes`, `.../sessoes/[id]` (leitura), `.../sessoes/[id]/editar`, `.../biblioteca`, `.../biblioteca/[id]`, `.../anotacoes` |
| Convites          | `/convite` (digitar o código), `/convite/[codigo]` (prévia, aceitar ou recusar)                                                  |
| Personagens       | `/personagens`, `/personagens/novo` (assistente de criação com as regras do SRD 5.2.1), `/personagens/[id]` (ficha em abas)      |
| Perfil            | `/perfil`: nome, bio, preferências (densidade e animações) e envio do link de troca de senha (sem foto de perfil)                |

A ficha tem as abas Jogo (vida, condições, recursos e descansos), Atributos (atributos,
salvaguardas e perícias), Inventário (itens e moedas), Habilidades e magias (ataques, magias,
talentos e traços), Personagem (história e descrição), Evolução (XP ou marcos, histórico e
cópias de segurança) e Ajustes (retrato, campanha e exclusão; só para quem pode editar a ficha).

### Mobile (`apps/mobile`, Expo SDK 57)

- Entrar, cadastro, recuperação de senha e aviso de sessão expirada.
- Abas: Painel, Campanhas, Personagens e Perfil (nome e bio).
- Campanha: participantes, personagens e sessões publicadas; criar campanha e sair dela.
- Convite: prévia, aceitar e recusar.
- Criação de personagem guiada, com o mesmo motor de regras da web (`listDnd5eChoices`,
  `validateDnd5eDraft`, `buildDnd5eCharacterFromDraft`); campanhas em que o usuário é mestre
  não aparecem na escolha.
- Criação de campanha com as regras de criação de personagens (nível inicial, métodos de
  atributo e alinhamentos malignos).
- Campos de senha com botão para mostrar ou ocultar.
- Abre também no navegador para testes locais (`expo start --web`, com `react-native-web` e
  `metro.config.js` aceitando o `.wasm` do SQLite).
- Ficha jogável com autosave versionado, ajustes atômicos de vida e recursos e Realtime.
- Leitura de sessões (apenas os blocos públicos de sessões publicadas, filtrados pelo banco).

### Pacotes compartilhados

| Pacote                   | Conteúdo                                                                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `@codexveil/domain`      | Permissões, convites, recursos (dano, cura e descanso), inventário, iniciativa, blocos, visibilidade, planos e erros                          |
| `@codexveil/rpg-systems` | Contrato `RpgSystem` (com regras de criação por campanha), registro de sistemas e módulo D&D 5e: dados do SRD 5.2.1 e motor da criação guiada |
| `@codexveil/validation`  | Esquemas zod (auth, perfil, campanhas, fichas, biblioteca, sessões e uploads)                                                                 |
| `@codexveil/database`    | Cliente tipado, consultas, autosave, Realtime, erros, tipos gerados e testes de RLS                                                           |
| `@codexveil/ui`          | Tokens de cor e tipografia, emblema SVG, glifos e verificação de contraste                                                                    |
| `@codexveil/config`      | `tsconfig` e ESLint compartilhados                                                                                                            |

### Banco (`supabase/`)

Oito migrações versionadas (fundação, campanhas, personagens, sessões e biblioteca, storage,
realtime, criação guiada e duração das condições; todas aplicadas em produção), um seed de
demonstração **somente local** e templates de e-mail em português.
Os detalhes estão em [`DATABASE.md`](DATABASE.md) e [`SECURITY.md`](SECURITY.md).

- 2026-10-30: Taverna substitui o card do Tomo no menu do site; chat do Tomo fixado dentro da
  Taverna; estados vazios com o Tomo grande. Verificado com `pnpm check` e `pnpm build`; visual não
  conferido no navegador.

- 2026-10-30: foto da conta Google como retrato opcional (site e app). `pnpm check` passou;
  não conferido com uma conta Google real.

- 2026-10-30: chats vazios da Taverna com cenas próprias (`public/taverna/`: tomo, campanhas,
  amigos); o Tomo sem o quadrado escuro (mix-blend lighten com máscara radial). `pnpm check` passou;
  visual não conferido no navegador.

- 2026-10-30: Taverna sem atraso ao trocar de grupo (conversas guardadas e pré-carregadas; a busca
  não espera mais o tempo real) e menções com "@" (Tomo e pessoas do grupo; no chat de amigo, o
  amigo), no site e no app. `pnpm check` passou; não conferido no navegador nem no aparelho.

- 2026-10-30: novos retratos de perfil (15 imagens recortadas da arte do responsável, no código:
  `apps/web/public/retratos` e `apps/mobile/assets/retratos`); os desenhos SVG antigos saíram.
  Quem tinha "encapuzado" passa a ver o Ladino. `pnpm check` passou; visual não conferido.

- 2026-10-30: início do **Assimilação RPG**: núcleo de regras em `packages/rpg-systems/src/assimilacao`
  (dados especiais, ficha, Cabo de Guerra, Saúde, limites da criação), com 6 testes passando. Ainda
  fora do registro de sistemas. Plano e decisão sobre direitos em `docs/ASSIMILACAO.md`. Próximo passo
  exato: `RpgSystem` + migração `rpg_systems` + criação e ficha no site e no app.

- 2026-10-30: Assimilação RPG integrado no site (detalhes em `docs/ASSIMILACAO.md`). `pnpm check`
  passou: domain 88, rpg-systems 257, ui 34, validation 15, web 19, database 215 (+11 pulados). Não
  testado no navegador. A migração `20261030140000` ainda não foi aplicada em produção; o código
  depende dela e não foi publicado.

- 2026-10-30: Assimilação RPG no app, Ameaças de Conflito, neutralização no rastreador e baralhos do
  Assimilador (detalhes em `docs/ASSIMILACAO.md`). Nada visto em tela.

- 2026-10-30: Objetivos do Conflito, baralhos compartilhados e símbolos nas rolagens (Assimilação).
  Testes de acesso novos em `test/rls/conflict-objectives.test.ts`. Migrações `20261030140000` e
  `20261030150000` ainda não aplicadas em produção; commits só locais.

- 2026-11-02: NPC de ficha completa não vai mais para "Meus personagens" (relato de jogador: a ficha
  criada pela campanha caía na lista pessoal e não virava NPC). Teste novo em
  `test/rls/npc-characters.test.ts`. Não visto em tela.

- 2026-11-02: mapa com importação de masmorra do One Page Dungeon, salas numeradas com legenda do
  mestre e tutorial. Testes da conversão em `packages/domain/src/combat/dungeon-import.test.ts` (com
  um arquivo montado à mão, não um exportado de verdade). Não visto em tela.

- 2026-11-02: corrigida a gravação das anotações secretas do mapa (o `upsert` era recusado pelo
  banco) e, com isso, a importação de masmorra; conferido com o JSON real do responsável no banco de
  teste (PGlite). A repetição em produção foi bloqueada pelo controle de permissões; falta o
  responsável testar a importação no site.

## Testes e verificações executados

Execução em 2026-10-17, Windows 11, Node 24.20 e pnpm 12.14:

| Comando                                             | Resultado                 |
| --------------------------------------------------- | ------------------------- |
| `pnpm check` (lint, typecheck e testes)             | 20/20 tarefas com sucesso |
| `pnpm build` (`next build` e `expo export` Android) | 2/2 tarefas com sucesso   |

| Pacote                                                                                 | Arquivos de teste | Testes  |
| -------------------------------------------------------------------------------------- | ----------------- | ------- |
| `@codexveil/database` (RLS, migrações, seed, tipos, autosave, realtime, erros, config) | 12                | 158     |
| `@codexveil/database` — teste ao vivo (só com credenciais; veja abaixo)                | 1                 | 11      |
| `@codexveil/rpg-systems` (regras, ficha, registro, SRD, criação guiada e condições)    | 6                 | 123     |
| `@codexveil/domain`                                                                    | 7                 | 58      |
| `@codexveil/ui` (marca, contraste, CSS)                                                | 3                 | 22      |
| `@codexveil/validation`                                                                | 1                 | 15      |
| `@codexveil/web` (rotas, formatação de datas)                                          | 2                 | 12      |
| **Total (sem o teste ao vivo)**                                                        | **31**            | **388** |

Os testes de RLS aplicam as migrações reais num Postgres 17 em WebAssembly (PGlite) e
executam as consultas com o papel e o JWT de cada usuário. Eles cobrem: jogador tentando ler
notas privadas e blocos `gm`, sessões não publicadas, troca de UUIDs, edição da ficha de outro
jogador, campanha alheia, usuário anônimo, convites (expiração, usos, e-mail e corrida),
campanha arquivada, mídia privada no Storage, mestre impedido de criar ou vincular personagem
na própria campanha, criação completa com a ficha travada e regras de criação da campanha.

**Percurso no navegador, sem login (2026-10-17):** antes da migração, o assistente foi aberto
numa cópia temporária na vitrine `/design` (já removida) e percorrido no Chrome automatizado:
um guerreiro humano soldado de 1º nível chegou à revisão sem pendências, e um mago elfo sábio
de 3º nível chegou à revisão apontando, corretamente, a perícia repetida entre classe e
antecedente. Esse percurso levou a duas correções: magias escolhidas numa lista agora ficam
indisponíveis nas outras, e a escolha "+2 em um atributo" do Aumento no Valor de Atributo
passou a funcionar sem valor prévio.

**Percurso logado contra o banco real (2026-10-17):** com a migração aplicada, um script no
Chrome automatizado criou contas temporárias (mestre e jogador) e uma campanha com nível
inicial 3 e métodos de atributo limitados, e entrou no site local (`localhost:3000`, ligado ao
Supabase de produção). Resultados:

- o jogador criou pelo assistente um guerreiro de 1º nível (ficha pessoal) e um mago elfo
  criminoso de 3º nível na campanha; os dois chegaram à revisão sem pendências e abriram a
  ficha com o aviso "Personagem criado". O banco gravou 12 itens, 16 habilidades e 11 trilhas
  (guerreiro) e 9 itens, 33 habilidades e 14 trilhas (mago);
- na campanha, o campo de nível some e só aparecem os métodos de atributo do mestre;
- o mestre não vê o botão "Criar personagem" na campanha, a campanha não aparece para ele no
  assistente e as "Regras da mesa" mostram o nível 3, os métodos e "Sem alinhamentos
  malignos";
- nenhum erro no console. As contas foram apagadas no fim, sem sobrar campanha ou personagem.

**Tempo real no navegador (corrigido em 2026-10-17):** o mesmo percurso mostrou que a ficha
ficava "Reconectando…" para sempre. Causa: o canal entrava antes de o cliente carregar a
sessão dos cookies, e o Realtime criava as assinaturas com o papel anônimo, que não lê as
tabelas ("invalid column for filter character_id"). O teste ao vivo não pegava o problema
porque, nele, o login acontece antes da assinatura. A correção (`realtime.ts`, usada pelo site
e pelo app) busca o token do usuário antes de entrar no canal e usa um tópico novo a cada
assinatura, porque o supabase-js reaproveitava o canal que estava sendo removido quando a
tela remontava. Depois dela, a ficha fica "Ao vivo" ao abrir, e um dano aplicado por outro
cliente apareceu na tela em 1,9 s.

**App no navegador (2026-10-17):** o mesmo percurso no app aberto no navegador (Expo web em
`localhost:8081`, o mesmo código do APK) entrou com uma conta temporária e criou um guerreiro de
1º nível (ficha pessoal) e um mago de 3º nível na campanha, com o nível travado pelo mestre e só
os métodos de atributo permitidos. As duas fichas abriram "Ao vivo", e o banco gravou 12
itens, 16 habilidades e 11 trilhas (guerreiro) e 9, 33 e 14 (mago). Nenhum erro no console, e
as contas foram apagadas no fim.

**Não testado ainda:** o APK num aparelho e o uso por pessoas com duas contas.

**Migração:** `20261016130000_character_creation_rules.sql` foi aplicada em produção em
2026-10-17 com `supabase db push`. Antes, o `--dry-run` listava só ela; depois, "Remote
database is up to date". Não houve backup antes: o plano gratuito não oferece backup
baixável, e esta máquina não tem Docker nem `pg_dump`. A migração acrescenta a coluna
`character_rules` (padrão `{}`), troca funções, gatilho e policies e reduz o limite do bucket
`campaign-media` para 2 MB; não apaga nem altera dados de usuários.

Os testes da criação guiada (`packages/rpg-systems/src/dnd5e/creation/creation.test.ts` e
`srd/srd.test.ts`) conferem os dados do SRD (339 magias, 12 classes, tabelas de 20 níveis,
referências entre dados) e montam personagens válidos de todas as classes nos níveis 1, 3,
5, 11 e 20, além de casos de regra: perícia repetida, especialização sem proficiência,
talento repetido, aumentos do antecedente, compra de pontos, nível e alinhamento da
campanha, CA sem armadura, deslocamento do monge, Iniciativa com Alerta e com o bardo.

**Condições, listas e diálogos (2026-10-17, segunda rodada):** 15 testes novos de regras
(`conditions.test.ts` e `registry.test.ts`) conferem as 15 condições do glossário do SRD 5.2.1
e as combinações: Paralisado impõe Incapacitado; Inconsciente impõe Incapacitado e Caído e
deixa Caído ao terminar; Petrificado anula Envenenado; vantagem e desvantagem se anulam;
Exaustão dá −2 por nível nos testes de d20 e −1,5 m por nível no deslocamento; valores
passivos mudam ±5. Sete testes novos de RLS cobrem a duração em rodadas: contagem, término,
várias rodadas de uma vez, permissões (jogador, mestre, outro jogador e estranho), valores
inválidos e o mapa de rodadas das instâncias da cena.

No navegador, numa vitrine temporária com dados de exemplo (já removida): o seletor novo abre
por clique e por teclado, filtra ao digitar ("env" → Envenenado), escolhe com Enter, devolve o
foco e fecha com Esc; o valor chega ao `<select>` nativo. Com Paralisado, Exaustão 2,
Envenenado e Invisível, a aba Jogo mostra iniciativa −2 (−4 da Exaustão; vantagem e
desvantagem se anulando), deslocamento 0, Percepção passiva 8 (base 13) e o aviso
"Incapacitado (por Paralisado)"; a aba Atributos mostra os selos Falha, Desv. e −4; a crônica
aparece em pergaminho com tinta escura. Esse teste revelou um defeito antigo: os campos
numéricos ignoravam a largura pedida (a classe `w-full` vence pela ordem do CSS) e espremiam
os nomes das perícias; agora a largura padrão só entra quando nenhuma outra é pedida. Com uma
conta temporária no site local: a área logada ocupa 1.344 px numa tela de 1.600 px (antes, no
máximo 1.152 px); no app (Expo web), "Sair da conta" abre o diálogo do Codexveil e "Cancelar"
o fecha sem sair. Nenhum erro no console.

**Condições contra o banco real (2026-10-17, depois da migração):** com contas temporárias, o
jogador criou um guerreiro numa campanha, aplicou Envenenado por 1 minuto pelo seletor novo da
ficha (o banco gravou 10 rodadas e a ficha mostrou os efeitos), usou "Passar rodada" (9) e o
mestre passou o turno no combate da mesa, que mostrava "9 rod." (8). A página da campanha,
que dava erro no site local antes da migração, abriu normalmente. Teste ao vivo: 11/11. As
contas foram apagadas no fim. **Não testado ainda:** a seção de condições do app num
aparelho.

### Teste ao vivo contra o Supabase real

`packages/database/test/live/supabase.live.test.ts` exercita as mesmas consultas de
`@codexveil/database` usadas por web e mobile, passando pelo supabase-js, PostgREST, Auth,
Storage e Realtime reais. Ele cria três contas temporárias já confirmadas (mestre, jogador e
estranho) e as apaga no fim, junto com os arquivos enviados. Só roda com as variáveis
`CODEXVEIL_LIVE_SUPABASE_URL`, `CODEXVEIL_LIVE_PUBLISHABLE_KEY` e `CODEXVEIL_LIVE_SECRET_KEY`.
A chave secreta serve só para criar e apagar as contas e pode ser obtida com
`pnpm exec supabase projects api-keys --project-ref <ref> --reveal`; nunca a coloque em
arquivo.

```bash
cd packages/database
CODEXVEIL_LIVE_SUPABASE_URL=… CODEXVEIL_LIVE_PUBLISHABLE_KEY=… CODEXVEIL_LIVE_SECRET_KEY=… \
  pnpm exec vitest run test/live
```

Em 2026-10-16 passaram 10 de 10, e depois da execução o projeto ficou sem nenhuma conta, dado
ou arquivo de teste. A primeira execução revelou que eventos do Realtime se perdiam logo após
a inscrição. A correção está em `realtime.ts` (veja
[`ARCHITECTURE.md`](ARCHITECTURE.md#tempo-real)). Em 2026-10-17, já com a migração da criação
guiada e a correção do tempo real no navegador, passaram 11 de 11: o caso novo grava um
personagem com inventário e habilidades e confirma que o mestre não cria personagem na própria
campanha. Em 2026-10-18, com todas as 14 migrações aplicadas, passaram de novo 11 de 11 (contas
temporárias criadas e apagadas pelo próprio teste).

### Não executado (limitações registradas)

- Uso do site num navegador e do app num aparelho por pessoas, com duas contas reais (veja
  [`PROXIMOS_PASSOS.md`](PROXIMOS_PASSOS.md), etapa 2). O percurso automatizado acima cobre só
  o site local.
- Fluxos de e-mail (confirmação e recuperação de senha) com SMTP próprio, adiados.
- Testes ponta a ponta de interface e auditorias de acessibilidade e desempenho.

## Erros conhecidos

Nenhum erro de tipo, lint, teste ou build. Os problemas conhecidos (limitações dos e-mails
padrão do Supabase, entre outros) estão em
[`PENDENCIAS.md`](PENDENCIAS.md#5-problemas-conhecidos).

## Configurações externas pendentes

1. SMTP próprio (Brevo, com o e-mail exclusivo do sistema) e, depois, o envio dos templates
   em português (`supabase config push --workdir deploy …`).
2. Firebase para as notificações de sessão (veja o próximo passo).
3. Domínio próprio (opcional).

O deploy automático está ligado: cada push em `main` publica o site e uma atualização OTA do
app (conferido em 2026-10-18).

O passo a passo está em [`DEPLOY.md`](DEPLOY.md).

## Próximo passo exato

- **2026-10-30:** CI corrigido: o lint do site gerava erro quando rodava antes do `next typegen`
  (corrida com o typecheck); agora `lint` roda `next typegen && eslint .`.

- **2026-10-27:** T20, carga com mochila (`tormenta20/carry.ts`, 3 testes): mochila vestida soma +2
  espaços (Mochila de carga +10) e não ocupa espaço; vale a maior. Site e app.

- **2026-10-27:** **porte para o app** do que foi feito só no site em 2026-10-26 à noite. Ficha T20 do
  app: editar atributos, perícias treinadas e bônus (aba Perícias); ajustar Defesa, Iniciativa,
  deslocamento, tamanho e PV/PM máximos (aba Evolução); PV temporários; Tibares (gastar/receber);
  adicionar, editar e excluir habilidades, poderes e magias; escolha "com X, ou com Y" (Protótipo)
  na própria habilidade; retrato no cabeçalho, com envio e tela cheia. Campanha no app: "Trazer
  personagem existente" (D&D e T20) com as regras e as perguntas do mestre; pendências de regra do
  T20 também. Tudo por OTA. Não verificado no aparelho.

- **2026-10-27:** app, Perfil mostra a atualização em uso (data da OTA ou "versão do APK") e tem o
  botão "Procurar atualização" (baixa e reinicia na hora). Atualizações OTA conferidas: todas no
  runtime `17f596b2`, o mesmo do APK `ba2a5e0d` de 2026-10-25.

- **2026-10-27:** T20, restos da automação (4 testes novos em `pending-extras.test.ts`): Etiqueta (+2
  Diplomacia ou Nobreza), Osteon pode trocar a perícia por um poder geral, Totem Espiritual (animal →
  magia; Sabedoria nos PM), Familiar (animal; Gato +2 Furtividade, Sapo atributo-chave nos PV),
  Anão +1 PV por nível na subida; ataques somam Foco em Arma, Tradição de Heredrimm, Armas da
  Ambição, Mestre do Tridente e Arsenal das Profundezas pela arma, e mostram os lembretes dos bônus
  de situação ligados. **App**: ficha T20 com os cartões Escolhas pendentes, Bônus automáticos e
  Bônus de situação, acerto de PV/PM e lembretes nos ataques (OTA, sem build). Não verificado no
  navegador nem no aparelho.

- **2026-10-27:** T20, **escolhas — etapa 3 de 3** (`listT20LabelGrants`/`applyT20LabelGrant`, teste novo):
  o cartão "Escolhas pendentes" pede as escolhas que ficam no nome da habilidade, e as de perícia
  já valem na ficha. Treinam: Híbrido (Kliren), Memória Póstuma (Osteon), Conhecimento
  Enciclopédico, Educação Privilegiada. +2: Deformidade (Lefou), Amigo Especial. Só nome: Foco em
  Arma, Mestre em Arma, Foco em Perícia, Maestria em Perícia, Foco em Magia, Mestre em Escola,
  Proficiência, Resistência Elemental (Qareen), Fonte Elemental (Golem), Inimigo de (Criatura),
  Parceiro, Autômato. Vanguardista (Kliren) virou +2 fixo em Ofício. Não verificado no navegador.

- **2026-10-27:** T20, **bônus de situação — etapa 2 de 3** (`t20SituationalBonuses`, 2 testes): cartão
  "Bônus de situação" na aba Atributos e perícias com interruptores (guardados no navegador). Ligado,
  soma em perícias, Defesa e deslocamento; ataque e dano aparecem como lembrete. Cobertos: 7 de raça
  (Anão x2, Dahllan, Goblin, Lefou, Trog, Sereia/Tritão), 5 de classe (Fúria, Inspiração, Baluarte,
  Duelo, Ataque Especial) e 22 poderes (Combate Defensivo, Estilo de Uma Arma, Lobo Solitário,
  Torcida, Escaramuça, En Garde, Ataque Poderoso, Foco em Arma…). Próximo: etapa 3 (escolhas).

- **2026-10-27:** T20, **bônus automáticos — etapa 1 de 3** (`tormenta20/bonuses.ts`, 3 testes): tabela
  curada lendo as 175 habilidades do livro básico com número. As que valem sempre (ou com condição
  que a ficha conhece, como armadura pesada) já entram nas perícias, na Defesa, no deslocamento e,
  no site, nas trilhas de PV/PM (`hitPoints/manaPoints.fromAbilities` guarda o que já foi somado).
  Cobertas: 8 de raça (Elfo, Goblin, Minotauro, Golem, Hynne, Suraggel x2, Trog), 4 de classe
  (Instinto Selvagem, Esquiva Sagaz, Rastreador, Casca Grossa) e 35 poderes (Esquiva, Vitalidade,
  Vontade de Ferro, Poder Mágico, poderes da Tormenta com escala…). Cartão "Bônus automáticos" na
  aba Atributos e perícias mostra a origem de cada um. Próximo: etapa 2 (bônus condicionais como
  lembrete) e etapa 3 (todas as escolhas). Não verificado no navegador.

- **2026-10-27:** T20, **escolhas concedidas** (`tormenta20/grants.ts`, 4 testes): a ficha mostra no
  topo o cartão "Escolhas pendentes" com o seletor do que a raça, os poderes e habilidades concedem
  e ainda não foi escolhido. Magias: Centelha Mágica, Truque Mágico, Conhecimento Mágico, Aumentar
  Repertório, Segredos da Natureza, Qareen (Tatuagem Mística), Sílfide (Magia das Fadas), Suraggel
  (Luz/Escuridão). Poder: Golem (Propósito de Criação). Itens: Protótipo do Inventor (item superior
  - melhoria, ou 10 alquímicos até T$ 500 — o texto extraído do livro corta o valor; **conferir a
    regra**). Vale para criação, subida de nível e fichas antigas. Sem verificação no navegador.

- **2026-10-27:** a superfície `.parchment` (crônica da ficha, anotações, resumo da sessão, convite,
  item do SRD) deixou de ser pergaminho claro: agora é cartão escuro com brilho violeta, no tom da
  página (as cores de tinta viram as claras do tema só nesse escopo). Não verificado no navegador.

- **2026-10-27:** Tomo com ações para todos (9 ações, conforme o papel e a página; sempre com
  confirmação). Testes web 19. Não testado com o Gemini no navegador.

- **2026-10-27:** **idade** do personagem, obrigatória na criação como a altura (D&D e T20, site e
  app; `details.age` / `identity.age`). Altura e idade passaram a aparecer e ser editáveis na ficha
  do site (D&D: Crônica; T20: aba Personagem) e entram no prompt do retrato. Não verificado no
  navegador nem no aparelho.

- **2026-10-27:** ficha (D&D e T20): prompt do retrato abaixo do retrato e prompt do token abaixo da
  imagem do grid.

- **2026-10-27:** o prompt ao lado da imagem do grid (D&D e T20) passou a ser o **prompt do token**:
  o jogador anexa o retrato do personagem na IA e cola o texto (`characterTokenPrompt`, com teste).

- **2026-10-27:** Painel mostra os **pedidos de amizade recebidos** (aceitar/recusar ali mesmo), acima
  dos convites pendentes. Não verificado no navegador.

- **2026-10-27:** ficha T20 (site) ganhou o envio do **retrato** (antes só o D&D tinha), na aba
  Personagem, ao lado da imagem do grid e de um prompt para gerar o retrato numa IA (D&D também
  ganhou o prompt). Cartão de retrato agora é comum aos dois sistemas. Não verificado no navegador.

- **2026-10-27 (noite):** amigos, convite direto e fichas compartilhadas (migração `20261027120000`,
  3 testes novos de RLS). Não testado no navegador. Próximo: o mesmo no app.

- **2026-10-27:** criação T20 (site): botão "?" ao lado dos pontos gastos abre a tabela de custo da
  compra por pontos (subir para +3 custa 2, para +4 custa 3). Não verificado no navegador.

- **2026-10-27 (tarde):** quadros só do mestre, com imagens e Ctrl+Z; Tomo com ações do mestre
  (prévia + confirmar). `pnpm check` e build passando. Não testado no navegador (exige login e
  a chave do Gemini). Próximo: o responsável testa as ações do Tomo numa campanha em que é mestre.

- **2026-10-27:** quadros livres (aba Quadros; migração `20261027100000`). Teste de RLS novo e
  testes do formato dos blocos (web 14). Não testado no navegador (exige login). Próximo: Tomo
  com ações do mestre.

- **2026-10-26 (noite):** perguntas do mestre na criação de personagem (migração `20261026140000`).
  `pnpm check` passando: banco 206 (11 ao vivo pulados), regras 223, domínio 87, ui 34,
  validação 15, web 12. Não testado no navegador nem no aparelho. Próximo: Tomo com ações do
  mestre e quadro livre da sessão (B0d em PROXIMOS_PASSOS).

- **Retratos de perfil (manutenção):** o desenho fica em `apps/web/src/components/ui/avatar-icons.tsx`.
  Ao mudar, gere de novo `apps/mobile/src/components/ui/avatar-svgs.gen.ts` com um teste temporário
  no `apps/web` que renderiza cada `AvatarIconArt` com `renderToStaticMarkup` (sem `class` e
  `role`) e grava o mapa `AVATAR_SVGS`.
- **2026-10-24 (madrugada):** auditoria completa do QA sem problemas (D&D 101 subclasses na subida
  1→20 e na criação nos níveis 3 e 20; T20 14 classes). Próximo: o responsável reimporta
  `phb-2014`, `xgte` e `tcoe` e testa o popup "Sua ficha tem novidades".

- **2026-10-24:** Painel limpo com presença colorida, cor dos dados só na sessão (migração
  aplicada), Fúria com fogo no site; testes do banco 197 passando. Próximo: mesa de dados ao
  vivo na aba Dados, painel de dados fixo e card de vida.

- **2026-10-23 (QA):** magias de domínio/juramento sempre preparadas na criação e na subida de
  nível; `pnpm check` 20/20 (rpg-systems dnd5e 182 testes). Reimportar `phb-2014.book.json`.
  Próximo: popup de pendências de ficha após atualizações (ver `PROXIMOS_PASSOS.md`).

- **2026-10-23:** criar `GEMINI_API_KEY` na Vercel e testar o assistente; reimportar o livro T20 corrigido em Meus livros.
- **2026-10-20 (tradução do SRD):** monstros e itens mágicos 100% em português (`pnpm check`
  20/20). Próximo: pedidos de 2026-10-20 (sessão presencial/online, grid, ação de combate do
  mestre, Treinamento em Perícia, descrições, aba Sessão, perícias marcadas, biblioteca T20,
  combate só com turnos, dado 3D) e depois Behind the Magic.
- **2026-10-20 (lacunas T20):** turno na ficha T20, "Usar" no mural e editar item no app
  (`pnpm check` 20/20; sem teste no navegador). Próximo: tradução do SRD, depois Behind the Magic.
- **2026-10-20 (subida de nível):** só na aba Evolução; na campanha o mestre libera o nível e o
  jogador escolhe as melhorias (banco garante; migração `20261020130000_level_grants.sql`
  aplicada; testes em `test/rls/level-grants.test.ts`).
- **2026-10-20 (auditoria T20):** correções do QA conferidas contra todas as classes e origens
  do livro (script local sobre o pacote `t20-jda`); Cavaleiro, Caçador e criação acima do 1º nível
  corrigidos; 4 testes em `level-up.test.ts`. Especialista do Ladino e itens do T20 no app também
  feitos. Próximo: testes manuais e item 11 (tradução do SRD e assistente de IA).
- **2026-10-20 (QA T20, parte 2):** itens 4 a 7 feitos; lista do QA concluída (`pnpm check`
  20/20; sem teste no navegador nem no aparelho). Próximo: testes manuais do T20 e item 11
  (tradução do SRD e assistente de IA). Adiados: [`MELHORIAS_FUTURAS.md`](MELHORIAS_FUTURAS.md).
- **2026-10-20 (QA T20, parte 1):** itens 1, 2, 3 e 8 da lista do QA feitos (`pnpm check` 20/20;
  sem teste no navegador). Próximo: itens 4 a 7 (condições com rodadas, rolagem em 3 estados,
  usar poder/magia na jogada, inventário).
- **2026-10-20 (itens 6 a 10):** feitos (`pnpm check` 20/20; testes novos de ícones de raça e
  do prompt de imagem). Ficha T20 agora usa o dado animado. Próximo: dado 3D estilo app "Dice"
  (em avaliação) e item 11.
- **2026-10-20 (dados realistas):** item 5 feito (`pnpm check` 20/20; animação não conferida
  no navegador nem no aparelho). Próximo: item 6 (selo do sistema em Meus livros).
- **2026-10-20 (aba Sessão):** item 4 feito no código (`pnpm check` 20/20; sem teste no
  navegador). Migração `20261020120000_session_reveal.sql` aplicada em
  produção (`supabase db push`). Próximo: item 5 (dados realistas).
- **2026-10-20:** itens 1 a 3 dos pedidos de 2026-10-20 feitos (combate roleplay: sem alvo, dano
  só após o mestre confirmar o acerto; `pnpm check` 20/20, não testado no navegador nem no
  aparelho). Próximo: item 4 (aba Sessão) de [`PROXIMOS_PASSOS.md`](PROXIMOS_PASSOS.md).

- **Tormenta20:** seguir a seção "Continuidade Tormenta20" de [`PROXIMOS_PASSOS.md`](PROXIMOS_PASSOS.md) (marco 3: tela do assistente de criação T20 no site).

0. **Livros (2026-10-19):** importar em Meus livros os pacotes `phb-2014`, `xgte`, `tcoe`,
   `mm-2014` e `mpmm` (em `livros-trabalho/out/`, validados com 0 erros) e marcar os livros na
   campanha; conferir a criação no site e no app. Depois: subclasses do Livro do Jogador, item 2
   (tradução do SRD) e item 7 (combate) de [`PROXIMOS_PASSOS.md`](PROXIMOS_PASSOS.md).
1. **Responsável:** criar o projeto no Firebase e enviar a chave FCM V1 ao Expo
   ([`PROXIMOS_PASSOS.md`](PROXIMOS_PASSOS.md), etapa 0c). **Claude:** enviar o
   `google-services.json` ao EAS (variável `GOOGLE_SERVICES_JSON`, tipo arquivo) e gerar o APK
   com notificações.
2. **Responsável:** instalar o APK `e02e7079` (link no README), se ainda não instalou: é o
   único que recebe as atualizações OTA atuais.
3. **Claude:** percurso automatizado no site e no app com as telas novas (itens, SRD, dados,
   turnos e as de 2026-10-18: capa, multiclasse, talentos, livros, dados por sessão) contra o
   banco real, com contas temporárias, e revisão de telas pequenas (360 px).
4. Usar o site e o app com duas contas.
5. SMTP próprio (Brevo) e templates em português.

A lista completa e priorizada está em
[`PENDENCIAS.md`](PENDENCIAS.md#6-próximos-passos-sugeridos-em-ordem).

### Terceira rodada (2026-10-17): verificações

- `pnpm check`: 20/20 tarefas (lint, tipos e testes; inclui 13 testes novos de RLS para itens,
  rolagens, turnos e notificações, 6 do catálogo do SRD, 4 de dados e 3 de turnos no domínio).
- `pnpm build`: 2/2.
- Migrações `20261017140000`–`20261017140300`: `db push --dry-run` e `db push` no CODEXVEIL.
- Edge Function `notify-session` publicada; chamada sem login responde 401.
- **Não testado ainda:** as telas novas contra o banco real (site e app), o envio real de
  notificações (depende do Firebase) e a revisão visual em telas pequenas.

### 2026-10-18 — quarta rodada (jogo em turnos, evolução, tema e magias em português)

Feito:

- **Jogo em turnos:** jogadores só rolam e agem com a sessão iniciada pelo mestre (o banco recusa
  com `CVSES`; site e app mostram o aviso). Ações registradas em `turn_actions` com orçamento do
  turno (1 ação + extras como Surto de Ação, 1 ação bônus, 1 movimento, 1 reação), alvo, rolagem e
  "Ação de movimento"; reações fora da vez; o jogador da vez ou o mestre encerra o turno, sem tempo
  limite. O mural de dados mostra ações e rolagens em ordem. O alvo de um ataque vê o aviso e as
  opções de reação.
- **Aba "Meu personagem" na campanha** (jogadores), ficha de jogo sem história; um personagem por
  jogador por campanha (índice único); rolagens da ficha são locais (teste, fora do mural).
- **Subida de nível** (site, aba Evolução): confirmação e painel com vida (média ou dado),
  habilidades novas, subclasse, aumento de atributo/talento/dádiva épica, magias, invocações,
  Metamagia e recursos recalculados (SRD 5.2.1).
- **Anotações:** menu ⋮ (fixar, editar, excluir), 1 fixada por pessoa, selo Geral/Pessoal.
- **Vincular à campanha:** lista o que precisa mudar para seguir as regras do mestre.
- **Equipar arma do SRD** cria o ataque correspondente.
- **Tema claro/escuro** no site (botão no menu; escolha salva no navegador). O app segue escuro.
- **Magias em português:** nomes PT das 339 magias do SRD (original em inglês como chave) e
  menções nas descrições de classes, espécies e invocações.
- **App:** telas exclusivas do mestre removidas (o app é para jogar); painel de turno no app.

Verificações (2026-10-18): `pnpm check` passou (20 tarefas; banco 178 testes, 11 ao vivo
pulados; rpg-systems 143; ui 33) e `pnpm build` passou (web e mobile). `supabase db push
--dry-run` listou só `20261018120000_gameplay_turns.sql`. Não verificado: uso real no navegador e
no celular (não foi aberto nada local, a pedido).

Pendente: aplicar a migração em produção antes do push; imagens oficiais (item 2); tema claro no
app; subida de nível no app.

### 2026-10-18 — grupo, aba Jogo completa, ícones e dados presenciais

- **Visão geral da campanha:** o jogador vê só os personagens dos outros (o seu fica em "Meu
  personagem"); com as fichas do grupo ocultas pelo mestre, a lista some.
- **Aba Jogo de "Meu personagem":** ataques, magias e habilidades juntos (sem trocar de aba).
- **Imagens:** ícones de classes e espécies do game-icons.net (CC BY 3.0, crédito em /licencas)
  no assistente do site e do app, e link para as ilustrações oficiais no D&D Beyond (a arte da
  Wizards não pode ser copiada).
- **Dados presenciais por sessão** (`sessions.physical_dice`, migração
  `20261018130000_physical_dice.sql`): o mestre marca na criação ou no editor da sessão; as ações
  do turno não rolam no app e o jogador pode anotar o resultado do dado físico
  (`perform_turn_action(..., p_manual_total)`); `campaign_session_state` informa a interface.

Verificações: `pnpm check` passou (banco 179 testes, 11 ao vivo pulados; rpg-systems 143; ui 33;
domain 66; validation 15; web 12) e `pnpm build` passou. `supabase db push --dry-run` lista só
`20261018130000_physical_dice.sql` (ainda não aplicada). Não verificado no navegador/celular.

### 2026-10-18 — visual do app reformulado

- Painel com destaque "Continuar jogando" (personagem da campanha ativa, com atalhos para ficha,
  dados e mesa), próxima sessão, atalhos e seções com ícones.
- Central da campanha: cartão "Meu personagem" com vida e condições no topo, atalhos maiores,
  companheiros com avatar (ícone da classe) e vida; o próprio personagem não se repete na lista.
- Componentes novos (`components/ui/layout.tsx`: SectionHeader, IconBubble, HeroCard,
  QuickAction) e avatar de personagem com o ícone da classe; listas, cartões e abas mais legíveis.

Verificações: `pnpm check` (20 tarefas) e build do app passaram. Não verificado no celular.

### 2026-10-18 — equipar itens corrigido e habilidades usáveis na aba Jogo

- **Correção:** equipar/desequipar itens (e excluir item, habilidade ou trilha, e registrar
  evento) eram desfeitos logo após salvar: o auxiliar `run` da ficha devolvia `undefined` também
  no sucesso de ações sem retorno, e a tela tratava isso como falha. Agora devolve `true` (site e
  app). O banco estava correto; novo teste `test/rls/equip.test.ts` confirma que o dono equipa e
  desequipa.
- **Ficha na campanha (site e app):** a aba Jogo mostra só as habilidades usáveis (com usos ou
  custo de ação, além de ataques e magias); as características passivas ficam na aba Atributos.

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não verificado no navegador ou no
celular.

### 2026-10-18 — armas equipadas, blocos vazios, comunidade e menu encolhível

- **Aba Jogo:** ataques de armas do inventário só aparecem com a arma equipada (ataques sem arma,
  como o desarmado, sempre aparecem; regra `isAttackAvailable` em rpg-systems, com teste). Vale
  para a lista de ataques e para as ações do turno, no site e no app.
- **Blocos vazios** (magias, habilidades usáveis) não aparecem na aba Jogo da campanha.
- **Sistemas da comunidade:** nova aba no site (`/comunidade`) e no app, com "Em breve".
- **Menu lateral do site encolhível** (só ícones); a escolha fica salva no navegador.

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não verificado no navegador ou no
celular.

### 2026-10-18 — efeitos visuais (dragão do carregamento e brasas)

- **Carregamento com dragão** (site e app): silhueta do dragão (game-icons.net, CC BY 3.0) soprando
  chamas animadas que esfriam de âmbar para vinho; usado em `LoadingState` e nas telas de
  carregamento das rotas do site. Com movimento reduzido (sistema ou perfil), fica parado.
- **Site:** brasas subindo devagar no fundo, entrada suave do conteúdo, cartões de campanha e
  personagem que sobem com brilho ao passar o mouse, resultado do dado "saltando" (verde no 20
  natural, vermelho no 1) e brilho pulsante no cartão do turno quando é a sua vez.
- **App** (Reanimated, já incluído no APK; sem build nativo): telas entram deslizando, filete do
  cartão de destaque pulsa como brasa e o resultado do dado salta.

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram; um quadro do dragão foi
renderizado para conferir a composição. A animação em si não foi vista rodando no navegador nem
no celular.

### 2026-10-18 — livros oficiais por campanha e app mais enxuto

- **Conteúdo do sistema na campanha** (site e app, criação e configurações): "Sistema base" (só o
  SRD 5.2.1) ou "Base + livros oficiais", com 50 livros de D&D 5e (2014 e 2024) em 6 categorias
  (básicos, opções de personagem, monstros, mestre/itens, cenários, aventuras). Fica em
  `character_rules.sourcebooks` (JSON, sem migração; ids validados). Os livros têm direitos da
  Wizards: o Codexveil não traz o conteúdo deles, a escolha informa à mesa o que vale e aparece
  nas regras da campanha.
- **App:** menu inferior só com ícones; painel sem atalhos de criar (ficam nas abas Campanhas e
  Personagens); regras de criação da campanha só aparecem para o jogador enquanto ele não tem
  personagem ou o personagem ainda não cumpre as regras.

Verificações: `pnpm check` (20 tarefas; rpg-systems 144 testes) e `pnpm build` passaram. Não
verificado no navegador ou no celular.

### 2026-10-18 — links só dos livros liberados

- A aba Links (site) e os links da campanha (app) mostram as fontes gratuitas e só os livros que o
  mestre liberou (`dnd5eCampaignLinks`), cada um com a página dele no D&D Beyond (endereços
  conferidos por HTTP; Theros leva ao catálogo). Sistema base: só o gratuito.
- Pedido de transcrever os livros pagos (Xanathar, Tasha etc.) para automatizar a criação: não
  feito, por serem conteúdo protegido (o repositório é público). Alternativa proposta ao
  responsável: editor de conteúdo da mesa (cadastrado por ele, privado à campanha) e conteúdo de
  terceiros com licença aberta.

### 2026-10-18 — livros pagos só com o link da página oficial

- **Pedido do responsável:** os livros não precisam estar no Supabase. O trabalho em andamento de
  importar o conteúdo dos livros para a conta (tabelas `book_packs` e `book_entries`, migração
  `20261018140000_book_packs.sql`, página "Meus livros" e o conteúdo dos livros na criação e na
  subida de nível) foi **descartado antes de publicar**: a migração nunca foi aplicada e nada
  disso foi para o `main`. O código ficou guardado num `git stash` local desta máquina ("livros
  importados no Supabase…"), caso volte a ser útil.
- **Escolha dos livros** (criação e configurações da campanha, no site e no app): aviso de que são
  livros pagos, vendidos pela Wizards na página oficial, com o link da página de cada livro; as
  fontes gratuitas (regras gratuitas de 2024, SRD 5.2.1 e D&D Beyond) ficam com o link direto.
- **Regras da campanha no assistente de criação:** o texto diz que os livros liberados são pagos e,
  no site, traz o link oficial de cada um.
- **Aba Links:** "Gratuitos" com leitura direta no site oficial; "Livros da campanha" avisa que são
  pagos e leva à página oficial de cada um.

Verificações: `pnpm check` 20/20 (rpg-systems 144 testes; banco 180, com 11 ao vivo pulados; domain
66; ui 33; validation 15; web 12) e `pnpm build` 2/2. Sem migração. Não verificado no navegador
nem no celular.

### 2026-10-18 — capa da campanha, classes por seletor, multiclasse e talentos

- **Capa da campanha** (backend já existia): o mestre escolhe a imagem ao criar a campanha (vai
  junto com o formulário, já reduzida no navegador; limite das Server Actions em 3 MB) e troca ou
  remove em Configurações. A capa aparece nos cartões do Painel e da lista de Campanhas, no site
  e no app; sem capa, um fundo com as iniciais. Os participantes leem pela regra de Storage que
  já existia.
- **Nova campanha (site):** a página usa a largura toda: capa ao lado de nome, descrição e
  sistema; as regras de criação ficam em grade nas telas largas (consulta de contêiner, então as
  Configurações continuam numa coluna).
- **Classes sem digitação** (aba Personagem, site e app): classe, nível, subclasse e dado de vida
  vêm das regras. Fichas antigas com classe escrita à mão ganham um seletor das classes do SRD.
  O nível só muda pela subida de nível.
- **Multiclasse na subida de nível** (site): o seletor "Classe que sobe de nível" traz as classes
  da ficha e as classes novas. Pré-requisito do SRD 5.2.1 (13 no atributo principal da classe
  nova e das atuais; "ou"/"e" conforme a classe), treinamentos da classe nova
  (`MULTICLASS_TRAINING`, com perícia e instrumento por seletor), dado de vida da classe nova,
  magias do 1º nível e espaços de magia pelo nível de conjurador somado (metade arredondada para
  cima para paladino e patrulheiro). No app, a ficha só mostra as classes e orienta usar o site.
- **Talentos no aumento de atributo:** a lista ficava vazia porque só oferecia talentos gerais (o
  SRD só tem Agarrador além do aumento). Agora, pelas regras de 2024, entram também os de origem
  (Alerta, Atacante Selvagem, Habilidoso com 3 perícias, Iniciado em Magia com lista, truques,
  magia e atributo), os de estilo de luta para quem tem Estilo de Luta e as dádivas no 19º nível,
  todos por seletor.
- **Imagens oficiais de classes e espécies:** não adicionadas. Comprar os livros dá o direito de
  ler, não de redistribuir a arte da Wizards num repositório e num site públicos. O assistente
  continua com os ícones do game-icons.net e o link para a página oficial.

Verificações: `pnpm check` 20/20 (rpg-systems 150 testes, com 6 novos de multiclasse e talentos;
banco 180, com 11 ao vivo pulados; domain 66; ui 33; validation 15; web 12) e `pnpm build` 2/2.
Sem migração. Não verificado no navegador nem no celular (envio de capa, telas novas e
multiclasse ainda não foram usados de verdade).

### 2026-10-18 — livros na ficha, personagens com imagem e dados só com a sessão

- **Livros na criação da ficha** (site e app): na ficha pessoal, o passo Início traz o seletor
  "Sistema base" ou "Base + livros oficiais" (pagos, com link da página oficial); numa campanha,
  aparecem os livros escolhidos pelo mestre, sem seleção. A escolha fica em
  `sheet.identity.sourcebooks` (sem migração; valores inválidos viram lista vazia). No servidor e
  no app, a ficha de campanha recebe os livros do mestre. Na aba Personagem, a ficha pessoal troca
  os livros pelo mesmo seletor.
- **Vincular à campanha:** a ficha não entra se usar livros que o mestre não liberou (a lista de
  pendências diz quais). Fichas de outro sistema já não aparecem na lista e o banco recusa.
- **Aba Personagens com imagem** (site e app): cartões com o retrato em destaque ou o ícone da
  classe, como os de campanha.
- **Dados em "Meu personagem"** (site): os botões continuam, mas só rolam com a sessão em
  andamento (vão para o mural); antes disso, ou com dados presenciais, o clique avisa
  "Rolagem indisponível". Na página da ficha, as rolagens de teste continuam locais.

Verificações: `pnpm check` 20/20 (rpg-systems 152 testes; banco 180, com 11 ao vivo pulados) e
`pnpm build` 2/2. Sem migração. Não verificado no navegador nem no celular.

### 2026-10-18 — subida de nível e capa da campanha no app

- **Subida de nível no app** (aba Personagem da ficha, botão "Subir de nível"): as mesmas regras do
  site, só com seletores: a classe que sobe ou uma classe nova (multiclasse, com os pré-requisitos e
  o motivo de cada bloqueio), perícia e instrumento da classe nova, vida pela média ou pelo dado,
  aumento de atributo ou talento (Habilidoso e Iniciado em Magia com as escolhas deles), magias,
  invocações e Metamagia. Grava recursos, vida, habilidades e o marco, como o site.
- **Capa da campanha no app:** o mestre escolhe a capa ao criar a campanha e troca ou remove na
  central da campanha; a capa aparece no topo da central para todos.

Verificações: `pnpm check` 20/20 e `pnpm build` 2/2. Sem migração e sem mudança nativa (o app
recebe por atualização OTA). Não verificado no celular.

### 2026-11-10 — revelações, retrato no grupo, ruído da call e mapa

- **Revelações** (aba nova no site e atalho no app): o mestre entrega textos e imagens fora do
  roteiro, para todos ou para personagens escolhidos; pode preparar e revelar na hora. Tabela
  `campaign_handouts` com RLS (jogadores só leem o que foi revelado para eles), imagens em
  `campaigns/{campanha}/handouts/{id}/` com a mesma regra, tempo real.
- **Retrato no grupo:** `characters.share_portrait` (ligado por padrão). Card "Retrato no grupo"
  na ficha (D&D, Tormenta20, Assimilação). Sem retrato, o grupo vê o token do mapa.
- **Redução de ruído da call (site):** o botão usava `applyConstraints`, que não religava a
  supressão num microfone aberto; agora usa o RNNoise (AudioWorklet + WASM em
  `public/audio/rnnoise`, MIT/BSD) e, sem suporte, reabre o microfone com `restartTrack`.
- **Mapa:** no app o mestre move qualquer token (antes só o próprio, pela função de jogador);
  no site o mapa ajusta o zoom à área ao abrir e a aba do jogador usa a largura toda.

Migração `20261110100000_handouts_and_portraits.sql` **ainda não aplicada** (CLI do Supabase sem
login nesta sessão). Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram; testes novos
`handouts.test.ts` (3) e publicação do Realtime atualizada. Não verificado no navegador, no
celular, nem o áudio da call.

- Botão do retrato também no card **Grupo** da Visão geral da campanha (o jogador vê o próprio
  personagem com "Mostrar meu retrato"); `PartyCharacter.sharePortrait` exposto.

### 2026-11-11 — fotos e tokens do grupo com fichas ocultas (correção)

- **Causa:** as políticas de leitura das imagens de personagem no Storage consultavam
  `public.characters` com as permissões de quem lê; com as fichas do grupo ocultas (e com as
  fichas de NPC, privadas do mestre) o RLS escondia a linha e a imagem nunca era liberada. O
  mapa também buscava a imagem lendo `characters`. Resultado: grupo e mapa só com as iniciais.
- **Correção:** `private.can_read_character_image` (security definer) na política única
  "Retratos e tokens: participantes da campanha leem" (migração
  `20261111110000_character_image_read_fix.sql`) e `public.list_character_token_images`
  (migração `20261111100000_party_token_images.sql`), usada por `tokenImagePaths` no site e no
  app. NPCs: imagem só enquanto visíveis num mapa ativo. Ambas aplicadas em produção.
- Testes novos: `test/rls/token-images.test.ts` (2). `pnpm check` (20 tarefas) passou. Não
  verificado no navegador.

- Fotos do card **Grupo** clicáveis (abrem em tela cheia), a sua e as dos outros jogadores.

### 2026-11-12 — aba Jogo: vida/mana, painel de dados, layout e chat do Tomo

- Card Personagem: − e + de 1 em 1 na vida e na mana (`ResourceStepper`, operação atômica
  `adjust_character_resource`; a vida desce como dano). Moedas continuam só leitura.
- Painel de dados: clicar no dado só escolhe o dado (não rola); seleção de **atributo**
  (`characterAttributeBonuses`, D&D e Tormenta20) e perícia montam a expressão, que continua
  editável; modos na ordem Desvantagem · Normal · Vantagem.
- Layout: mural de rolagens abaixo do mapa, na mesma largura; Sessão abaixo do Combate; a
  mesinha de dados fica à direita. Cabeçalho dos cards quebra linha (o título "Combate" não fica
  mais coberto pelos selos).
- Chat avulso do Tomo: nunca foi para o banco (fica no `sessionStorage` da aba); agora some
  24 h depois da primeira mensagem, como a Taverna.

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não verificado no navegador.

- Aba Jogo: embaixo do mapa fica a **mesa de dados** (resultado grande); o mural de rolagens
  volta para a coluna da direita, abaixo dos dados.

- Painel de dados: perícia + outro atributo troca o atributo padrão da perícia pelo escolhido
  (ex.: Conhecimento com Constituição = bônus da perícia − Int + Con); o rótulo da rolagem mostra
  "Conhecimento (Constituição)". `characterSkillBonuses` agora informa o atributo de cada perícia.

### 2026-11-12 — extras do Ordem 2 (Beta)

- `scripts/books/ordem2.py` ganhou `--extras "<pasta>=<missão>"`: handouts, mapas e tokens dos
  zips de extras entram no pacote privado. Pacote Beta regerado (60 handouts/tokens, 8 mapas, 59
  imagens, 36,2 MB) e validado; fica fora do Git e **falta importar** em Meus livros. Pendentes:
  extras do Alpha (zip Elite + Recrutas) e remapear páginas para o PDF Beta 1.1. Detalhes em
  `ORDEM2.md`.

- Ordem 2 Beta com extras **importado** na conta do responsável (119 entradas, 59 imagens; conferido no banco). Alpha segue pendente da senha do PDF e dos extras.

- Ordem 2 Alpha com extras (Atos I e II, fichas e históricos) gerado, auditado e **importado** (166 entradas, 76 imagens; conferido no banco).

- Beta 1.1 do Ordem 2 investigado e **não processado**: páginas mapeadas, mas a diagramação nova (fontes) quebra a leitura de narração, pontos de interesse e criaturas. Detalhes e próximo passo em `ORDEM2.md`.

- **Retomar:** auras dos dados só para o criador — plano e mapa do código em `PROXIMOS_PASSOS.md` ("Continuidade: auras dos dados"). Nada implementado ainda.

### 2026-11-14 — mestrar a sessão: testes com achado, liberação e fichas no roteiro

Pedido do QA (Ordem Paranormal 2), feito para **todos os sistemas**:

- **Bloco novo "Teste"** (`check`: perícia, DT, rolagem do mestre, achado). No editor do roteiro
  entra como qualquer bloco. Na aba **Sessão**, o painel de liberação mostra **Rolar** (rola em
  segredo, só os mestres veem no mural, e diz se passou da DT) e **Liberar achado**. O jogador vê
  um quadro "Achado · Perícia · DT" com o que descobriu (site e app). Sem campo de nota: liberado,
  o bloco inteiro vai ao jogador; observações do mestre ficam em notas privadas.
- **Missão do Ordem pronta para mestrar:** narração ("Leia em voz alta"), descrição de cada ponto
  de interesse, mapas e cada achado saem marcados "para liberar na mesa"; cada linha "perícia ·
  DT" vira um bloco de Teste; o contexto continua em nota privada. Missões já montadas antes
  continuam no formato antigo: para o novo, usar "Usar esta missão na campanha" de novo.
- **Fichas no roteiro:** na leitura do roteiro, o mestre vê a ficha completa logo abaixo de cada
  NPC ou monstro (`CreatureSheet`: D&D, Tormenta20, Assimilação e Ordem 2).
- Migração `20261114100000_session_check_block.sql` (tipo `check`, validação no banco e
  `grant insert (revealable)` — a criação de blocos já marcados era recusada). Aplicada.

Verificações: `pnpm check` (20 tarefas; banco 252 testes, incluindo `check-block.test.ts`;
rpg-systems 295) e `pnpm build` passaram. Não verificado no navegador nem no celular.

### 2026-11-15 — correção: "Usar esta missão na campanha" falhava

- **Sintoma (QA):** "Alguns dados não são válidos" ao montar uma missão do Ordem 2.
- **Causa:** o bloco de imagem do mapa no roteiro apontava para `campaigns/<id>/maps/...`, mas
  `session_blocks` só aceita imagens de roteiro na pasta da sessão (`session_blocks_image_path`);
  o banco recusava e a montagem inteira falhava. Reproduzido em teste.
- **Correção:** o mapa da mesa continua em `maps/`; o bloco do roteiro usa uma cópia em
  `campaigns/<id>/sessions/<sessão>/` (`sessionImagePath`), que é a pasta que o "Liberar" mostra
  aos jogadores. Teste `test/rls/mission-map-block.test.ts`. Sem migração.

Verificações: `pnpm check` (20 tarefas; banco 253 testes) e `pnpm build` passaram. Não verificado no
navegador.

### 2026-11-15 — auras dos dados (somente criador)

- Seis auras em "Meus dados": Sangue, Tempestade, Gelo, Arcana, Sombra e Sagrada. O seletor só
  aparece para contas de criador; a prévia mostra a aura atrás do dado e, na mesa de dados, ela
  emana enquanto o dado de quem rolou está na mesa (CSS; parada com movimento reduzido).
- Banco (migração `20261115100000_dice_auras.sql`): `profiles.creator_features` (o usuário não
  altera; só a administração liga), `user_dice.aura` com gatilho que recusa para quem não é
  criador, e gatilho que remove `preferences.dice.aura` de quem não é criador.
- Flag ligada só na conta do responsável por comando avulso no banco (o e-mail não fica em
  arquivo). Conferido: 1 criador.
- Teste `test/rls/dice-auras.test.ts`. A seção "Continuidade: auras dos dados" foi concluída.

Verificações: `pnpm check` (20 tarefas; banco 254 testes) e `pnpm build` passaram. Não verificado no
navegador.

### 2026-11-15 — auras dos dados viram efeitos de partículas

- A aura em CSS atrás do dado (que não aparecia na caixinha de dados) foi trocada por partículas
  num canvas 2D (`components/dice/aura-fx.ts`) que **saem do próprio dado enquanto ele rola**,
  seguindo a posição dele na tela: mini raios (Tempestade), gotas (Sangue), flocos (Gelo),
  faíscas violeta (Arcana), fumaça (Sombra) e brilhos dourados (Sagrada).
- **Crítico (20 natural ou margem do ataque):** o tema toma a tela inteira por ~3 s — chuva de
  raios com clarões, chuva de sangue, nevasca, chuva arcana, sombra fechando pelas bordas e feixes
  de luz. Com a mesa grande aberta, o efeito sai só de lá (sem duplicar com a caixinha).
- Funciona na caixinha de dados e na mesa da aba Dados (`throwDice` recebe `aura` e `critical`).
  Com movimento reduzido, nada é desenhado.
- "Meus dados": layout refeito (área de desenho mais estreita, configurações ocupando o resto),
  prévia com as partículas ao vivo e botão "Testar crítico"; botões de aura sem sobreposição.
- Removidos `dice-aura.tsx` e as regras `.dice-aura` do `globals.css`. Sem migração.

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não verificado no navegador.

### 2026-11-15 — auras 2: emanando do dado, críticos com som, 4 temas novos e liberação para amigos

- A aura agora **emana da borda do dado**, como chakra: labaredas do tema sobem da borda e um
  halo acompanha o dado. A Arcana mostra um **anel de runas girando** em volta do dado; a Sagrada,
  uma auréola. Forte enquanto rola; mais fraca enquanto o dado fica na mesa.
- **Críticos refeitos**, com **"CRÍTICO!" no centro da tela**:
  - Tempestade: chuva de raios com clarões.
  - Sangue: jatos jorrando das bordas e respingos escorrendo na tela.
  - Gelo: a tela congela (vidro embaçado e gelo crescendo das bordas).
  - Arcana: círculos mágicos de runas girando.
  - Sombra: a sombra fecha a tela.
  - Sagrada: o céu se abre em raios de luz, com auréola e penas caindo.
- **Auras novas:** Engrenagens (engrenagens, faíscas e arcos elétricos; no crítico, engrenagens
  gigantes girando nos cantos), Floresta (folhas e vaga-lumes; cipós crescendo), Fogo (chamas e
  brasas; a tela pega fogo) e Dragão (chamas, escamas e fumaça; um dragão cruza a tela cuspindo
  fogo).
- **Som nos críticos**, sintetizado no navegador (`aura-sound.ts`, sem arquivos): trovão,
  coração e jorro, gelo trincando, arpejo arcano, grave sombrio, coro, engrenagens, vento e
  pássaros, labareda e rugido. Dá para desligar em "Meus dados" (vale para o navegador).
- Efeitos e som aparecem **para todos da mesa**: cada um desenha a rolagem dos outros com o dado
  de quem rolou. O "Crítico!" padrão some quando o dado tem aura (o efeito do tema substitui).
- "Meus dados": cartões sem limite de largura (a tela não fica mais cortada), botões **"Testar
  rolagem"** (o dado tomba pela prévia com a aura) e "Testar crítico".
- **Auras dos amigos** (só na conta de criador): lista de amigos; ao clicar em um, aparecem
  todas as auras para marcar as liberadas. O amigo passa a ver e usar só as liberadas.
- Banco: migração `20261115110000_dice_auras_more.sql` (aplicada), teste
  `test/rls/dice-aura-grants.test.ts`.

Verificações: `pnpm check` (20 tarefas; banco 255 testes) e `pnpm build` passaram;
`supabase db push --dry-run` conferido antes de aplicar. Os efeitos e sons não foram vistos no
navegador por mim.

### 2026-11-15 — auras: desempenho, aura na caixinha e na mesa, Dragão removido

- **Travava o PC ao testar a rolagem:** cada partícula recriava degradês e `shadowBlur` a cada quadro. Agora brilhos, chamas, fumaça e runas são desenhados uma vez em pequenos canvases e só copiados; o gelo e os cipós crescem numa camada desenhada uma vez por galho; os círculos de runas, as engrenagens gigantes e os raios da Sagrada viram camadas prontas. Também: no máximo ~60 quadros/s, resolução limitada (1x no crítico, 1,5x na aura) e menos partículas (limite 450).
- **Aura não aparecia na caixinha nem na mesa** com dado vinculado ao personagem: o carregamento do dado do personagem não lia a coluna `aura`. Corrigido em `dice-look.ts`.
- **Dragão removido** a pedido (efeito ruim): migração `20261115120000_dice_aura_no_dragon.sql` (aplicada) limpa quem a usava.

Verificações: `pnpm check` (20 tarefas; banco 255 testes) e `pnpm build` passaram. Desempenho e efeitos não medidos no navegador por mim.

### 2026-11-15 — aura Esqueleto

- Nova aura **Esqueleto**: no dado, chamas fantasmagóricas verde-pálidas, ossos girando para fora e caveirinhas-espírito subindo. No crítico, uma **caveira gigante gargalhando** no centro (o queixo bate, olhos verdes acesos), ossos chovendo e névoa verde; o "CRÍTICO!" desce para baixo da caveira. Som: gargalhada sintetizada ("ha-ha-ha" por formantes) com ossos chacoalhando.
- Migração `20261115130000_dice_aura_skeleton.sql` (aplicada); teste de auras cobre a nova.

Verificações: `pnpm check` (20 tarefas; banco 255 testes) e `pnpm build` passaram. Não visto nem ouvido no navegador por mim.

### 2026-11-15 — oito auras novas e ícones das auras

- **Olho Cósmico:** estrelas sugadas em espiral e disco girando no dado; no crítico a tela racha e um olho gigante abre, olha em volta e pisca.
- **Cartas do Destino:** cartas de tarô girando no dado; no crítico três cartas caem e viram (A Lua, O Crítico, O Sol).
- **Glitch:** pixels e 0/1 saindo do dado; no crítico a página "buga" (filtros rápidos), chuva de caracteres, faixas e chiado.
- **Tinta:** pinceladas girando e respingos; no crítico um pincel pinta um ensō que respinga e escorre.
- **Abissal:** bolhas e peixinhos luminosos; no crítico a tela enche de água, um tentáculo passa e a água esvazia.
- **Tempo:** mostrador com ponteiro em volta do dado; no crítico tudo fica sépia, um relógio gigante gira para trás e a cor volta num clarão.
- **Ouro:** moedas saltando; no crítico chove ouro e as moedas quicam e se empilham.
- **Sapo Rei:** moscas zumbindo; no crítico um sapo de coroa sobe, pega o "CRÍTICO!" com a língua e engole.
- Cada aura tem som próprio sintetizado e um **ícone** (`aura-icons.tsx`) usado no seletor e na liberação para amigos.
- Migração `20261115140000_dice_auras_eight.sql` (aplicada).

Verificações: `pnpm check` (20 tarefas; banco 255 testes) e `pnpm build` passaram. Efeitos e sons não vistos no navegador por mim.

### 2026-11-15 — mesa de teste em "Meus dados" e auras mais leves

- "Testar rolagem" agora rola um **d20 de verdade numa mesa 3D** (`dice-test-table.tsx`) com o dado como está no editor (desenho, cores, fonte e aura, mesmo sem salvar). "Rolar um 20" tira 20 e mostra o crítico completo da aura. O antigo "Testar crítico" (só o efeito) saiu.
- Auras em volta do dado com metade das partículas e do brilho (`AURA_INTENSITY`); os críticos seguem iguais.

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não visto no navegador por mim.

### 2026-11-15 — mesa de teste com vários dados

- A mesa de teste de "Meus dados" monta a rolagem: d4, d6, d8, d10, d12 e d20 (até 10 dados), com botão para voltar a 1d20. Mostra a soma e o valor de cada dado; o crítico (efeito da aura) dispara com 20 natural em qualquer d20, e "Rolar um 20" garante um.

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não visto no navegador por mim.

### 2026-11-15 — sete auras novas e correção do Glitch

- **Vampiro** (morcegos; lua de sangue e revoadas), **Bardo** (notas; holofotes, equalizador e fanfarra), **Arco-íris** (brilhos coloridos; arco-íris crescendo com nuvens), **Veneno** (bolhas e gotas; nuvens tóxicas e ☣), **Gato** (pegadas; patada que rasga a tela, pegadas e miau), **Meteoro** (brasas e pedras; chuva de meteoros e impacto com onda de choque) e **Festa** (confetes; canhões de confete e balões). Cada uma com som e ícone.
- **Glitch preso:** dois "sustos" sobrepostos guardavam o filtro bugado como "anterior" e a página ficava com cores invertidas. Agora o filtro sempre volta a vazio, com uma limpeza garantida no fim do crítico.
- Migração `20261115150000_dice_auras_seven.sql` (aplicada).

Verificações: `pnpm check` (20 tarefas; banco 255 testes) e `pnpm build` passaram. Não visto no navegador por mim.

### 2026-11-15 — críticos refeitos, Vento e Ritual

- **Sombra:** a escuridão fecha a tela até sobrar um círculo de luz no texto, com tentáculos de sombra e olhos no escuro; depois recua.
- **Abissal:** kraken — a água sobe, um olho gigante surge e quatro tentáculos esmagam a tela, rachando onde batem (tremor e destroços).
- **Bardo:** partituras ondulando com notas correndo, clave de sol e explosão de notas; som virou melodia de alaúde.
- **Gato:** um gato espia do rodapé e dá tapas no "CRÍTICO!" até jogá-lo para fora da tela; mia no fim.
- **Festa:** bola de espelhos com luzes varrendo a tela, fogos de artifício sincronizados com o som e confete.
- **Engrenagens:** trens de engrenagens engatadas no alto e embaixo, engrenagem enorme atrás do texto, vapor, faíscas e arcos elétricos.
- **Floresta:** árvores crescendo do chão com folhas e flores, pétalas caindo.
- **Veneno:** a fumaça tóxica sobe de baixo.
- **Tinta:** papel de arroz por trás, pincelada mais grossa e carimbo vermelho.
- **Esqueleto:** lápides sobem do chão e mãos de esqueleto saem da terra.
- **Gelo:** cobre a tela inteira e, no fim, se estilhaça em cacos (com som).
- **Sapo Rei:** a língua agora sai da boca (era desenhada por trás do sapo).
- **Glitch:** 10% de chance de a página ficar em negativo até recarregar (de propósito).
- **Olho Cósmico:** mais hostil (veias, íris em brasa, pupila em fenda, pálpebra franzida e olhar fixo).
- **Novas:** **Vento** (redemoinho no dado; tornado com detritos e uma vaca no crítico) e **Ritual** (pentagrama girando no dado; pentagrama demoníaco traçado com velas, runas e chamas no crítico).
- Momentos compartilhados entre cena e som em `AURA_TIMINGS` (`aura-sound.ts`). Migração `20261115160000_dice_aura_wind.sql` (aplicada).

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não visto nem ouvido no navegador por mim.

### 2026-11-15 — resultado só depois do dado cair

- O mural de rolagens e o cartão da última rolagem mostravam o número antes de os dados 3D pararem. Novo `components/dice/roll-reveal.ts`: a caixinha marca a rolagem como "rolando" ao começar e libera quando os dados param (ou quando a mesa grande avisa). O mural esconde a linha nova (e o total da ação ligada a ela) até lá, e `useDice().roll` só devolve o resultado depois disso. Sem dados 3D na página nada é segurado; há limites de 2 s (mural esperando a caixinha) e 9 s (animação).

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não visto no navegador por mim.

### 2026-11-15 — call que não cai, transcrição completa e na ordem, Garras

- **Call caía ao trocar de aba:** a página da call desmontava o LiveKit e o fim da conexão era tratado como "sair" (marcava a saída e redirecionava). A call agora vive no layout (`ActiveCallProvider`): continua ao navegar, com barrinha flutuante fora da página, e reconecta sozinha em quedas.
- **Transcrição incompleta:** depois de cada silêncio o navegador encerra a escuta e o código esperava cada vez mais para voltar (até 15 s), perdendo falas; agora volta em 150 ms (espera crescente só em falha de rede) e retoma quando a aba volta ao primeiro plano. Também continua ao trocar de página.
- **Transcrição fora de ordem:** o horário vinha do relógio de cada computador; o banco agora usa o próprio relógio. O início da fala é o primeiro resultado parcial (antes era o fim da fala anterior). Teste novo em `calls.test.ts`.
- **Garras** (pedido de um amigo): arranhões verdes no dado; no crítico dois golpes rasgam a tela com cortes verdes, tremor e rugido de urso.
- **Arco-íris:** pote de ouro na ponta, com moedas pulando. **Cartas do Destino:** três cartas sorteadas entre os 22 arcanos maiores.
- **Tremor dos críticos** (Abissal, Meteoro, Vento, Gato, Garras): mexia no `transform` do `<body>` e fazia a tela "bugar"; agora só o efeito treme.
- Migrações `20261115170000_transcript_server_clock.sql` e `20261115180000_dice_aura_claw.sql` (aplicadas).

Verificações: `pnpm check` (20 tarefas; banco 256 testes) e `pnpm build` passaram. A call e a transcrição não foram testadas ao vivo por mim (precisam de mais de uma pessoa).

### 2026-11-15 — falhas críticas das auras

- **1 natural com aura:** `criticalFailBurst` (em `aura-fx.ts`) mostra a versão fracassada da aura, para todos da mesa: "FALHA CRÍTICA" no centro, que balança e despenca, vinheta cinza e trombone triste (`playFailSound`). Uma cena para cada uma das 29 auras: gotinha de sangue, nuvenzinha chovendo, flocos derretendo, círculo arcano que explode em fumaça, escuridão piscando como lâmpada ruim, auréola torta que cai, engrenagem quicando e mola, mudinha que murcha, fósforo que apaga, caveira que desmonta, olho com sono (Zzz), cartas esparramadas com O Louco, tela azul do glitch, borrão de tinta, patinho de borracha, relógio que quebra, uma moeda só rolando, sapo que erra a língua e cai, morcego que se esborracha na tela, partitura que arrebenta, arco-íris cinza, bolha de veneno que deixa o texto verde, pata que empurra o texto para fora, pedrinha que bate no texto, balão murchando, redemoinho minúsculo, pentagrama torto com velas apagando e arranhão fraquinho com unha quebrada.
- `throwDice` recebe `fumble`; caixinha e mesa disparam no 1 natural (o aviso padrão de falha some quando há aura). Mesa de teste ganhou "Rolar um 1".

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não visto nem ouvido no navegador por mim.

### 2026-11-15 — Engrenagens reformuladas e dez auras novas

- **Engrenagens (de novo):** uma máquina se monta em volta do texto — engrenagens chegam voando e engatam na central, manômetro sobe até o vermelho, pistões bombeiam e, quando a pressão estoura, apito a vapor, jatos de vapor e tudo acelera. Som novo (clangs, catraca acelerando, apito e chiado).
- **Novas (crítico / falha):** Necromante (zumbis brotam e cambaleiam / só uma mão sai e cai), Pirata (navio disparando canhões e baú abrindo / barquinho de papel afundando), Samurai (corte que abre a tela, kanji 斬 e pétalas / katana quebra), Kaiju (pisada gigante com rachaduras e rugido / lagartixa), Cyberpunk (grade neon, sol sintético, letreiros e drone / letreiro queimando e caindo), Lobisomem (lua cheia, lobo uivando, olhos vermelhos / nuvem na lua e cachorrinho latindo), Sereia (canto em ondas coloridas e tela ondulando / canto desafinado que trinca o vidro), Alquimia (círculo de transmutação, frascos e clarão dourado; texto dourado / frasco explode e chamusca o texto), Fantasma (vidro embaça e "CRÍTICO!" é escrito com o dedo / escreve errado e apaga) e Abelhas (enxame forma a palavra "CRÍTICO!" / uma abelha pica e o texto incha). Cada uma com aura no dado, som e ícone; a Sombra passou a usar o ícone de lua.
- Migração `20261115190000_dice_auras_ten.sql` (aplicada).

Verificações: `pnpm check` (20 tarefas; banco 256 testes) e `pnpm build` passaram. Não visto nem ouvido no navegador por mim.

### 2026-11-16 — seis críticos refeitos

- Silhuetas desenhadas à mão (lobo, zumbis, pé, sereia) ficaram ruins; os críticos foram refeitos com clima, luz e olhares: **Kaiju** (escuridão, passos que tremem, olhos de réptil gigantes e rugido em ondas de choque), **Lobisomem** (lua cheia enorme, matilha de olhos vermelhos se aproximando, uivo em ondas e os olhos do alfa), **Sereia** (fundo do mar com raios de luz, águas-vivas e anéis perolados), **Fantasma** (tela fria, rosto avançando, neblina em volta do texto com "CRÍTICO!" escrito com o dedo e mão batendo no vidro — antes a tela só ficava branca), **Necromante** (círculo necromântico, braços de esqueleto rompendo do chão e almas em espiral) e **Samurai** (sol vermelho, pincelada de nanquim, quatro cortes e o corte final que parte o sol).
- Sons novos com eco (`withReverb`) e vozes por formantes (`voice`): uivo de dois lobos em harmonia, coro da sereia, coro dos mortos, rugido do kaiju, cortes e taiko do samurai, vulto e teremim do fantasma.

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não visto nem ouvido no navegador por mim.

### 2026-11-16 — Adestramento no painel de rolagem e pedidos de auras dos amigos

- **Adestramento sumia (Tormenta20):** o painel de rolagem (aba Jogo/Dados, site e app) só listava as perícias utilizáveis, então as que exigem treino (Adestramento, Atuação, Conhecimento, Misticismo…) sumiam para quem não era treinado. `characterSkillBonuses` agora lista todas (a aba Atributos já mostrava, com "*").
- **Cyberpunk:** crítico virou o **Sandevistan** (tela verde, HUD, chuva e cacos parados no ar, "CRÍTICO!" atravessando a tela com rastros coloridos e o tempo voltando de uma vez); falha virou **ciberpsicose** (tela vermelha instável, HUD de erro, humanidade caindo, texto tremendo).
- **Falhas novas:** Sombra = flashbang (granada quica e estoura num clarão com zumbido); Sagrada = diabinho que ri e cutuca o texto com o tridente; Olho Cósmico = dedo no olho (fecha, fica vermelho e lacrimeja). Sons extras de falha em `FAIL_EXTRAS` (`aura-sound.ts`).

Verificações: `pnpm check` (20 tarefas; rpg-systems 295 testes) e `pnpm build` passaram. Não visto no navegador por mim.

### 2026-11-16 — efeitos em qualquer página, Haki do Rei, Cthulhu e ajustes

- **Efeitos de crítico/falha em toda a campanha:** `CampaignRollEffects` (no layout da campanha) dispara o efeito da aura de quem rolou em páginas sem a caixinha de dados (Anotações, Biblioteca, Quadros…); onde há caixinha, ela continua disparando (sem duplicar).
- **Haki do Rei** (nova): raios pretos com brilho vermelho no dado; no crítico, ondas de pressão a cada batida, a página perde a cor por um instante e raios pretos rasgam a tela; falha com pressão fraquinha e uma mosca desmaiando.
- **Cthulhu** (nova): céu verde-podre, mar subindo, tentáculos esmagando e rachando a tela, o Grande Antigo surgindo do mar e abrindo os olhos, e a tela se estilhaçando no fim; falha com um polvinho que espirra tinta no texto.
- **Abelhas** removida a pedido (migração limpa quem usava).
- **Necromante:** os braços afundam de volta no círculo antes de ele apagar (antes ficavam sozinhos).
- **Bardo:** crítico virou cordas de alaúde gigantes vibrando cada vez mais forte até estourarem uma a uma, com notas e faíscas.
- **Lobisomem:** refeito com lua gigante e o lobo uivando no penhasco (silhueta com curvas), pulso da lua e clarão prateado; uivo mais natural.
- Migração `20261116100000_dice_aura_haki.sql` (aplicada).

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não visto nem ouvido no navegador por mim.

### 2026-11-16 — nove temas inspirados em animes, filmes e D&D

- Pedidos inspirados em obras conhecidas viraram temas próprios (sem desenhar os personagens nem usar o áudio original; sons sintetizados que lembram): **Deus do Sol** (desenho animado em preto e branco, sol gargalhando, tambores; falha: soberano oculto num trono), **Aceleração do Tempo** (dias e noites cada vez mais rápidos, estrelas riscando, relógio disparando; falha: relógio trava e passa um caracol), **Tarrasque** (do SRD de D&D: fenda de lava, dorso de espinhos, chifres e urro; falha: dormindo e roncando), **Vazio Roxo** (azul puxa, vermelho empurra, fundem no roxo que apaga uma faixa da tela; falha: "CRÍTICO!" cortado ao meio), **Roda da Adaptação** (roda de oito raios girando em estalos e luz dourada; falha: milhares de cortes), **Esfera de Captura** (captura o "CRÍTICO!" e balança três vezes; falha: estoura e ele foge), **Lorde Sombrio** (respiração mecânica, lâmina vermelha retalhando a tela; falha: lâmina engasga e desliga), **Caderno Sombrio** (caneta escreve "CRÍTICO" à mão e a palavra arde; falha: maçã mordida) e **Sete Esferas** (esferas formam um círculo e um dragão de luz sobe; falha: esferas racham).
- **Haki do Rei:** som refeito (pulso grave que infla e explode, estática e vento de choque) e falha mais visível (tela escurece, anel murcha, raiozinhos, suor e a mosca desmaiando). **Cthulhu:** falha mais caprichada (polvinho pula e solta uma nuvem enorme de tinta).
- Migração `20261116110000_dice_auras_nine.sql` (aplicada).

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não visto nem ouvido no navegador por mim.

### 2026-11-21 — 15 auras refeitas e reativadas

- As auras feitas pelo Codex com ilustrações geradas coladas na tela (e depois desativadas como "Em breve") foram reescritas como animação própria, sem imagem de personagem, com som sintetizado e falha nova: Deus do Sol (soco de borracha e POW!), Tarrasque (espinhos rompendo o chão), Sans (caixa de batalha, ossos e canhões-caveira; falha "* Mas nada aconteceu."), Hollow Knight (golpes em crescente e explosão de alma com vazio), Doutor Destino (placas de armadura e runas esmeralda), Zoro (três cortes e redemoinho de lâminas; falha: perdido com a bússola), Buraco Negro (disco de acreção e colapso), Fullmetal (palmas, círculo e pontas de pedra; falha: rebote), Sahur (taco batendo "TUNG!" e "SAHUR!"), Homem-Aranha (teias dos cantos e teia gigante), Akatsuki (lua vermelha, nuvens vermelhas e corvos), Hisoka (cartas cravando e fios elásticos), Valorant (mira, fumaça e artefato detonando), League (subida de nível e cinco espadas; falha: cristal partindo) e Mario (blocos, moedas, canos e estrela; falha: buraco).
- Imagens em `public/efeitos/auras` removidas, junto com os auxiliares de imagem. `INACTIVE_DICE_AURAS` ficou vazia (mecanismo mantido). Migração `20261121100000_reactivate_dice_auras.sql` (aplicada).

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não visto nem ouvido no navegador por mim.

### 2026-11-21 — caveiras do Sans e o próprio Sahur

- **Sans:** os canhões-caveira foram redesenhados (`drawSkullBlaster`): crânio alongado de dragão com chifres, duas órbitas com o olho azul pulsando, narina, dentes e mandíbula que abre na dobradiça antes do raio.
- **Sahur:** o tronco de madeira com cara, bracinhos e pernas aparece na cena, pulando e levantando o taco a cada "TUNG!".

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Não visto no navegador por mim.

### 2026-11-22 — Vírus Retrô, imagem e som próprios no crítico e correção nos tokens

- **Vírus Retrô** (nova aura): desktop antigo, pop-ups pipocando, cursor sequestrado, assistente pulando de janela em janela e janela de erro "CRÍTICO!"; falha: antivírus põe tudo em quarentena. Usa a imagem própria do criador como o assistente, se houver.
- **Imagem e som do crítico** (conta de criador, em "Meus dados"): envio privado por aura (PNG/JPG/WebP e MP3/OGG/WAV/M4A, até 2 MB) para o armazenamento da conta, fora do código. No crítico, a imagem entra na cena e o som toca no lugar do sintetizado (até 8 s), para quem divide campanha. `components/dice/aura-media.ts` busca, assina e carrega antes do efeito (`throwDice` recebe `owner`).
- **Segurança:** jogador conseguia mover o token de personagem de outro jogador (bug de nulo em `move_my_token`); corrigido e o teste `maps.test.ts` voltou a passar. Tipos do banco regenerados (estavam fora de sincronia).
- Migrações `20261122140000_dice_aura_retro.sql` e `20261122150000_move_my_token_null_fix.sql` (aplicadas).

Verificações: `pnpm check` (20 tarefas) e `pnpm build` passaram. Envio e efeito não testados no navegador por mim.

- 2026-11-22: imagem própria do crítico aceita GIF (pasta `users/<conta>/auras/`, migração `20261122160000_aura_art_gif.sql`); o GIF anima por cima do efeito como elemento `<img>` posicionado a cada quadro. `pnpm check` (20/20) e `pnpm build` passaram; animação no navegador não verificada à mão.
