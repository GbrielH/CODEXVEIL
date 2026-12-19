# Modo Festa

RPG rápido para jogar junto na mesma sala. O mestre narra pela tela grande (site), cada jogador
escreve o que quer fazer no celular (app), todo mundo vota na melhor ideia e um d20 decide como ela
sai. Nome, heróis, cartas, aventura e textos foram criados para o Codexveil; nada vem de jogo
comercial.

## Como jogar

1. **Mestre:** no site, abra **Modo Festa** e crie uma sala. Ponha essa tela na TV ou no PC da mesa.
   O código de 5 caracteres aparece grande (sem 0/O, 1/I/L, para ditar sem confusão).
2. **Jogadores:** no app, toquem em **Modo Festa** na tela inicial, digitem o código e escolham um
   herói. Herói já escolhido aparece bloqueado. Fechar e reabrir o app volta para a mesma sala e o
   mesmo herói ("Voltar para a sala").
3. **Cena:** o mestre escreve a cena (ou usa uma da aventura de exemplo) e começa a partida.
4. **Escrevendo:** o mestre abre a escrita com um timer. Cada jogador manda **uma** ação de até 280
   caracteres e pode editar até a fase fechar. Ninguém vê a ação dos outros.
5. **Votando:** as ações aparecem embaralhadas e sem autor. Cada jogador vota em uma, menos na
   própria; dá para trocar o voto até a fase fechar. O mestre pode ocultar uma ação ofensiva (os
   votos nela são descartados; o texto fica guardado para o mestre).
6. **Revelação:** aparecem autor e votos. Em empate, o mestre escolhe entre as mais votadas, na
   frente de todos.
7. **Resultado:** o mestre rola o d20 (o número é sorteado no servidor e cai na tela de todos). O
   autor da ação vencedora ganha 1 ponto. O mestre escreve o desfecho e segue para a próxima cena,
   um combate ou o fim.
8. **Fim:** o mestre encerra a partida. Todos veem o ranking por pontos, os heróis e o histórico.

Quem não mandou ação ou não votou não trava nada: o mestre fecha a fase quando quiser, e a tela do
mestre fecha sozinha quando o timer zera (dá para desligar).

## Heróis

Todos têm uma habilidade de uma frase, **narrativa**: o mestre leva em conta quando a ação combina
com ela. Não há ficha.

| Herói                 | Papel       | PV  | Habilidade                                                        |
| --------------------- | ----------- | --- | ----------------------------------------------------------------- |
| Guarda-Faróis         | Protetor    | 14  | Acende a lanterna e atrai o perigo para longe de quem está perto. |
| Ladra de Ecos         | Furtiva     | 9   | Imita qualquer som que já tenha ouvido, de passos a vozes.        |
| Alquimista de Bolso   | Inventor    | 10  | Sempre tem um frasco estranho que quase resolve o problema.       |
| Bardo de Sucata       | Inspiração  | 10  | Transforma lixo em instrumento e barulho em coragem.              |
| Cartógrafa Errante    | Exploradora | 11  | Nunca se perde e acha um atalho quando ninguém mais acha.         |
| Domador de Nuvens     | Controle    | 10  | Conversa com o vento, e às vezes o vento responde.                |
| Cozinheiro de Batalha | Cura        | 12  | Uma refeição dele fecha feridas e acaba com brigas.               |
| Relojoeira Rúnica     | Estratégia  | 9   | Para o tempo por um piscar de olhos, uma vez por cena.            |

## O dado das cenas (1d20, sem modificador)

| d20   | Resultado         | O que significa                      |
| ----- | ----------------- | ------------------------------------ |
| 1     | Desastre          | Dá tudo errado, e ainda piora.       |
| 2–8   | Falha             | Não funciona, e há uma consequência. |
| 9–15  | Sucesso com custo | Funciona, mas cobra um preço.        |
| 16–19 | Sucesso           | Funciona como planejado.             |
| 20    | Sucesso épico     | Funciona melhor do que o esperado.   |

O ponto vai para o autor da ação vencedora **qualquer que seja a rolagem**: ele ganhou a votação.

## Combate

O mestre abre o combate com nome, PV (até 500) e dano por turno do inimigo (até 20). Em cada turno,
os jogadores votam numa das 8 cartas, com o mesmo voto oculto. Depois da revelação, o mestre rola o
d20 do grupo:

- **Acerto:** d20 + ataque da carta ≥ 10. Natural 1 sempre erra; natural 20 sempre acerta e dobra o
  dano.
- **Dano no inimigo:** 6 + dano da carta (dobrado no 20), limitado aos PV que restam.
- **Dano em cada herói:** dano do inimigo − redução da carta (mínimo 0). Se o inimigo cai no turno,
  ninguém recebe dano.
- **Cura:** depois do dano, cada herói recupera os PV da carta, até o máximo.
- **Vitória:** quando os PV do inimigo zeram, cada herói ganha 1 ponto. O mestre também pode encerrar
  o combate a qualquer momento. Herói com 0 PV continua votando.

| Carta                | Tipo   | Ataque | Dano | Redução | Cura |
| -------------------- | ------ | ------ | ---- | ------- | ---- |
| Investida Coordenada | Apoio  | +3     | +2   | 0       | 0    |
| Grito de Guerra      | Apoio  | +5     | 0    | 0       | 0    |
| Mira Compartilhada   | Apoio  | +1     | +5   | 0       | 0    |
| Armadilha de Sucata  | Apoio  | +2     | +3   | 0       | 0    |
| Muralha de Escudos   | Defesa | 0      | 0    | 4       | 0    |
| Recuo Tático         | Defesa | +1     | 0    | 3       | 0    |
| Curativo Rápido      | Defesa | 0      | 0    | 1       | 2    |
| Contragolpe          | Defesa | 0      | +2   | 2       | 0    |

Em empate de cartas, o mestre escolhe entre as empatadas.

## Aventura de exemplo: O Sino da Vila Afogada

Cinco cenas curtas, prontas na tela do mestre: _A vila que afundou_, _Os telhados submersos_, _A
capela sem ar_, _O relojoeiro do fundo_ e _O sino desperta_. A última sugere o combate com o
**Guardião de Lodo e Bronze** (30 PV, 3 de dano). O mestre pode editar qualquer cena ou escrever uma
livre.

## Regras da casa e limites

- Sala de 3 a 8 jogadores além do mestre. Dá para começar com menos (o site avisa), para testar, mas
  é preciso **pelo menos 1 jogador** que entrou pelo código: sozinho, o mestre vê "Esperando pelo
  menos 1 jogador entrar pelo código, no app." embaixo do botão.
- A cena escrita antes de começar fica guardada neste navegador e volta depois de recarregar a página.
- Sala encerrada pode ser apagada pelo mestre (site: na tela final ou em "Suas salas"; app: em
  "Partidas encerradas"), com confirmação. Apagar leva junto jogadores, rodadas, ações e votos, e
  some da lista de todos. Partida em andamento não se apaga: encerre antes.
- Todos os jogadores precisam ter herói para começar. Herói só pode ser trocado no lobby.
- O código vale 12 horas para novas entradas. Quem já está na sala continua entrando por ele.
- Depois que a partida começa, ninguém novo entra; quem já estava volta normalmente.
- O mestre pode remover um jogador no lobby e entre as fases. A pessoa removida não volta pelo
  código; a ação e o voto dela que ainda não foram revelados são descartados.
- Timer de 15 a 300 segundos, ou sem timer (0). Ele é só uma referência visual: quem fecha a fase é
  o mestre ou o servidor, e envio atrasado (mais de 2 s depois do fim) é recusado.
- Cada usuário cria no máximo 10 salas por hora.
- Sem conta não se joga: convidado sem login ficou fora do MVP.

## Técnica

- **Tabelas:** `party_rooms`, `party_players`, `party_rounds`, `party_submissions`, `party_votes`
  (migração `20261218100000_party_mode.sql`). RLS só de leitura: o participante lê a sala; a ação e o
  voto de outra pessoa só aparecem depois da revelação. Ninguém escreve nas tabelas direto.
- **Funções** (`security definer`, só para usuários logados): `party_create_room`, `party_join`,
  `party_pick_hero`, `party_remove_player`, `party_close_room`, `party_start_scene`,
  `party_open_writing`, `party_submit`, `party_open_voting`, `party_hide_submission`, `party_vote`,
  `party_reveal`, `party_choose_winner`, `party_roll`, `party_set_result`, `party_start_combat`,
  `party_combat_turn`, `party_end_combat`, `party_state` e `party_my_rooms`. Cada uma confere papel,
  fase e prazo numa transação e trava a linha da sala.
- **Tempo real:** toda mudança aumenta `party_rooms.version`; site e app assinam essa tabela e
  recarregam o estado por `party_state`.
- **Regras em código:** `packages/domain/src/party/rules.ts` (heróis, cartas, faixas do d20 e a conta
  do combate). Os números do SQL são conferidos contra ela em
  `packages/database/test/rls/party.test.ts`.
- **Telas:** site em `apps/web/src/app/(app)/festa` e `apps/web/src/components/party`; app em
  `apps/mobile/src/app/(app)/festa`.

## Ponto de extensão: mestre IA (fora do MVP)

Não há nenhuma chamada a serviço externo. Se um mestre IA entrar depois, o lugar é um serviço no
servidor que lê `party_state` como mestre e chama as mesmas funções `party_start_scene`,
`party_set_result` e `party_choose_winner`. As regras de fase, prazo e voto continuam no banco. Exige
chave de API própria e custo por partida, a decidir antes.
